// Detect an ATS board and slug from any job or careers-page URL.

export type DetectedAts = {
  atsType: "greenhouse" | "lever" | "ashby" | "smartrecruiters" | "workable";
  slug: string;
};

export function detectAts(rawUrl: string): DetectedAts | null {
  let u: URL;
  try {
    u = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const segments = u.pathname.split("/").filter(Boolean);

  if (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") {
    // boards.greenhouse.io/{slug}[/jobs/{id}] — some boards nest under /embed/job_board?for={slug}
    if (segments[0] === "embed") {
      const slug = u.searchParams.get("for");
      return slug ? { atsType: "greenhouse", slug: slug.toLowerCase() } : null;
    }
    return segments[0] ? { atsType: "greenhouse", slug: segments[0].toLowerCase() } : null;
  }

  if (host === "jobs.lever.co") {
    return segments[0] ? { atsType: "lever", slug: segments[0].toLowerCase() } : null;
  }

  if (host === "jobs.ashbyhq.com") {
    return segments[0]
      ? { atsType: "ashby", slug: decodeURIComponent(segments[0]) }
      : null;
  }

  if (host === "careers.smartrecruiters.com" || host === "jobs.smartrecruiters.com") {
    return segments[0] ? { atsType: "smartrecruiters", slug: segments[0] } : null;
  }

  if (host === "apply.workable.com") {
    return segments[0] ? { atsType: "workable", slug: segments[0].toLowerCase() } : null;
  }
  const workableSub = host.match(/^([a-z0-9-]+)\.workable\.com$/);
  if (workableSub && workableSub[1] !== "www" && workableSub[1] !== "apply") {
    return { atsType: "workable", slug: workableSub[1] };
  }

  return null;
}

// Validate a detected board against its public API; returns open role count
// and a display name when the API exposes one.
export async function validateBoard(
  detected: DetectedAts
): Promise<{ ok: boolean; openRoles?: number; name?: string }> {
  const headers = { accept: "application/json" };
  try {
    switch (detected.atsType) {
      case "greenhouse": {
        const res = await fetch(
          `https://boards-api.greenhouse.io/v1/boards/${detected.slug}/jobs`,
          { headers }
        );
        if (!res.ok) return { ok: false };
        const data = (await res.json()) as { jobs?: unknown[] };
        return { ok: true, openRoles: data.jobs?.length ?? 0 };
      }
      case "lever": {
        const res = await fetch(
          `https://api.lever.co/v0/postings/${detected.slug}?mode=json&limit=1`,
          { headers }
        );
        if (!res.ok) return { ok: false };
        const data = (await res.json()) as unknown[];
        return { ok: Array.isArray(data), openRoles: undefined };
      }
      case "ashby": {
        const res = await fetch(
          `https://api.ashbyhq.com/posting-api/job-board/${detected.slug}`,
          { headers }
        );
        if (!res.ok) return { ok: false };
        const data = (await res.json()) as { jobs?: unknown[] };
        return { ok: true, openRoles: data.jobs?.length ?? 0 };
      }
      case "smartrecruiters": {
        const res = await fetch(
          `https://api.smartrecruiters.com/v1/companies/${detected.slug}/postings?limit=1`,
          { headers }
        );
        if (!res.ok) return { ok: false };
        const data = (await res.json()) as { totalFound?: number };
        return { ok: true, openRoles: data.totalFound };
      }
      case "workable": {
        const res = await fetch(
          `https://apply.workable.com/api/v1/widget/accounts/${detected.slug}?details=false`,
          { headers }
        );
        if (!res.ok) return { ok: false };
        const data = (await res.json()) as { name?: string; jobs?: unknown[] };
        return { ok: true, openRoles: data.jobs?.length, name: data.name };
      }
    }
  } catch {
    return { ok: false };
  }
}
