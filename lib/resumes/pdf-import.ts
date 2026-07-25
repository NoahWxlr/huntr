import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

// Extract raw text from an uploaded PDF resume. unpdf ships a serverless
// build of PDF.js with a pure-JS DOMMatrix polyfill (no native canvas
// binary), so it works reliably in Vercel's Node serverless runtime — unlike
// pdf-parse, which depends on @napi-rs/canvas and crashes there.
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

const SECTION_WORDS = new Set([
  "summary", "professional summary", "objective", "profile",
  "experience", "work experience", "professional experience", "employment history",
  "education", "skills", "technical skills", "core competencies",
  "projects", "certifications", "awards", "publications",
  "volunteer", "volunteering", "references", "contact",
]);

function looksLikeHeading(line: string): boolean {
  const normalized = line.toLowerCase().replace(/:+$/, "").trim();
  if (SECTION_WORDS.has(normalized)) return true;
  return (
    line.length > 2 &&
    line.length < 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    !/[.,]/.test(line)
  );
}

// Light heuristic conversion of extracted plain text into editable markdown:
// first line becomes the name heading, short all-caps/known section words
// become subheadings, bullet glyphs are normalized to "- ". Everything else
// stays as plain paragraph text for the user to clean up by hand.
export function pdfTextToMarkdown(rawText: string): string {
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => !/^--\s*\d+\s*of\s*\d+\s*--$/.test(l));

  const out: string[] = [];
  let sawName = false;
  for (const line of lines) {
    if (line === "") {
      out.push("");
      continue;
    }
    if (!sawName) {
      out.push(`# ${line}`);
      sawName = true;
      continue;
    }
    if (looksLikeHeading(line)) {
      out.push(`## ${line}`);
      continue;
    }
    if (/^[•\-*▪◦]\s*/.test(line)) {
      out.push(`- ${line.replace(/^[•\-*▪◦]\s*/, "")}`);
      continue;
    }
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
