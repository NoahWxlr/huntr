"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function saveAnswer(input: {
  jobId: string | null;
  question: string;
  answer: string;
  isTemplate: boolean;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase.from("application_answers").insert({
    user_id: user.id,
    job_id: input.isTemplate ? null : input.jobId,
    question: input.question.trim(),
    answer: input.answer,
    is_template: input.isTemplate,
  });
  if (error) return { error: error.message };
  if (input.jobId) revalidatePath(`/jobs/${input.jobId}/kit`);
  return {};
}

export async function deleteAnswer(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase
    .from("application_answers")
    .delete()
    .eq("id", String(formData.get("answer_id")));
  const jobId = formData.get("job_id");
  if (jobId) revalidatePath(`/jobs/${jobId}/kit`);
}
