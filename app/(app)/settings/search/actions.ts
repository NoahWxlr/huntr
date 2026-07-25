"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Json } from "@/lib/database.types";

export type ActionResult = { error?: string; message?: string };

const WORK_TYPES: Enums<"work_type">[] = ["remote", "hybrid", "onsite"];
const SOURCES: Enums<"job_source">[] = [
  "greenhouse", "lever", "ashby", "smartrecruiters", "workable", "adzuna", "jsearch",
];
const METROS = ["dmv", "denver", "sf_bay", "nyc", "seattle", "austin", "chicago", "boston", "la"];

function parseList(raw: FormDataEntryValue | null): string[] {
  return String(raw ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function saveSearchConfig(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const roleKeywords = parseList(formData.get("role_keywords"));
  if (roleKeywords.length === 0) {
    return { error: "Add at least one role keyword (e.g. “product designer”)." };
  }

  const workTypes = WORK_TYPES.filter((w) => formData.get(`work_${w}`) === "on");
  const locations: Array<{ kind: string; value: string }> = METROS.filter(
    (m) => formData.get(`metro_${m}`) === "on"
  ).map((m) => ({ kind: "metro", value: m }));
  if (formData.get("remote_us") === "on") {
    locations.push({ kind: "remote_country", value: "US" });
  }
  const sources = SOURCES.filter((s) => formData.get(`source_${s}`) === "on");

  const salaryFloorRaw = String(formData.get("salary_floor") ?? "").replace(/[^0-9]/g, "");
  const salaryFloor = salaryFloorRaw ? Number(salaryFloorRaw) : null;

  const payload = {
    user_id: user.id,
    name: String(formData.get("name") ?? "My search").trim() || "My search",
    is_active: formData.get("is_active") === "on",
    role_keywords: roleKeywords,
    exclude_keywords: parseList(formData.get("exclude_keywords")),
    locations: locations as unknown as Json,
    work_types: workTypes.length > 0 ? workTypes : (["remote", "hybrid", "onsite"] as Enums<"work_type">[]),
    salary_floor: salaryFloor,
    include_no_salary: formData.get("include_no_salary") === "on",
    sources_enabled: sources,
  };

  const configId = String(formData.get("config_id") ?? "");
  const { error } = configId
    ? await supabase.from("search_configs").update(payload).eq("id", configId)
    : await supabase.from("search_configs").insert(payload);

  if (error) return { error: error.message };
  revalidatePath("/settings/search");
  return { message: "Search criteria saved." };
}
