"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

// Upload a PDF and extract its text into a base resume's markdown.
// With no resumeId, creates a new base resume and navigates to it.
// With a resumeId, replaces that resume's markdown and refreshes in place.
export function PdfUpload({
  resumeId,
  label = "Upload PDF resume",
}: {
  resumeId?: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPending(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (resumeId) formData.append("resume_id", resumeId);
      const res = await fetch("/api/resumes/upload", { method: "POST", body: formData });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error ?? "Upload failed");
        setPending(false);
        return;
      }
      if (resumeId) {
        router.refresh();
        setPending(false);
      } else {
        router.push(`/resumes/${data.id}`);
      }
    } catch {
      setError("Upload failed — try again.");
      setPending(false);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-1">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={onChange}
        className="hidden"
        id={`pdf-upload-${resumeId ?? "new"}`}
      />
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
      >
        {pending ? "Reading PDF…" : label}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
