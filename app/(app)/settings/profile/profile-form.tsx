"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Tables } from "@/lib/database.types";
import { updateProfile } from "./actions";

const MODELS = [
  { id: "claude-opus-4-8", label: "Claude Opus 4.8 (best quality)" },
  { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6 (balanced)" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5 (cheapest)" },
];

const FIELDS: Array<{
  name: keyof Tables<"profiles">;
  label: string;
  type?: string;
  placeholder?: string;
}> = [
  { name: "full_name", label: "Full name", placeholder: "Ada Lovelace" },
  { name: "email", label: "Contact email", type: "email" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "location", label: "Location", placeholder: "City, State" },
  { name: "linkedin_url", label: "LinkedIn URL", type: "url" },
  { name: "portfolio_url", label: "Portfolio URL", type: "url" },
  { name: "website_url", label: "Website URL", type: "url" },
  { name: "work_authorization", label: "Work authorization", placeholder: "e.g. US citizen" },
];

export function ProfileForm({ profile }: { profile: Tables<"profiles"> }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);

  return (
    <form action={action} className="max-w-lg space-y-4">
      {FIELDS.map((f) => (
        <div key={f.name} className="space-y-2">
          <Label htmlFor={f.name}>{f.label}</Label>
          <Input
            id={f.name}
            name={f.name}
            type={f.type ?? "text"}
            placeholder={f.placeholder}
            defaultValue={(profile[f.name] as string | null) ?? ""}
          />
        </div>
      ))}
      <div className="space-y-2">
        <Label>Default AI model</Label>
        <Select name="default_model" defaultValue={profile.default_model}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODELS.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.message && <p className="text-sm text-muted-foreground">{state.message}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
