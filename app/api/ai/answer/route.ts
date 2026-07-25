import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserAiContext, MissingKeyError } from "@/lib/ai/provider";
import { anthropicProvider, describeAnthropicError } from "@/lib/ai/anthropic";
import { ANSWER_SYSTEM_PROMPT, answerPrompt } from "@/lib/ai/prompts";
import { getJobDescription } from "@/lib/jobs/description";

export const maxDuration = 120;

// POST { job_id, question } → streams a drafted application answer.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { job_id, question } = (await request.json()) as {
    job_id?: string;
    question?: string;
  };
  if (!job_id || !question?.trim()) {
    return NextResponse.json({ error: "job_id and question required" }, { status: 400 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [{ data: job }, { data: profile }, { data: state }] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", job_id).single(),
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("job_user_state").select("resume_id").eq("job_id", job_id).maybeSingle(),
  ]);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  // Prefer the tailored resume for this job, else the base resume.
  let resumeMd = "";
  if (state?.resume_id) {
    const { data } = await supabase
      .from("resumes")
      .select("markdown")
      .eq("id", state.resume_id)
      .maybeSingle();
    resumeMd = data?.markdown ?? "";
  }
  if (!resumeMd) {
    const { data } = await supabase
      .from("resumes")
      .select("markdown")
      .eq("kind", "base")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    resumeMd = data?.markdown ?? "";
  }

  const profileText = [
    profile?.full_name && `Name: ${profile.full_name}`,
    profile?.location && `Location: ${profile.location}`,
    profile?.linkedin_url && `LinkedIn: ${profile.linkedin_url}`,
    profile?.portfolio_url && `Portfolio: ${profile.portfolio_url}`,
    profile?.work_authorization && `Work authorization: ${profile.work_authorization}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const { apiKey, model } = await getUserAiContext();
    const description = await getJobDescription(job);
    const stream = await anthropicProvider(apiKey).streamText({
      system: ANSWER_SYSTEM_PROMPT,
      prompt: answerPrompt({
        profile: profileText || "(no profile details)",
        resume: resumeMd || "(no resume on file)",
        jobTitle: job.title,
        companyName: job.company_name,
        jobDescription: description,
        question: question.trim(),
      }),
      model,
      maxTokens: 2000,
    });
    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Model-Used": model },
    });
  } catch (err) {
    const status = err instanceof MissingKeyError ? 400 : 500;
    const message =
      err instanceof MissingKeyError ? err.message : describeAnthropicError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
