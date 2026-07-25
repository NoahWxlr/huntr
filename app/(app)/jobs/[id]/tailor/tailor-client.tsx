"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveTailoredResume } from "@/app/(app)/resumes/actions";

type Phase = "idle" | "streaming" | "review" | "saving";

export function TailorClient({
  jobId,
  baseResumeId,
}: {
  jobId: string;
  baseResumeId: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const modelRef = useRef<string | null>(null);
  const router = useRouter();

  const run = async () => {
    setPhase("streaming");
    setError(null);
    setText("");
    try {
      const res = await fetch("/api/ai/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, base_resume_id: baseResumeId }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      modelRef.current = res.headers.get("X-Model-Used");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setText(acc);
      }
      setText(acc.trim());
      setPhase("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPhase("idle");
    }
  };

  const save = async () => {
    setPhase("saving");
    const result = await saveTailoredResume({
      jobId,
      baseResumeId,
      markdown: text,
      modelUsed: modelRef.current,
    });
    if (result.error || !result.id) {
      setError(result.error ?? "Save failed");
      setPhase("review");
      return;
    }
    router.push(`/resumes/${result.id}`);
  };

  return (
    <div className="space-y-4">
      {phase === "idle" && (
        <Button onClick={run}>Tailor resume for this job</Button>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {(phase === "streaming" || phase === "review" || phase === "saving") && (
        <>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={26}
            readOnly={phase === "streaming"}
            className="font-mono text-sm"
            spellCheck={false}
          />
          <div className="flex items-center gap-3">
            {phase === "streaming" ? (
              <span className="text-sm text-muted-foreground">Streaming from Claude…</span>
            ) : (
              <>
                <Button onClick={save} disabled={phase === "saving"}>
                  {phase === "saving" ? "Saving…" : "Save tailored resume"}
                </Button>
                <Button variant="outline" onClick={run}>
                  Regenerate
                </Button>
                <span className="text-xs text-muted-foreground">
                  Edit freely before saving — then export a PDF from the resume page.
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
