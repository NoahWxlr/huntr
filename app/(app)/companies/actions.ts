"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { detectAts, validateBoard } from "@/lib/ats/detect";

export type DiscoverResult = {
  error?: string;
  message?: string;
};

// Guess a display name from a slug: "acme-corp" -> "Acme Corp".
function nameFromSlug(slug: string): string {
  return slug
    .split(/[-_]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export async function discoverCompany(
  _prev: DiscoverResult | undefined,
  formData: FormData
): Promise<DiscoverResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const url = String(formData.get("url") ?? "").trim();
  const detected = detectAts(url);
  if (!detected) {
    return {
      error:
        "Couldn't recognize that URL. Paste a job or careers link from Greenhouse, Lever, Ashby, SmartRecruiters, or Workable.",
    };
  }

  const validation = await validateBoard(detected);
  if (!validation.ok) {
    return { error: `Found a ${detected.atsType} URL, but the board "${detected.slug}" doesn't respond. Double-check the link.` };
  }

  const { data: company, error } = await supabase.rpc("add_company", {
    p_name: validation.name ?? nameFromSlug(detected.slug),
    p_ats_type: detected.atsType,
    p_ats_slug: detected.slug,
    p_careers_url: url,
  });
  if (error || !company) return { error: error?.message ?? "Failed to save company" };

  await supabase
    .from("company_watchlist")
    .upsert(
      { user_id: user.id, company_id: company.id },
      { onConflict: "user_id,company_id", ignoreDuplicates: true }
    );

  revalidatePath("/companies");
  const roles =
    validation.openRoles != null ? ` — ${validation.openRoles} open roles` : "";
  return { message: `Following ${company.name} on ${detected.atsType}${roles}.` };
}

export async function followCompany(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("company_watchlist").upsert(
    { user_id: user.id, company_id: String(formData.get("company_id")) },
    { onConflict: "user_id,company_id", ignoreDuplicates: true }
  );
  revalidatePath("/companies");
}

export async function unfollowCompany(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase
    .from("company_watchlist")
    .delete()
    .eq("user_id", user.id)
    .eq("company_id", String(formData.get("company_id")));
  revalidatePath("/companies");
}

export async function followAllSeeded() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data: companies } = await supabase.from("companies").select("id");
  if (!companies) return;
  await supabase.from("company_watchlist").upsert(
    companies.map((c) => ({ user_id: user.id, company_id: c.id })),
    { onConflict: "user_id,company_id", ignoreDuplicates: true }
  );
  revalidatePath("/companies");
}
