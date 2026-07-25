"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Tables } from "@/lib/database.types";
import { saveSearchConfig } from "./actions";

const METROS: Array<{ id: string; label: string }> = [
  { id: "dmv", label: "DC / Maryland / Virginia" },
  { id: "denver", label: "Denver / Boulder" },
  { id: "sf_bay", label: "SF Bay Area" },
  { id: "nyc", label: "New York" },
  { id: "seattle", label: "Seattle" },
  { id: "austin", label: "Austin" },
  { id: "chicago", label: "Chicago" },
  { id: "boston", label: "Boston" },
  { id: "la", label: "Los Angeles" },
];

const WORK_TYPES = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "onsite", label: "On-site" },
];

const SOURCES = [
  { id: "greenhouse", label: "Greenhouse", free: true },
  { id: "lever", label: "Lever", free: true },
  { id: "ashby", label: "Ashby", free: true },
  { id: "smartrecruiters", label: "SmartRecruiters", free: true },
  { id: "workable", label: "Workable", free: true },
  { id: "adzuna", label: "Adzuna", free: false },
  { id: "jsearch", label: "JSearch", free: false },
];

function CheckItem({
  name,
  label,
  defaultChecked,
  hint,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
  hint?: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox name={name} defaultChecked={defaultChecked} />
      <span>{label}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function ConfigForm({ config }: { config: Tables<"search_configs"> | null }) {
  const [state, action, pending] = useActionState(saveSearchConfig, undefined);
  const locations = (config?.locations ?? []) as Array<{ kind: string; value: string }>;
  const metroSet = new Set(locations.filter((l) => l.kind === "metro").map((l) => l.value));
  const remoteUs = config ? locations.some((l) => l.kind === "remote_country") : true;
  const workSet = new Set(config?.work_types ?? ["remote", "hybrid"]);
  const sourceSet = new Set(
    config?.sources_enabled ?? ["greenhouse", "lever", "ashby", "smartrecruiters", "workable"]
  );

  return (
    <form action={action} className="max-w-2xl space-y-6">
      {config && <input type="hidden" name="config_id" value={config.id} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">What are you looking for?</CardTitle>
          <CardDescription>
            A job matches if its title contains <em>any</em> role keyword and none of
            the excluded words.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Search name</Label>
            <Input id="name" name="name" defaultValue={config?.name ?? "My search"} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="role_keywords">Role keywords (one per line or comma-separated)</Label>
            <Textarea
              id="role_keywords"
              name="role_keywords"
              rows={3}
              placeholder={"product designer\nproduct design\ndesign lead"}
              defaultValue={(config?.role_keywords ?? []).join("\n")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="exclude_keywords">Exclude words (optional)</Label>
            <Input
              id="exclude_keywords"
              name="exclude_keywords"
              placeholder="intern, contract, graphic"
              defaultValue={(config?.exclude_keywords ?? []).join(", ")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Where & how</CardTitle>
          <CardDescription>
            A job passes if it matches any selected location. Jobs with no location
            listed are kept for manual review.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Work type</Label>
            <div className="flex gap-6">
              {WORK_TYPES.map((w) => (
                <CheckItem
                  key={w.id}
                  name={`work_${w.id}`}
                  label={w.label}
                  defaultChecked={workSet.has(w.id as never)}
                />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Locations</Label>
            <CheckItem name="remote_us" label="Fully remote (US)" defaultChecked={remoteUs} />
            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
              {METROS.map((m) => (
                <CheckItem
                  key={m.id}
                  name={`metro_${m.id}`}
                  label={m.label}
                  defaultChecked={metroSet.has(m.id)}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Compensation</CardTitle>
          <CardDescription>
            Jobs whose stated maximum is below your floor are filtered out. Most
            listings don’t state salary — keep them unless you want a strict filter.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="salary_floor">Minimum salary (USD/year, blank = no floor)</Label>
            <Input
              id="salary_floor"
              name="salary_floor"
              inputMode="numeric"
              placeholder="125000"
              defaultValue={config?.salary_floor ?? ""}
            />
          </div>
          <CheckItem
            name="include_no_salary"
            label="Keep jobs that don’t list a salary"
            defaultChecked={config?.include_no_salary ?? true}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sources</CardTitle>
          <CardDescription>
            ATS boards cover your followed companies. Adzuna and JSearch search the
            whole market but need an API key in Settings → API keys.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SOURCES.map((s) => (
              <CheckItem
                key={s.id}
                name={`source_${s.id}`}
                label={s.label}
                hint={s.free ? undefined : "needs key"}
                defaultChecked={sourceSet.has(s.id as never)}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <CheckItem name="is_active" label="Search is active" defaultChecked={config?.is_active ?? true} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save criteria"}
        </Button>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.message && <p className="text-sm text-muted-foreground">{state.message}</p>}
    </form>
  );
}
