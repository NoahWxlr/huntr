import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { TailorClient } from "./tailor-client";

export default async function TailorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const [{ data: job }, { data: base }, { data: hasKey }] = await Promise.all([
    supabase.from("jobs").select("id, title, company_name").eq("id", id).single(),
    supabase.from("resumes").select("id, title").eq("kind", "base").order("created_at").limit(1).maybeSingle(),
    supabase.from("api_keys").select("provider").eq("provider", "anthropic").maybeSingle(),
  ]);
  if (!job) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/jobs/${job.id}`} className="text-sm text-muted-foreground hover:underline">
          ← Back to job
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Tailor resume — {job.title}
        </h1>
        <p className="text-sm text-muted-foreground">{job.company_name}</p>
      </div>

      {!base ? (
        <div className="space-y-2 text-sm">
          <p>You need a base resume first.</p>
          <Link href="/resumes" className={buttonVariants()}>
            Set up your base resume
          </Link>
        </div>
      ) : !hasKey ? (
        <div className="space-y-2 text-sm">
          <p>Add your Anthropic API key to power tailoring.</p>
          <Link href="/settings/profile" className={buttonVariants()}>
            Add API key
          </Link>
        </div>
      ) : (
        <TailorClient jobId={job.id} baseResumeId={base.id} />
      )}
    </div>
  );
}
