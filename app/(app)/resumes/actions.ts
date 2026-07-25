"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createBaseResume() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data } = await supabase
    .from("resumes")
    .insert({
      user_id: user.id,
      kind: "base",
      title: "Base resume",
      markdown:
        "# Your Name\n\nCity, ST · email@example.com · (555) 555-5555 · linkedin.com/in/you · portfolio.com\n\n## Summary\n\nOne or two sentences about you.\n\n## Experience\n\n### Senior Product Designer — Company | 2021–Present\n\n- Accomplishment with impact\n- Another accomplishment\n\n## Education\n\n### B.A. Design — University | 2016\n\n## Skills\n\nFigma, prototyping, design systems, user research",
    })
    .select("id")
    .single();
  if (data) redirect(`/resumes/${data.id}`);
}

export type SaveResult = { error?: string; message?: string };

export async function saveResume(
  _prev: SaveResult | undefined,
  formData: FormData
): Promise<SaveResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const id = String(formData.get("resume_id"));
  const { error } = await supabase
    .from("resumes")
    .update({
      title: String(formData.get("title") ?? "").trim() || "Untitled",
      markdown: String(formData.get("markdown") ?? ""),
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/resumes/${id}`);
  revalidatePath("/resumes");
  return { message: "Saved." };
}

export async function saveTailoredResume(input: {
  jobId: string;
  baseResumeId: string;
  markdown: string;
  modelUsed: string | null;
}): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: job } = await supabase
    .from("jobs")
    .select("company_name, title")
    .eq("id", input.jobId)
    .single();

  const { data, error } = await supabase
    .from("resumes")
    .insert({
      user_id: user.id,
      kind: "tailored",
      title: job ? `${job.company_name} — ${job.title}` : "Tailored resume",
      markdown: input.markdown,
      base_resume_id: input.baseResumeId,
      job_id: input.jobId,
      model_used: input.modelUsed,
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Save failed" };

  await supabase
    .from("job_user_state")
    .upsert(
      { user_id: user.id, job_id: input.jobId, resume_id: data.id },
      { onConflict: "user_id,job_id" }
    );

  revalidatePath("/resumes");
  revalidatePath(`/jobs/${input.jobId}`);
  return { id: data.id };
}

export async function deleteResume(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("resumes").delete().eq("id", String(formData.get("resume_id")));
  revalidatePath("/resumes");
  redirect("/resumes");
}
