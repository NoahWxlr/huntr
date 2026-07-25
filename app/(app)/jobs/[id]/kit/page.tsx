import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { setJobStatus } from "../../actions";
import { deleteAnswer } from "./actions";
import { AnswerDrafter, CopyField } from "./kit-client";

export default async function KitPage({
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
  const [{ data: job }, { data: profile }, { data: state }, { data: answers }] =
    await Promise.all([
      supabase.from("jobs").select("*").eq("id", id).single(),
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("job_user_state").select("*").eq("job_id", id).maybeSingle(),
      supabase
        .from("application_answers")
        .select("*")
        .or(`job_id.eq.${id},is_template.eq.true`)
        .order("created_at", { ascending: false }),
    ]);
  if (!job) notFound();

  let resume: { id: string; title: string; pdf_path: string | null } | null = null;
  let pdfUrl: string | null = null;
  if (state?.resume_id) {
    const { data } = await supabase
      .from("resumes")
      .select("id, title, pdf_path")
      .eq("id", state.resume_id)
      .maybeSingle();
    resume = data ?? null;
    if (resume?.pdf_path) {
      const { data: signed } = await supabase.storage
        .from("resumes")
        .createSignedUrl(resume.pdf_path, 3600);
      pdfUrl = signed?.signedUrl ?? null;
    }
  }

  const profileFields = [
    { label: "Full name", value: profile?.full_name },
    { label: "Email", value: profile?.email },
    { label: "Phone", value: profile?.phone },
    { label: "Location", value: profile?.location },
    { label: "LinkedIn", value: profile?.linkedin_url },
    { label: "Portfolio", value: profile?.portfolio_url },
    { label: "Website", value: profile?.website_url },
    { label: "Work authorization", value: profile?.work_authorization },
  ].filter((f): f is { label: string; value: string } => !!f.value);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/jobs/${job.id}`} className="text-sm text-muted-foreground hover:underline">
          ← Back to job
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Application kit — {job.title}
        </h1>
        <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground/80">{job.company_name}</span>
          {state?.status && <Badge>{state.status}</Badge>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <a href={job.url} target="_blank" rel="noreferrer" className={buttonVariants()}>
          Open application ↗
        </a>
        {state?.status !== "applied" && (
          <form action={setJobStatus}>
            <input type="hidden" name="job_id" value={job.id} />
            <input type="hidden" name="status" value="applied" />
            <Button variant="outline">Mark as applied</Button>
          </form>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your details — click to copy</CardTitle>
        </CardHeader>
        <CardContent>
          {profileFields.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No profile details yet —{" "}
              <Link href="/settings/profile" className="underline">
                fill in your profile
              </Link>{" "}
              to enable one-click copying.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {profileFields.map((f) => (
                <CopyField key={f.label} label={f.label} value={f.value} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Resume</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm">
          {resume ? (
            <>
              <span>{resume.title}</span>
              {pdfUrl ? (
                <a href={pdfUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Download PDF
                </a>
              ) : (
                <Link href={`/resumes/${resume.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Export PDF first
                </Link>
              )}
            </>
          ) : (
            <>
              <span className="text-muted-foreground">No tailored resume for this job yet.</span>
              <Link href={`/jobs/${job.id}/tailor`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                Tailor resume
              </Link>
            </>
          )}
        </CardContent>
      </Card>

      <AnswerDrafter jobId={job.id} />

      {(answers ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Saved answers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(answers ?? []).map((a) => (
              <div key={a.id} className="space-y-1 border-b pb-3 last:border-b-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {a.question}
                    {a.is_template && (
                      <Badge variant="secondary" className="ml-2">template</Badge>
                    )}
                  </p>
                  <form action={deleteAnswer}>
                    <input type="hidden" name="answer_id" value={a.id} />
                    <input type="hidden" name="job_id" value={job.id} />
                    <Button variant="ghost" size="sm">Delete</Button>
                  </form>
                </div>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{a.answer}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
