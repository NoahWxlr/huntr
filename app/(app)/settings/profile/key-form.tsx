"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveApiKey } from "./key-actions";

export function KeyForm({
  provider,
  label,
  hint,
}: {
  provider: string;
  label: string;
  hint: string;
}) {
  const [state, action, pending] = useActionState(saveApiKey, undefined);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="provider" value={provider} />
      <div className="space-y-2">
        <Label htmlFor={`key-${provider}`}>{label}</Label>
        <Input
          id={`key-${provider}`}
          name="key"
          type="password"
          placeholder="Paste your API key"
          autoComplete="off"
        />
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.message && <p className="text-sm text-muted-foreground">{state.message}</p>}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save key"}
      </Button>
    </form>
  );
}
