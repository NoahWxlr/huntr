import "server-only";
import type { Tables } from "@/lib/database.types";
import { htmlToText } from "@/supabase/functions/scraper/normalize.ts";

// Get a job's description, fetching it on demand for sources that don't
// include one at scrape time (SmartRecruiters, some aggregators).
export async function getJobDescription(job: Tables<"jobs">): Promise<string> {
  if (job.description_md && job.description_md.length > 100) return job.description_md;

  try {
    if (job.source === "smartrecruiters" && job.external_id) {
      // Company slug is embedded in the canonical URL path.
      const slug = new URL(job.url).pathname.split("/").filter(Boolean)[0];
      const res = await fetch(
        `https://api.smartrecruiters.com/v1/companies/${slug}/postings/${job.external_id}`,
        { headers: { accept: "application/json" } }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          jobAd?: { sections?: Record<string, { title?: string; text?: string }> };
        };
        const sections = Object.values(data.jobAd?.sections ?? {});
        const text = sections
          .map((s) => [s.title, s.text ? htmlToText(s.text) : ""].filter(Boolean).join("\n"))
          .join("\n\n")
          .trim();
        if (text) return text;
      }
    }

    // Generic fallback: fetch the listing page and strip it to text.
    const res = await fetch(job.url, {
      headers: { "user-agent": "huntr (open-source job tracker)" },
      redirect: "follow",
    });
    if (res.ok) {
      const html = await res.text();
      const body = html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<nav[\s\S]*?<\/nav>/gi, "")
        .replace(/<footer[\s\S]*?<\/footer>/gi, "");
      const text = htmlToText(body).slice(0, 20000);
      if (text.length > 200) return text;
    }
  } catch {
    // fall through
  }
  return job.description_md ?? `${job.title} at ${job.company_name}. (Full description unavailable — open the listing for details.)`;
}
