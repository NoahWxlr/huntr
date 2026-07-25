"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveAnswer } from "./actions";

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
      title="Click to copy"
    >
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block truncate">{value}</span>
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {copied ? "Copied ✓" : "Copy"}
      </span>
    </button>
  );
}

const COMMON_QUESTIONS = [
  "Why do you want to work at this company?",
  "Tell us about yourself.",
  "What are your salary expectations?",
  "Why are you a great fit for this role?",
];

export function AnswerDrafter({ jobId }: { jobId: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [phase, setPhase] = useState<"idle" | "streaming" | "review" | "saving">("idle");
  const [asTemplate, setAsTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const draft = async (q: string) => {
    setQuestion(q);
    setPhase("streaming");
    setError(null);
    setSavedNote(null);
    setAnswer("");
    try {
      const res = await fetch("/api/ai/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, question: q }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setAnswer(acc);
      }
      setAnswer(acc.trim());
      setPhase("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPhase("idle");
    }
  };

  const save = async () => {
    setPhase("saving");
    const result = await saveAnswer({
      jobId,
      question,
      answer,
      isTemplate: asTemplate,
    });
    if (result.error) {
      setError(result.error);
      setPhase("review");
      return;
    }
    setSavedNote(asTemplate ? "Saved to your answer bank." : "Saved to this job.");
    setPhase("idle");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Draft an answer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {COMMON_QUESTIONS.map((q) => (
            <Button
              key={q}
              variant="outline"
              size="sm"
              disabled={phase === "streaming"}
              onClick={() => draft(q)}
            >
              {q}
            </Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Or paste any application question…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && question.trim()) draft(question.trim());
            }}
          />
          <Button
            disabled={!question.trim() || phase === "streaming"}
            onClick={() => draft(question.trim())}
          >
            {phase === "streaming" ? "Drafting…" : "Draft"}
          </Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {savedNote && <p className="text-sm text-muted-foreground">{savedNote}</p>}
        {(phase === "streaming" || phase === "review" || phase === "saving") && (
          <>
            <Textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={8}
              readOnly={phase === "streaming"}
            />
            {phase !== "streaming" && (
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={save} disabled={phase === "saving"}>
                  {phase === "saving" ? "Saving…" : "Save answer"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigator.clipboard.writeText(answer)}
                >
                  Copy
                </Button>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={asTemplate}
                    onCheckedChange={(v) => setAsTemplate(v === true)}
                  />
                  Save as reusable template
                </label>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
