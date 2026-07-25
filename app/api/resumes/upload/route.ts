import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractPdfText, pdfTextToMarkdown } from "@/lib/resumes/pdf-import";

export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024;

// POST multipart/form-data { file: PDF, resume_id?: string }
// Extracts text from the PDF and writes it into a base resume's markdown —
// creating one if resume_id isn't given. The PDF itself isn't kept; the
// extracted (editable) text becomes the source of truth going forward.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file");
  const resumeId = formData.get("resume_id");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Please upload a PDF file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "PDF is too large (max 8MB)" }, { status: 400 });
  }

  let markdown: string;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const rawText = await extractPdfText(buffer);
    if (rawText.trim().length < 40) {
      return NextResponse.json(
        {
          error:
            "Couldn't find readable text in that PDF — it may be a scanned image. Try pasting your resume text directly instead.",
        },
        { status: 422 }
      );
    }
    markdown = pdfTextToMarkdown(rawText);
  } catch {
    return NextResponse.json({ error: "Couldn't read that PDF. Is it a valid file?" }, { status: 422 });
  }

  if (typeof resumeId === "string" && resumeId) {
    const { data, error } = await supabase
      .from("resumes")
      .update({ markdown })
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .eq("kind", "base")
      .select("id, markdown")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "Resume not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  }

  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: user.id, kind: "base", title: "Base resume", markdown })
    .select("id, markdown")
    .single();
  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? "Save failed" }, { status: 500 });
  }
  return NextResponse.json(data);
}
