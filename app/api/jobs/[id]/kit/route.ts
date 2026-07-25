import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Structured kit data for a job. Consumed by the (future) browser-extension
// autofill as well as any programmatic client; mirrors the kit page.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await params;
  const [{ data: job }, { data: profile }, { data: state }, { data: answers }] =
    await Promise.all([
      supabase
        .from("jobs")
        .select("id, title, company_name, url")
        .eq("id", id)
        .single(),
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("job_user_state").select("status, resume_id").eq("job_id", id).maybeSingle(),
      supabase
        .from("application_answers")
        .select("question, answer, is_template")
        .or(`job_id.eq.${id},is_template.eq.true`),
    ]);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  let resumePdfUrl: string | null = null;
  if (state?.resume_id) {
    const { data: resume } = await supabase
      .from("resumes")
      .select("pdf_path")
      .eq("id", state.resume_id)
      .maybeSingle();
    if (resume?.pdf_path) {
      const { data: signed } = await supabase.storage
        .from("resumes")
        .createSignedUrl(resume.pdf_path, 3600);
      resumePdfUrl = signed?.signedUrl ?? null;
    }
  }

  return NextResponse.json({
    job: { id: job.id, title: job.title, company: job.company_name, url: job.url },
    status: state?.status ?? null,
    profile: {
      full_name: profile?.full_name ?? null,
      email: profile?.email ?? null,
      phone: profile?.phone ?? null,
      location: profile?.location ?? null,
      linkedin_url: profile?.linkedin_url ?? null,
      portfolio_url: profile?.portfolio_url ?? null,
      website_url: profile?.website_url ?? null,
      work_authorization: profile?.work_authorization ?? null,
    },
    resume_pdf_url: resumePdfUrl,
    answers: answers ?? [],
  });
}
