import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ProfileForm } from "./profile-form";
import { deleteApiKey } from "./key-actions";
import { KeyForm } from "./key-form";

const PROVIDER_INFO = [
  {
    provider: "anthropic",
    title: "Anthropic",
    description: "Powers resume tailoring and application answer drafting.",
    hint: "Get one at console.anthropic.com → API keys. Billed to your account only.",
  },
  {
    provider: "adzuna",
    title: "Adzuna",
    description: "Free job-search aggregator (1,000 calls/month).",
    hint: "Register at developer.adzuna.com, then paste app_id:app_key (colon-separated).",
  },
  {
    provider: "jsearch",
    title: "JSearch (RapidAPI)",
    description: "Aggregated Google-for-Jobs listings, free tier available.",
    hint: "Subscribe to JSearch on rapidapi.com and paste your RapidAPI key.",
  },
] as const;

export default async function ProfileSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: keys }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("api_keys").select("provider, key_last4, created_at"),
  ]);
  if (!profile) redirect("/login");

  const byProvider = new Map(keys?.map((k) => [k.provider, k]) ?? []);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-base text-muted-foreground">
          Used to pre-fill applications and ground AI-drafted answers.
        </p>
      </div>
      <ProfileForm profile={profile} />

      <Separator />

      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">API keys</h2>
          <p className="text-base text-muted-foreground">
            Bring your own keys. They are encrypted at rest and never sent to
            the browser — only the last four characters are shown.
          </p>
        </div>
        <div className="grid max-w-2xl gap-4">
          {PROVIDER_INFO.map((p) => {
            const saved = byProvider.get(p.provider);
            return (
              <Card key={p.provider}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{p.title}</CardTitle>
                    {saved && <Badge variant="secondary">•••• {saved.key_last4}</Badge>}
                  </div>
                  <CardDescription>{p.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <KeyForm
                    provider={p.provider}
                    label={saved ? "Replace key" : "Add key"}
                    hint={p.hint}
                  />
                  {saved && (
                    <form action={deleteApiKey}>
                      <input type="hidden" name="provider" value={p.provider} />
                      <Button variant="ghost" size="sm" type="submit">
                        Remove key
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
