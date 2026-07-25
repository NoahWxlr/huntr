import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RunNowButton } from "./run-now-button";
import { setJobStatus } from "./actions";
import type { Enums } from "@/lib/database.types";

const TABS: Array<{ value: Enums<"user_job_status">; label: string }> = [
  { value: "new", label: "New" },
  { value: "saved", label: "Saved" },
  { value: "applied", label: "Applied" },
  { value: "dismissed", label: "Dismissed" },
];

function salaryLabel(min: number | null, max: number | null): string | null {
  const fmt = (n: number) => `$${Math.round(n / 1000)}K`;
  if (min && max) return `${fmt(min)}–${fmt(max)}`;
  if (max) return `up to ${fmt(max)}`;
  if (min) return `from ${fmt(min)}`;
  return null;
}

const SOURCES = ["greenhouse", "lever", "ashby", "smartrecruiters", "workable", "adzuna", "jsearch"];
const WORK_TYPES = ["remote", "hybrid", "onsite", "unknown"];

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    source?: string;
    work?: string;
    expired?: string;
  }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const status = (
    TABS.some((t) => t.value === params.status) ? params.status : "new"
  ) as Enums<"user_job_status">;
  const q = (params.q ?? "").trim();
  const source = SOURCES.includes(params.source ?? "") ? params.source : "";
  const work = WORK_TYPES.includes(params.work ?? "") ? params.work : "";
  const showExpired = params.expired === "1";

  let query = supabase
    .from("job_user_state")
    .select(
      "job_id, status, date_applied, notes, created_at, jobs!inner(id, title, company_name, location_raw, work_type, salary_min, salary_max, url, source, liveness, first_seen_at)"
    )
    .eq("status", status);
  if (q) query = query.or(`title.ilike.%${q}%,company_name.ilike.%${q}%`, { referencedTable: "jobs" });
  if (source) query = query.eq("jobs.source", source as Enums<"job_source">);
  if (work) query = query.eq("jobs.work_type", work as Enums<"work_type">);
  if (!showExpired && status === "new") query = query.eq("jobs.liveness", "live");

  const { data: rows } = await query.order("created_at", { ascending: false }).limit(200);

  const counts = new Map<string, number>();
  const { data: countRows } = await supabase
    .from("job_user_state")
    .select("status")
    .limit(2000);
  for (const r of countRows ?? []) {
    counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Matched from your followed companies and search criteria.
          </p>
        </div>
        <RunNowButton />
      </div>

      <div className="flex gap-1 border-b">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/jobs?status=${t.value}`}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              status === t.value
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {counts.get(t.value) ?? 0}
            </span>
          </Link>
        ))}
      </div>

      <form method="get" className="flex flex-wrap items-center gap-3 text-base">
        <input type="hidden" name="status" value={status} />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search title or company…"
          className="h-11 w-64 rounded-lg border bg-transparent px-3.5 text-base"
        />
        <select name="source" defaultValue={source} className="h-11 rounded-lg border bg-transparent px-3 text-base">
          <option value="">Any source</option>
          {SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select name="work" defaultValue={work} className="h-11 rounded-lg border bg-transparent px-3 text-base">
          <option value="">Any work type</option>
          {WORK_TYPES.map((w) => (
            <option key={w} value={w}>{w}</option>
          ))}
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="expired" value="1" defaultChecked={showExpired} className="size-5" />
          include expired
        </label>
        <Button type="submit" variant="outline" size="sm">Filter</Button>
        {(q || source || work || showExpired) && (
          <Link href={`/jobs?status=${status}`} className="text-muted-foreground hover:underline">
            clear
          </Link>
        )}
      </form>

      {(rows ?? []).length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">
          Nothing here yet.{" "}
          {status === "new" &&
            "Follow companies, set up search criteria, and hit “Run search now”."}
        </p>
      ) : (
        <ul className="divide-y">
          {(rows ?? []).map((row) => {
            const job = row.jobs;
            if (!job) return null;
            const salary = salaryLabel(job.salary_min, job.salary_max);
            return (
              <li key={row.job_id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/jobs/${job.id}`}
                    className="font-medium hover:underline"
                  >
                    {job.title}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground/80">{job.company_name}</span>
                    {job.location_raw && <span>· {job.location_raw}</span>}
                    {job.work_type !== "unknown" && (
                      <Badge variant="outline">{job.work_type}</Badge>
                    )}
                    {salary && <Badge variant="secondary">{salary}</Badge>}
                    {job.liveness === "dead" && (
                      <Badge variant="destructive">expired</Badge>
                    )}
                    <span className="text-xs">via {job.source}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {status !== "saved" && status !== "applied" && (
                    <form action={setJobStatus}>
                      <input type="hidden" name="job_id" value={job.id} />
                      <input type="hidden" name="status" value="saved" />
                      <Button variant="outline" size="sm">Save</Button>
                    </form>
                  )}
                  {status !== "applied" && (
                    <form action={setJobStatus}>
                      <input type="hidden" name="job_id" value={job.id} />
                      <input type="hidden" name="status" value="applied" />
                      <Button variant="outline" size="sm">Applied</Button>
                    </form>
                  )}
                  {status !== "dismissed" && (
                    <form action={setJobStatus}>
                      <input type="hidden" name="job_id" value={job.id} />
                      <input type="hidden" name="status" value="dismissed" />
                      <Button variant="ghost" size="sm">Dismiss</Button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
