import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserAiContext, MissingKeyError } from "@/lib/ai/provider";
import { anthropicProvider, describeAnthropicError } from "@/lib/ai/anthropic";
import { TAILOR_SYSTEM_PROMPT, tailorPrompt } from "@/lib/ai/prompts";
import { getJobDescription } from "@/lib/jobs/description";

export const maxDuration = 300;

// POST { job_id, base_resume_id } → streams tailored resume markdown.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { job_id, base_resume_id } = (await request.json()) as {
    job_id?: string;
    base_resume_id?: string;
  };
  if (!job_id || !base_resume_id) {
    return NextResponse.json({ error: "job_id and base_resume_id required" }, { status: 400 });
  }

  const [{ data: job }, { data: baseResume }] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", job_id).single(),
    supabase.from("resumes").select("*").eq("id", base_resume_id).eq("kind", "base").single(),
  ]);
  if (!job || !baseResume) {
    return NextResponse.json({ error: "Job or base resume not found" }, { status: 404 });
  }
  if (!baseResume.markdown.trim()) {
    return NextResponse.json({ error: "Your base resume is empty" }, { status: 400 });
  }

  try {
    const { apiKey, model } = await getUserAiContext();
    const description = await getJobDescription(job);
    const stream = await anthropicProvider(apiKey).streamText({
      system: TAILOR_SYSTEM_PROMPT,
      prompt: tailorPrompt(baseResume.markdown, description),
      model,
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Model-Used": model,
      },
    });
  } catch (err) {
    const status = err instanceof MissingKeyError ? 400 : 500;
    const message =
      err instanceof MissingKeyError ? err.message : describeAnthropicError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
