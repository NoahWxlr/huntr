import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConfigForm } from "./config-form";

export default async function SearchSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: configs } = await supabase
    .from("search_configs")
    .select("*")
    .order("created_at")
    .limit(1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Search criteria</h1>
        <p className="text-sm text-muted-foreground">
          The weekly search (and “Run search now”) matches jobs against these rules.
        </p>
      </div>
      <ConfigForm config={configs?.[0] ?? null} />
    </div>
  );
}
