// ATS source adapters. All are free public APIs — no auth, no AI, plain fetch.

export type AtsType = "greenhouse" | "lever" | "ashby" | "smartrecruiters" | "workable";

export interface RawJob {
  externalId: string;
  title: string;
  url: string;
  locationRaw?: string;
  workTypeHint?: "remote" | "hybrid" | "onsite";
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  descriptionHtml?: string;
  postedAt?: string;
  raw: unknown;
}

export interface CompanyRef {
  atsSlug: string;
  name: string;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "huntr (open-source job tracker)" },
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

// Greenhouse Job Board API: content=true returns HTML-entity-escaped descriptions.
function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

async function fetchGreenhouse(company: CompanyRef): Promise<RawJob[]> {
  const data = (await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${company.atsSlug}/jobs?content=true`
  )) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).map((j) => ({
    externalId: String(j.id),
    title: String(j.title ?? ""),
    url: String(j.absolute_url ?? ""),
    locationRaw: (j.location as { name?: string } | undefined)?.name,
    descriptionHtml: typeof j.content === "string" ? decodeEntities(j.content) : undefined,
    postedAt: typeof j.first_published === "string" ? j.first_published : (j.updated_at as string | undefined),
    raw: { id: j.id, metadata: j.metadata ?? null },
  }));
}

async function fetchLever(company: CompanyRef): Promise<RawJob[]> {
  const data = (await getJson(
    `https://api.lever.co/v0/postings/${company.atsSlug}?mode=json`
  )) as Array<Record<string, unknown>>;
  return (Array.isArray(data) ? data : []).map((j) => {
    const categories = (j.categories ?? {}) as Record<string, string>;
    const workplace = String(j.workplaceType ?? "");
    const salary = j.salaryRange as
      | { min?: number; max?: number; currency?: string; interval?: string }
      | undefined;
    const yearly = !salary?.interval || /year|annual/i.test(salary.interval);
    return {
      externalId: String(j.id),
      title: String(j.text ?? ""),
      url: String(j.hostedUrl ?? ""),
      locationRaw: [categories.location, j.country].filter(Boolean).join(", ") || undefined,
      workTypeHint:
        workplace === "remote" ? "remote" as const
        : workplace === "hybrid" ? "hybrid" as const
        : workplace === "on-site" ? "onsite" as const
        : undefined,
      salaryMin: yearly ? salary?.min : undefined,
      salaryMax: yearly ? salary?.max : undefined,
      salaryCurrency: salary?.currency,
      descriptionHtml: typeof j.description === "string" ? j.description : undefined,
      postedAt: typeof j.createdAt === "number" ? new Date(j.createdAt).toISOString() : undefined,
      raw: { id: j.id, commitment: categories.commitment ?? null },
    };
  });
}

async function fetchAshby(company: CompanyRef): Promise<RawJob[]> {
  const data = (await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${company.atsSlug}?includeCompensation=true`
  )) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).map((j) => {
    const comp = j.compensation as
      | { compensationTierSummary?: string }
      | undefined;
    return {
      externalId: String(j.id),
      title: String(j.title ?? ""),
      url: String(j.jobUrl ?? j.applyUrl ?? ""),
      locationRaw: [
        j.location,
        ...(((j.secondaryLocations ?? []) as Array<{ location?: string }>).map((l) => l.location) ?? []),
      ]
        .filter(Boolean)
        .join("; ") || undefined,
      workTypeHint: j.isRemote === true ? ("remote" as const) : undefined,
      descriptionHtml: typeof j.descriptionHtml === "string" ? j.descriptionHtml : undefined,
      postedAt: typeof j.publishedAt === "string" ? j.publishedAt : undefined,
      // Ashby compensation is a text summary; normalize.ts parses ranges from text.
      raw: { id: j.id, compensationSummary: comp?.compensationTierSummary ?? null },
    };
  });
}

async function fetchSmartRecruiters(company: CompanyRef): Promise<RawJob[]> {
  const jobs: RawJob[] = [];
  let offset = 0;
  // Paginated; postings endpoint has no descriptions (fetched on demand later).
  for (let page = 0; page < 5; page++) {
    const data = (await getJson(
      `https://api.smartrecruiters.com/v1/companies/${company.atsSlug}/postings?limit=100&offset=${offset}`
    )) as { totalFound?: number; content?: Array<Record<string, unknown>> };
    const content = data.content ?? [];
    for (const j of content) {
      const loc = (j.location ?? {}) as {
        city?: string;
        region?: string;
        country?: string;
        remote?: boolean;
      };
      jobs.push({
        externalId: String(j.id),
        title: String(j.name ?? ""),
        url: `https://jobs.smartrecruiters.com/${company.atsSlug}/${j.id}`,
        locationRaw:
          [loc.city, loc.region, loc.country?.toUpperCase()].filter(Boolean).join(", ") ||
          undefined,
        workTypeHint: loc.remote === true ? "remote" : undefined,
        postedAt: typeof j.releasedDate === "string" ? j.releasedDate : undefined,
        raw: { id: j.id, uuid: j.uuid ?? null },
      });
    }
    offset += content.length;
    if (content.length < 100 || offset >= (data.totalFound ?? 0)) break;
  }
  return jobs;
}

async function fetchWorkable(company: CompanyRef): Promise<RawJob[]> {
  const data = (await getJson(
    `https://apply.workable.com/api/v1/widget/accounts/${company.atsSlug}?details=true`
  )) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).map((j) => ({
    externalId: String(j.shortcode ?? j.code ?? j.url),
    title: String(j.title ?? ""),
    url: String(j.url ?? `https://apply.workable.com/${company.atsSlug}/j/${j.shortcode}`),
    locationRaw:
      [j.city, j.state, j.country].filter(Boolean).join(", ") || undefined,
    workTypeHint: j.telecommuting === true ? "remote" : undefined,
    descriptionHtml: typeof j.description === "string" ? j.description : undefined,
    postedAt: typeof j.published_on === "string" ? j.published_on : undefined,
    raw: { shortcode: j.shortcode ?? null, department: j.department ?? null },
  }));
}

export const ATS_FETCHERS: Record<string, (c: CompanyRef) => Promise<RawJob[]>> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
  smartrecruiters: fetchSmartRecruiters,
  workable: fetchWorkable,
};
