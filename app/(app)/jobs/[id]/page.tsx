import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveJobNotes, setJobStatus } from "../actions";

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const [{ data: job }, { data: state }] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", id).single(),
    supabase.from("job_user_state").select("*").eq("job_id", id).maybeSingle(),
  ]);
  if (!job) notFound();

  const fmt = (n: number) => `$${n.toLocaleString()}`;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/jobs" className="text-sm text-muted-foreground hover:underline">
          ← Back to jobs
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{job.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground/80">{job.company_name}</span>
          {job.location_raw && <span>· {job.location_raw}</span>}
          {job.work_type !== "unknown" && <Badge variant="outline">{job.work_type}</Badge>}
          {job.salary_min && job.salary_max && (
            <Badge variant="secondary">
              {fmt(job.salary_min)}–{fmt(job.salary_max)}
            </Badge>
          )}
          {job.liveness === "dead" && <Badge variant="destructive">expired</Badge>}
          {state?.status && <Badge>{state.status}</Badge>}
          {state?.date_applied && (
            <span className="text-xs">applied {state.date_applied}</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={job.url}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants()}
        >
          Open listing ↗
        </a>
        <Link href={`/jobs/${job.id}/tailor`} className={buttonVariants({ variant: "outline" })}>
          Tailor resume
        </Link>
        <Link href={`/jobs/${job.id}/kit`} className={buttonVariants({ variant: "outline" })}>
          Application kit
        </Link>
        {state?.resume_id && (
          <Link
            href={`/resumes/${state.resume_id}`}
            className={buttonVariants({ variant: "outline" })}
          >
            View tailored resume
          </Link>
        )}
        {(["saved", "applied", "dismissed"] as const).map((s) => (
          <form key={s} action={setJobStatus}>
            <input type="hidden" name="job_id" value={job.id} />
            <input type="hidden" name="status" value={s} />
            <Button variant="outline" disabled={state?.status === s}>
              {s === "saved" ? "Save" : s === "applied" ? "Mark applied" : "Dismiss"}
            </Button>
          </form>
        ))}
      </div>

      <form action={saveJobNotes} className="space-y-2">
        <input type="hidden" name="job_id" value={job.id} />
        <label className="text-sm font-medium">Notes</label>
        <Textarea
          name="notes"
          rows={3}
          defaultValue={state?.notes ?? ""}
          placeholder="Referrals, contacts, deadlines…"
        />
        <Button variant="outline" size="sm" type="submit">
          Save notes
        </Button>
      </form>

      {job.description_md && (
        <div className="space-y-2">
          <h2 className="text-lg font-medium">Description</h2>
          <div className="whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm leading-relaxed">
            {job.description_md}
          </div>
        </div>
      )}
    </div>
  );
}
