// URL normalization and dedup hashing (SHA-256 via Web Crypto).

const TRACKING_PARAMS = /^(utm_|gclid|fbclid|ref$|source$|src$|lever-)/;

export function normalizeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hostname = u.hostname.toLowerCase();
    u.hash = "";
    const kept = [...u.searchParams.entries()].filter(([k]) => !TRACKING_PARAMS.test(k));
    u.search = "";
    for (const [k, v] of kept.sort(([a], [b]) => a.localeCompare(b))) {
      u.searchParams.append(k, v);
    }
    let s = u.toString();
    if (s.endsWith("/")) s = s.slice(0, -1);
    return s;
  } catch {
    return rawUrl.trim();
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function urlHash(rawUrl: string): Promise<string> {
  return sha256Hex(normalizeUrl(rawUrl));
}

export function companyTitleHash(companyName: string, title: string): Promise<string> {
  return sha256Hex(`${companyName.trim().toLowerCase()}|${title.trim().toLowerCase()}`);
}
