import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteResume } from "../actions";
import { ResumeEditor } from "./editor";

export default async function ResumePage({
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
  const { data: resume } = await supabase.from("resumes").select("*").eq("id", id).single();
  if (!resume) notFound();

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/resumes" className="text-sm text-muted-foreground hover:underline">
            ← Resumes
          </Link>
          <Badge variant={resume.kind === "base" ? "default" : "secondary"}>{resume.kind}</Badge>
          {resume.model_used && (
            <span className="text-xs text-muted-foreground">via {resume.model_used}</span>
          )}
          {resume.job_id && (
            <Link href={`/jobs/${resume.job_id}`} className="text-sm text-muted-foreground hover:underline">
              view job →
            </Link>
          )}
        </div>
        {resume.kind === "tailored" && (
          <form action={deleteResume}>
            <input type="hidden" name="resume_id" value={resume.id} />
            <Button variant="ghost" size="sm">Delete</Button>
          </form>
        )}
      </div>
      <ResumeEditor key={resume.updated_at} resume={resume} />
    </div>
  );
}
