// Non-AI normalization: HTML → text, salary parsing, work-type inference,
// and metro alias matching used by the criteria matcher.

export function htmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Parse a yearly USD salary range out of free text, e.g.
// "$140,000 - $185,000", "$140K–$185K", "140k to 185k USD".
export function parseSalaryRange(text: string): { min?: number; max?: number } {
  const normalize = (numStr: string, k: boolean): number => {
    const n = Number(numStr.replace(/,/g, ""));
    return k || n < 1000 ? n * 1000 : n;
  };
  const re =
    /\$?\s*(\d{2,3}(?:,\d{3})?)\s*(k)?\s*(?:-|–|—|to)\s*\$?\s*(\d{2,3}(?:,\d{3})?)\s*(k)?/i;
  const m = text.match(re);
  if (!m) return {};
  const min = normalize(m[1], !!m[2]);
  const max = normalize(m[3], !!m[4]);
  // Sanity: yearly salaries only; ignore hourly rates and nonsense.
  if (min < 20000 || max > 2000000 || max < min) return {};
  return { min, max };
}

export type WorkType = "remote" | "hybrid" | "onsite" | "unknown";

export function inferWorkType(opts: {
  hint?: "remote" | "hybrid" | "onsite";
  locationRaw?: string;
  title?: string;
}): WorkType {
  if (opts.hint) return opts.hint;
  const haystack = `${opts.locationRaw ?? ""} ${opts.title ?? ""}`.toLowerCase();
  if (/\bhybrid\b/.test(haystack)) return "hybrid";
  if (/\bremote\b/.test(haystack)) return "remote";
  if (/\bon[- ]?site\b|\bin[- ]?office\b/.test(haystack)) return "onsite";
  return "unknown";
}

// Metro presets: canonical location groups users can select in search configs.
export const METRO_ALIASES: Record<string, string[]> = {
  dmv: [
    "washington", "district of columbia", ", dc", "dc metro", "arlington",
    "alexandria", "mclean", "tysons", "reston", "falls church", "bethesda",
    "rockville", "silver spring", "maryland", "virginia",
  ],
  denver: ["denver", "boulder", "colorado"],
  sf_bay: [
    "san francisco", "bay area", "oakland", "berkeley", "palo alto",
    "menlo park", "mountain view", "sunnyvale", "cupertino", "san jose",
    "redwood city", "south san francisco", "san mateo",
  ],
  nyc: ["new york", "brooklyn", ", ny", "nyc"],
  seattle: ["seattle", "bellevue", "redmond", "washington state"],
  austin: ["austin", ", tx"],
  chicago: ["chicago", ", il"],
  boston: ["boston", "cambridge", ", ma"],
  la: ["los angeles", "santa monica", "culver city", ", ca"],
};

export function matchesMetro(locationRaw: string, metro: string): boolean {
  const aliases = METRO_ALIASES[metro];
  if (!aliases) return false;
  const loc = locationRaw.toLowerCase();
  return aliases.some((a) => loc.includes(a));
}

export function looksUsRemote(locationRaw: string): boolean {
  const loc = locationRaw.toLowerCase();
  if (/\b(united states|usa|u\.s\.|us only|north america|americas)\b/.test(loc)) return true;
  // Bare "Remote" with no country qualifier: treat as possibly-US, keep it.
  if (/\bremote\b/.test(loc) && !/\b(emea|europe|uk|canada|apac|asia|australia|latam|germany|france|india)\b/.test(loc)) {
    return true;
  }
  return false;
}
