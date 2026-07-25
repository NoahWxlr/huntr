// Deterministic (non-AI) matching of a job against a user's search config.

import { looksUsRemote, matchesMetro, type WorkType } from "./normalize.ts";

export interface SearchConfig {
  id: string;
  user_id: string;
  role_keywords: string[];
  exclude_keywords: string[];
  locations: Array<{ kind: string; value: string }>;
  work_types: WorkType[];
  salary_floor: number | null;
  include_no_salary: boolean;
}

export interface MatchableJob {
  title: string;
  location_raw: string | null;
  work_type: WorkType;
  salary_max: number | null;
}

export interface MatchResult {
  matched: boolean;
  reason?: Record<string, unknown>;
}

export function matchJob(job: MatchableJob, config: SearchConfig): MatchResult {
  const title = job.title.toLowerCase();

  const keywordHit = config.role_keywords.find((k) => title.includes(k.toLowerCase()));
  if (config.role_keywords.length > 0 && !keywordHit) return { matched: false };

  const excludeHit = config.exclude_keywords.find((k) => title.includes(k.toLowerCase()));
  if (excludeHit) return { matched: false };

  // Work type: unknown passes (kept for manual review), otherwise must be selected.
  if (
    job.work_type !== "unknown" &&
    config.work_types.length > 0 &&
    !config.work_types.includes(job.work_type)
  ) {
    return { matched: false };
  }

  // Location: any configured location may pass the job. No location config = pass.
  let locationHit: string | null = null;
  if (config.locations.length > 0) {
    const loc = job.location_raw ?? "";
    for (const l of config.locations) {
      if (l.kind === "remote_country") {
        if (job.work_type === "remote" && (loc === "" || looksUsRemote(loc))) {
          locationHit = `remote:${l.value}`;
          break;
        }
      } else if (l.kind === "metro") {
        if (loc !== "" && matchesMetro(loc, l.value)) {
          locationHit = `metro:${l.value}`;
          break;
        }
      } else if (l.kind === "city") {
        if (loc.toLowerCase().includes(l.value.toLowerCase())) {
          locationHit = `city:${l.value}`;
          break;
        }
      }
    }
    // Jobs with no parseable location pass for manual review.
    if (!locationHit && loc !== "") return { matched: false };
  }

  // Salary floor: only reject when a stated max is below the floor.
  if (config.salary_floor != null) {
    if (job.salary_max != null && job.salary_max < config.salary_floor) {
      return { matched: false };
    }
    if (job.salary_max == null && !config.include_no_salary) {
      return { matched: false };
    }
  }

  return {
    matched: true,
    reason: {
      keyword: keywordHit ?? null,
      location: locationHit,
      salary_max: job.salary_max,
    },
  };
}
