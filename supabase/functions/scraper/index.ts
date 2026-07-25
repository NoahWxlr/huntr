// huntr scraper — drains the scrape_tasks queue.
// Invoked by pg_cron (every minute while tasks are queued) and by the app's
// "Run search now". No AI anywhere in this path.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { ATS_FETCHERS, type RawJob } from "./adapters.ts";
import { htmlToText, inferWorkType, parseSalaryRange } from "./normalize.ts";
import { companyTitleHash, normalizeUrl, urlHash } from "./dedupe.ts";
import { matchJob, type SearchConfig } from "./match.ts";

const TASK_BATCH = 12;

interface AtsTaskPayload {
  kind: "ats";
  companyId: string;
  atsType: string;
  atsSlug: string;
  companyName: string;
}

function admin(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );
}

async function toJobRow(raw: RawJob, payload: AtsTaskPayload) {
  const descriptionText = raw.descriptionHtml ? htmlToText(raw.descriptionHtml) : null;
  let salaryMin = raw.salaryMin ?? null;
  let salaryMax = raw.salaryMax ?? null;
  if (salaryMin == null && salaryMax == null) {
    const rawComp = (raw.raw as { compensationSummary?: string | null })?.compensationSummary;
    const parsed = parseSalaryRange(rawComp ?? descriptionText?.slice(0, 4000) ?? "");
    salaryMin = parsed.min ?? null;
    salaryMax = parsed.max ?? null;
  }
  return {
    source: payload.atsType,
    external_id: raw.externalId,
    company_id: payload.companyId,
    company_name: payload.companyName,
    title: raw.title,
    location_raw: raw.locationRaw ?? null,
    work_type: inferWorkType({
      hint: raw.workTypeHint,
      locationRaw: raw.locationRaw,
      title: raw.title,
    }),
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_currency: raw.salaryCurrency ?? (salaryMax != null ? "USD" : null),
    url: normalizeUrl(raw.url),
    url_hash: await urlHash(raw.url),
    company_title_hash: await companyTitleHash(payload.companyName, raw.title),
    description_md: descriptionText,
    posted_at: raw.postedAt ?? null,
    last_seen_at: new Date().toISOString(),
    last_checked_at: new Date().toISOString(),
    liveness: "live",
    raw: raw.raw ?? null,
  };
}

async function processAtsTask(db: SupabaseClient, payload: AtsTaskPayload) {
  const fetcher = ATS_FETCHERS[payload.atsType];
  if (!fetcher) throw new Error(`no adapter for ${payload.atsType}`);

  const rawJobs = await fetcher({ atsSlug: payload.atsSlug, name: payload.companyName });
  const rows = await Promise.all(rawJobs.filter((j) => j.url && j.title).map((j) => toJobRow(j, payload)));

  let upserted: Array<{ id: string; title: string; location_raw: string | null; work_type: string; salary_max: number | null }> = [];
  if (rows.length > 0) {
    const { data, error } = await db
      .from("jobs")
      .upsert(rows, { onConflict: "url_hash" })
      .select("id,title,location_raw,work_type,salary_max");
    if (error) throw new Error(`jobs upsert: ${error.message}`);
    upserted = data ?? [];
  }

  // Anything from this board not in the fresh response is gone.
  const liveHashes = rows.map((r) => r.url_hash);
  const dead = await db
    .from("jobs")
    .update({ liveness: "dead", last_checked_at: new Date().toISOString() })
    .eq("company_id", payload.companyId)
    .eq("source", payload.atsType)
    .eq("liveness", "live")
    .not("url_hash", "in", `(${liveHashes.map((h) => `"${h}"`).join(",") || '""'})`);
  if (dead.error) throw new Error(`liveness update: ${dead.error.message}`);

  // Match new jobs for every watcher's active configs. ON CONFLICT DO NOTHING
  // keeps applied/dismissed exclusions permanent.
  const { data: watchers, error: wErr } = await db
    .from("company_watchlist")
    .select("user_id")
    .eq("company_id", payload.companyId);
  if (wErr) throw new Error(`watchers: ${wErr.message}`);

  let matched = 0;
  if (watchers && watchers.length > 0 && upserted.length > 0) {
    const userIds = watchers.map((w) => w.user_id);
    const { data: configs, error: cErr } = await db
      .from("search_configs")
      .select("id,user_id,role_keywords,exclude_keywords,locations,work_types,salary_floor,include_no_salary")
      .in("user_id", userIds)
      .eq("is_active", true);
    if (cErr) throw new Error(`configs: ${cErr.message}`);

    const stateRows: Array<Record<string, unknown>> = [];
    for (const config of (configs ?? []) as unknown as SearchConfig[]) {
      const cfg = { ...config, locations: (config.locations ?? []) as SearchConfig["locations"] };
      for (const job of upserted) {
        const result = matchJob(
          {
            title: job.title,
            location_raw: job.location_raw,
            work_type: job.work_type as SearchConfig["work_types"][number],
            salary_max: job.salary_max,
          },
          cfg
        );
        if (result.matched) {
          stateRows.push({
            user_id: config.user_id,
            job_id: job.id,
            status: "new",
            matched_config_id: config.id,
            match_reason: result.reason,
          });
        }
      }
    }
    if (stateRows.length > 0) {
      const { error: sErr, count } = await db
        .from("job_user_state")
        .upsert(stateRows, { onConflict: "user_id,job_id", ignoreDuplicates: true, count: "exact" });
      if (sErr) throw new Error(`job_user_state: ${sErr.message}`);
      matched = count ?? stateRows.length;
    }
  }

  await db
    .from("companies")
    .update({ verified_at: new Date().toISOString() })
    .eq("id", payload.companyId);

  return { fetched: rawJobs.length, upserted: upserted.length, matched };
}

async function drainQueue(db: SupabaseClient) {
  const { data: tasks, error } = await db.rpc("claim_scrape_tasks", { p_limit: TASK_BATCH });
  if (error) throw new Error(`claim: ${error.message}`);

  const stats = { claimed: (tasks ?? []).length, done: 0, errored: 0, jobs: 0, matched: 0 };
  for (const task of tasks ?? []) {
    try {
      const payload = task.payload as AtsTaskPayload;
      if (payload.kind !== "ats") throw new Error(`unknown task kind: ${payload.kind}`);
      const result = await processAtsTask(db, payload);
      stats.done += 1;
      stats.jobs += result.upserted;
      stats.matched += result.matched;
      await db
        .from("scrape_tasks")
        .update({ status: "done", finished_at: new Date().toISOString(), error: null })
        .eq("id", task.id);
    } catch (err) {
      stats.errored += 1;
      const message = err instanceof Error ? err.message : String(err);
      await db
        .from("scrape_tasks")
        .update({
          status: task.attempts >= 3 ? "error" : "queued",
          error: message.slice(0, 500),
          finished_at: task.attempts >= 3 ? new Date().toISOString() : null,
        })
        .eq("id", task.id);
    }
  }
  return stats;
}

// Nightly liveness pass. ATS jobs get refreshed by re-enqueueing stale watched
// boards (one API call covers the whole board — absent jobs are marked dead by
// the worker). Aggregator jobs are HEAD-checked directly, and only ones a user
// still cares about (new/saved).
async function recheckLiveness(db: SupabaseClient) {
  const staleCutoff = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();

  const { data: staleCompanies } = await db
    .from("companies")
    .select("id, ats_type, ats_slug, name, company_watchlist!inner(user_id)")
    .lt("verified_at", staleCutoff);

  let enqueued = 0;
  for (const c of staleCompanies ?? []) {
    const { error } = await db.from("scrape_tasks").insert({
      source: c.ats_type,
      payload: {
        kind: "ats",
        companyId: c.id,
        atsType: c.ats_type,
        atsSlug: c.ats_slug,
        companyName: c.name,
      },
    });
    if (!error) enqueued += 1;
  }

  const { data: aggJobs } = await db
    .from("jobs")
    .select("id, url, job_user_state!inner(status)")
    .in("source", ["adzuna", "jsearch", "jobspy", "manual"])
    .eq("liveness", "live")
    .in("job_user_state.status", ["new", "saved"])
    .or(`last_checked_at.is.null,last_checked_at.lt.${staleCutoff}`)
    .limit(50);

  let checked = 0;
  let died = 0;
  for (const job of aggJobs ?? []) {
    let liveness: "live" | "dead" | "unknown" = "unknown";
    try {
      const res = await fetch(job.url, {
        method: "HEAD",
        redirect: "follow",
        headers: { "user-agent": "huntr (open-source job tracker)" },
      });
      if (res.status === 404 || res.status === 410) liveness = "dead";
      else if (res.ok) liveness = "live";
    } catch {
      liveness = "unknown";
    }
    checked += 1;
    if (liveness === "dead") died += 1;
    await db
      .from("jobs")
      .update({
        last_checked_at: new Date().toISOString(),
        ...(liveness !== "unknown" ? { liveness } : {}),
      })
      .eq("id", job.id);
  }

  return { boardsReenqueued: enqueued, aggregatorChecked: checked, markedDead: died };
}

Deno.serve(async (req: Request) => {
  const action = new URL(req.url).searchParams.get("action") ?? "work";
  const db = admin();

  try {
    if (action === "work") {
      const stats = await drainQueue(db);
      return Response.json(stats);
    }
    if (action === "recheck") {
      const stats = await recheckLiveness(db);
      return Response.json(stats);
    }
    return Response.json({ error: `unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
});
