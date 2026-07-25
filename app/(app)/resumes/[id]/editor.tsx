"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Tables } from "@/lib/database.types";
import { saveResume } from "../actions";
import { PdfUpload } from "../pdf-upload";

export function ResumeEditor({ resume }: { resume: Tables<"resumes"> }) {
  const [state, action, pending] = useActionState(saveResume, undefined);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfPending, startPdf] = useTransition();

  const exportPdf = () =>
    startPdf(async () => {
      setPdfError(null);
      const res = await fetch(`/api/resumes/${resume.id}/pdf`, { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setPdfError(data.error ?? "PDF export failed");
        return;
      }
      window.open(data.url, "_blank");
    });

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="resume_id" value={resume.id} />
      <Input name="title" defaultValue={resume.title} className="max-w-md font-medium" />
      <Textarea
        name="markdown"
        defaultValue={resume.markdown}
        rows={28}
        className="font-mono text-sm"
        spellCheck={false}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="outline" disabled={pdfPending} onClick={exportPdf}>
          {pdfPending ? "Rendering…" : "Export PDF"}
        </Button>
        {resume.kind === "base" && (
          <PdfUpload resumeId={resume.id} label="Replace with PDF" />
        )}
        {state?.message && <span className="text-sm text-muted-foreground">{state.message}</span>}
        {state?.error && <span className="text-sm text-destructive">{state.error}</span>}
        {pdfError && <span className="text-sm text-destructive">{pdfError}</span>}
      </div>
    </form>
  );
}
