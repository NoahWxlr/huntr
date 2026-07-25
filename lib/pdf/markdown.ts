// Minimal markdown block parser for resume rendering. Supports the structures
// resumes actually use: headings (#, ##, ###), bullet lists, paragraphs, and
// **bold** / *italic* inline spans. Anything fancier renders as plain text.

export type InlineSpan = { text: string; bold?: boolean; italic?: boolean };

export type Block =
  | { type: "h1"; spans: InlineSpan[] }
  | { type: "h2"; spans: InlineSpan[] }
  | { type: "h3"; spans: InlineSpan[] }
  | { type: "bullet"; spans: InlineSpan[] }
  | { type: "paragraph"; spans: InlineSpan[] };

export function parseInline(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) spans.push({ text: text.slice(last, m.index) });
    if (m[2] != null) spans.push({ text: m[2], bold: true });
    else spans.push({ text: m[3] ?? m[4] ?? "", italic: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) spans.push({ text: text.slice(last) });
  return spans.length > 0 ? spans : [{ text }];
}

export function parseMarkdownBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: "paragraph", spans: parseInline(paragraph.join(" ")) });
      paragraph = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (trimmed === "") {
      flush();
    } else if (trimmed.startsWith("### ")) {
      flush();
      blocks.push({ type: "h3", spans: parseInline(trimmed.slice(4)) });
    } else if (trimmed.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", spans: parseInline(trimmed.slice(3)) });
    } else if (trimmed.startsWith("# ")) {
      flush();
      blocks.push({ type: "h1", spans: parseInline(trimmed.slice(2)) });
    } else if (/^[-*+]\s+/.test(trimmed)) {
      flush();
      blocks.push({ type: "bullet", spans: parseInline(trimmed.replace(/^[-*+]\s+/, "")) });
    } else {
      paragraph.push(trimmed);
    }
  }
  flush();
  return blocks;
}
