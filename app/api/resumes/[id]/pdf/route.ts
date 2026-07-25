import { createElement } from "react";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { parseMarkdownBlocks } from "@/lib/pdf/markdown";
import { ResumeDocument } from "@/lib/pdf/ResumeDocument";

export const maxDuration = 60;

function safeName(s: string): string {
  return s.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "Resume";
}

// POST → renders the resume to PDF, stores it, returns a signed URL.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await params;
  const { data: resume } = await supabase
    .from("resumes")
    .select("*, jobs(company_name, title)")
    .eq("id", id)
    .single();
  if (!resume) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  if (!resume.markdown.trim()) {
    return NextResponse.json({ error: "Resume is empty" }, { status: 400 });
  }

  const blocks = parseMarkdownBlocks(resume.markdown);
  const buffer = await renderToBuffer(
    createElement(ResumeDocument, { blocks }) as Parameters<typeof renderToBuffer>[0]
  );

  const nameFromH1 = blocks.find((b) => b.type === "h1")?.spans.map((s) => s.text).join("");
  const company = resume.jobs?.company_name;
  const fileName = company
    ? `${safeName(nameFromH1 ?? "Resume")}_${safeName(company)}.pdf`
    : `${safeName(resume.title)}.pdf`;
  const path = `${user.id}/${resume.id}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from("resumes")
    .upload(path, buffer, { contentType: "application/pdf", upsert: true });
  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  await supabase.from("resumes").update({ pdf_path: path }).eq("id", resume.id);

  const { data: signed, error: signError } = await supabase.storage
    .from("resumes")
    .createSignedUrl(path, 3600);
  if (signError || !signed) {
    return NextResponse.json({ error: "Could not sign URL" }, { status: 500 });
  }
  return NextResponse.json({ url: signed.signedUrl, path });
}
