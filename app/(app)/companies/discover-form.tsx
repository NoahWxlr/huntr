"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { discoverCompany } from "./actions";

export function DiscoverForm() {
  const [state, action, pending] = useActionState(discoverCompany, undefined);

  return (
    <div className="space-y-2">
      <form action={action} className="flex max-w-xl gap-2">
        <Input
          name="url"
          type="url"
          required
          placeholder="Paste any job or careers URL (Greenhouse, Lever, Ashby, SmartRecruiters, Workable)"
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Checking…" : "Add & follow"}
        </Button>
      </form>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.message && <p className="text-sm text-muted-foreground">{state.message}</p>}
    </div>
  );
}
