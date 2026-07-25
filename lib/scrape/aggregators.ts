import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import { decryptSecret } from "@/lib/crypto/keys";
import {
  inferWorkType,
  parseSalaryRange,
  htmlToText,
} from "@/supabase/functions/scraper/normalize.ts";
import {
  companyTitleHash,
  normalizeUrl,
  urlHash,
} from "@/supabase/functions/scraper/dedupe.ts";
import { matchJob, type SearchConfig } from "@/supabase/functions/scraper/match.ts";

// Aggregator scraping (Adzuna, JSearch) runs in the Next.js app — not the Edge
// Function — because it needs each user's decrypted API keys. Jobs are written
// through the validated `upsert_jobs` RPC; matching state is written under the
// user's own RLS.

type Db = SupabaseClient<Database>;

interface AggRow {
  source: "adzuna" | "jsearch";
  external_id: string | null;
  company_name: string;
  title: string;
  location_raw: string | null;
  work_type: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  url: string;
  url_hash: string;
  company_title_hash: string;
  description_md: string | null;
  posted_at: string | null;
  raw: Json;
}

const METRO_QUERY_TERMS: Record<string, string> = {
  dmv: "Washington DC",
  denver: "Denver, CO",
  sf_bay: "San Francisco, CA",
  nyc: "New York, NY",
  seattle: "Seattle, WA",
  austin: "Austin, TX",
  chicago: "Chicago, IL",
  boston: "Boston, MA",
  la: "Los Angeles, CA",
};

async function toRow(
  source: "adzuna" | "jsearch",
  j: {
    externalId?: string;
    title: string;
    companyName: string;
    url: string;
    locationRaw?: string;
    remoteHint?: boolean;
    salaryMin?: number;
    salaryMax?: number;
    description?: string;
    postedAt?: string;
    raw?: Json;
  }
): Promise<AggRow | null> {
  if (!j.url || !j.title || !j.companyName) return null;
  const description = j.description ? htmlToText(j.description) : null;
  let salaryMin = j.salaryMin ?? null;
  let salaryMax = j.salaryMax ?? null;
  if (salaryMin == null && salaryMax == null && description) {
    const parsed = parseSalaryRange(description.slice(0, 4000));
    salaryMin = parsed.min ?? null;
    salaryMax = parsed.max ?? null;
  }
  return {
    source,
    external_id: j.externalId ?? null,
    company_name: j.companyName,
    title: j.title,
    location_raw: j.locationRaw ?? null,
    work_type: inferWorkType({
      hint: j.remoteHint ? "remote" : undefined,
      locationRaw: j.locationRaw,
      title: j.title,
    }),
    salary_min: salaryMin != null ? Math.round(salaryMin) : null,
    salary_max: salaryMax != null ? Math.round(salaryMax) : null,
    salary_currency: salaryMax != null ? "USD" : null,
    url: normalizeUrl(j.url),
    url_hash: await urlHash(j.url),
    company_title_hash: await companyTitleHash(j.companyName, j.title),
    description_md: description,
    posted_at: j.postedAt ?? null,
    raw: j.raw ?? null,
  };
}

async function fetchAdzuna(creds: string, keyword: string, where?: string): Promise<AggRow[]> {
  const [appId, appKey] = creds.split(":");
  if (!appId || !appKey) throw new Error("Adzuna key must be app_id:app_key");
  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    what_phrase: keyword,
    results_per_page: "50",
    max_days_old: "35",
    sort_by: "date",
    "content-type": "application/json",
  });
  if (where) params.set("where", where);
  const res = await fetch(`https://api.adzuna.com/v1/api/jobs/us/search/1?${params}`);
  if (!res.ok) throw new Error(`Adzuna HTTP ${res.status}`);
  const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
  const rows: AggRow[] = [];
  for (const r of data.results ?? []) {
    const row = await toRow("adzuna", {
      externalId: String(r.id ?? ""),
      title: String(r.title ?? "").replace(/<[^>]+>/g, ""),
      companyName: String((r.company as { display_name?: string })?.display_name ?? ""),
      url: String(r.redirect_url ?? ""),
      locationRaw: (r.location as { display_name?: string })?.display_name,
      salaryMin: typeof r.salary_min === "number" ? r.salary_min : undefined,
      salaryMax: typeof r.salary_max === "number" ? r.salary_max : undefined,
      description: typeof r.description === "string" ? r.description : undefined,
      postedAt: typeof r.created === "string" ? r.created : undefined,
      raw: { adzuna_id: (r.id as string) ?? null },
    });
    if (row) rows.push(row);
  }
  return rows;
}

async function fetchJsearch(creds: string, keyword: string, remoteOnly: boolean): Promise<AggRow[]> {
  const params = new URLSearchParams({
    query: `${keyword} in United States`,
    num_pages: "1",
    date_posted: "month",
  });
  if (remoteOnly) params.set("work_from_home", "true");
  const res = await fetch(`https://jsearch.p.rapidapi.com/search?${params}`, {
    headers: {
      "x-rapidapi-key": creds,
      "x-rapidapi-host": "jsearch.p.rapidapi.com",
    },
  });
  if (!res.ok) throw new Error(`JSearch HTTP ${res.status}`);
  const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
  const rows: AggRow[] = [];
  for (const r of data.data ?? []) {
    const row = await toRow("jsearch", {
      externalId: String(r.job_id ?? ""),
      title: String(r.job_title ?? ""),
      companyName: String(r.employer_name ?? ""),
      url: String(r.job_apply_link ?? ""),
      locationRaw:
        [r.job_city, r.job_state, r.job_country].filter(Boolean).join(", ") || undefined,
      remoteHint: r.job_is_remote === true,
      salaryMin: typeof r.job_min_salary === "number" ? r.job_min_salary : undefined,
      salaryMax: typeof r.job_max_salary === "number" ? r.job_max_salary : undefined,
      description: typeof r.job_description === "string" ? r.job_description : undefined,
      postedAt:
        typeof r.job_posted_at_datetime_utc === "string"
          ? r.job_posted_at_datetime_utc
          : undefined,
      raw: { jsearch_id: (r.job_id as string) ?? null },
    });
    if (row) rows.push(row);
  }
  return rows;
}

export interface AggregatorStats {
  queries: number;
  fetched: number;
  upserted: number;
  matched: number;
  errors: string[];
}

// Run all enabled aggregators for one user against their active configs.
export async function runAggregatorsForUser(db: Db, userId: string): Promise<AggregatorStats> {
  const stats: AggregatorStats = { queries: 0, fetched: 0, upserted: 0, matched: 0, errors: [] };

  const [{ data: configs }, { data: keys }] = await Promise.all([
    db.from("search_configs").select("*").eq("user_id", userId).eq("is_active", true),
    db.from("api_keys").select("provider, key_ciphertext").eq("user_id", userId),
  ]);
  if (!configs || configs.length === 0) return stats;

  const credByProvider = new Map(
    (keys ?? []).map((k) => [k.provider, decryptSecret(k.key_ciphertext)])
  );

  const allRows = new Map<string, AggRow>();
  for (const config of configs) {
    const keywords = config.role_keywords.slice(0, 5);
    const locations = (config.locations ?? []) as Array<{ kind: string; value: string }>;
    const metros = locations
      .filter((l) => l.kind === "metro")
      .map((l) => METRO_QUERY_TERMS[l.value])
      .filter(Boolean);
    const wantsRemote = locations.some((l) => l.kind === "remote_country");

    for (const keyword of keywords) {
      if (config.sources_enabled.includes("adzuna") && credByProvider.has("adzuna")) {
        const wheres: Array<string | undefined> = metros.length > 0 ? metros : [undefined];
        if (wantsRemote) wheres.push(undefined);
        for (const where of new Set(wheres)) {
          try {
            stats.queries += 1;
            const rows = await fetchAdzuna(credByProvider.get("adzuna")!, keyword, where);
            stats.fetched += rows.length;
            rows.forEach((r) => allRows.set(r.url_hash, r));
          } catch (err) {
            stats.errors.push(`adzuna: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
      if (config.sources_enabled.includes("jsearch") && credByProvider.has("jsearch")) {
        try {
          stats.queries += 1;
          const rows = await fetchJsearch(credByProvider.get("jsearch")!, keyword, wantsRemote && metros.length === 0);
          stats.fetched += rows.length;
          rows.forEach((r) => allRows.set(r.url_hash, r));
        } catch (err) {
          stats.errors.push(`jsearch: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
  }

  if (allRows.size === 0) return stats;

  const { data: upserted, error } = await db.rpc("upsert_jobs", {
    p_rows: [...allRows.values()] as unknown as Json,
  });
  if (error) {
    stats.errors.push(`upsert: ${error.message}`);
    return stats;
  }
  stats.upserted = upserted?.length ?? 0;

  const stateRows: Array<{
    user_id: string;
    job_id: string;
    status: "new";
    matched_config_id: string;
    match_reason: Json;
  }> = [];
  for (const config of configs) {
    const cfg = {
      ...config,
      locations: (config.locations ?? []) as SearchConfig["locations"],
    } as unknown as SearchConfig;
    for (const job of upserted ?? []) {
      const result = matchJob(
        {
          title: job.title,
          location_raw: job.location_raw,
          work_type: job.work_type,
          salary_max: job.salary_max,
        },
        cfg
      );
      if (result.matched) {
        stateRows.push({
          user_id: userId,
          job_id: job.id,
          status: "new",
          matched_config_id: config.id,
          match_reason: (result.reason ?? {}) as Json,
        });
      }
    }
  }
  if (stateRows.length > 0) {
    const { count } = await db
      .from("job_user_state")
      .upsert(stateRows, { onConflict: "user_id,job_id", ignoreDuplicates: true, count: "exact" });
    stats.matched = count ?? 0;
  }
  return stats;
}
