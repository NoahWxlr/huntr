"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { runSearchNow, type RunNowResult } from "./actions";

export function RunNowButton() {
  const [result, setResult] = useState<RunNowResult | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="flex items-center gap-3">
      <Button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setResult(await runSearchNow());
            setTimeout(() => router.refresh(), 15000);
          })
        }
      >
        {pending ? "Queuing…" : "Run search now"}
      </Button>
      {result?.message && (
        <span className="text-sm text-muted-foreground">{result.message}</span>
      )}
      {result?.error && <span className="text-sm text-destructive">{result.error}</span>}
    </div>
  );
}
