"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error?: string; message?: string };

export async function updateProfile(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const field = (name: string) => {
    const v = String(formData.get(name) ?? "").trim();
    return v === "" ? null : v;
  };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: field("full_name"),
      email: field("email"),
      phone: field("phone"),
      location: field("location"),
      linkedin_url: field("linkedin_url"),
      portfolio_url: field("portfolio_url"),
      website_url: field("website_url"),
      work_authorization: field("work_authorization"),
      default_model: field("default_model") ?? "claude-opus-4-8",
    })
    .eq("id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/settings/profile");
  return { message: "Profile saved." };
}
