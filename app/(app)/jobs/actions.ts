"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { runAggregatorsForUser } from "@/lib/scrape/aggregators";
import type { Enums } from "@/lib/database.types";

const STATUSES: Enums<"user_job_status">[] = ["new", "saved", "applied", "dismissed"];

export async function setJobStatus(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const jobId = String(formData.get("job_id"));
  const status = String(formData.get("status")) as Enums<"user_job_status">;
  if (!STATUSES.includes(status)) return;

  await supabase.from("job_user_state").upsert(
    {
      user_id: user.id,
      job_id: jobId,
      status,
      status_changed_at: new Date().toISOString(),
      date_applied: status === "applied" ? new Date().toISOString().slice(0, 10) : null,
    },
    { onConflict: "user_id,job_id" }
  );
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${jobId}`);
}

export async function saveJobNotes(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const jobId = String(formData.get("job_id"));
  const notes = String(formData.get("notes") ?? "");
  await supabase
    .from("job_user_state")
    .update({ notes })
    .eq("user_id", user.id)
    .eq("job_id", jobId);
  revalidatePath(`/jobs/${jobId}`);
}

export type RunNowResult = { error?: string; message?: string };

export async function runSearchNow(): Promise<RunNowResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: enqueued, error } = await supabase.rpc("request_scrape");
  if (error) return { error: error.message };

  // Kick the worker immediately instead of waiting for the next cron tick.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session && enqueued && enqueued > 0) {
    fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/scraper?action=work`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: "{}",
      }
    ).catch(() => {});
  }

  // Aggregators (Adzuna/JSearch) run inline — they need this user's keys.
  const agg = await runAggregatorsForUser(supabase, user.id);

  revalidatePath("/jobs");
  const parts: string[] = [];
  if (enqueued && enqueued > 0) {
    parts.push(`queued ${enqueued} compan${enqueued === 1 ? "y" : "ies"}`);
  }
  if (agg.queries > 0) {
    parts.push(`${agg.queries} aggregator queries (${agg.matched} new matches)`);
  }
  if (parts.length === 0) {
    return {
      message:
        "Nothing to scrape — follow some companies or add Adzuna/JSearch keys, and make sure you have an active search config.",
    };
  }
  return {
    message: `Search running: ${parts.join(", ")}. New matches appear within a minute or two — refresh to see them.`,
  };
}
