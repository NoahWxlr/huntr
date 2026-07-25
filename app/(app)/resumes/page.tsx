import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createBaseResume } from "./actions";
import { PdfUpload } from "./pdf-upload";

export default async function ResumesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, kind, title, updated_at, pdf_path, jobs(company_name)")
    .order("kind")
    .order("updated_at", { ascending: false });

  const bases = (resumes ?? []).filter((r) => r.kind === "base");
  const tailored = (resumes ?? []).filter((r) => r.kind === "tailored");

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
          <p className="text-sm text-muted-foreground">
            Keep one base resume as the source of truth; tailor it per job.
          </p>
        </div>
        {bases.length === 0 && (
          <div className="flex items-center gap-2">
            <PdfUpload label="Upload PDF resume" />
            <form action={createBaseResume}>
              <Button variant="ghost">Start from scratch</Button>
            </form>
          </div>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">Base</h2>
        {bases.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No base resume yet — upload a PDF and we&apos;ll extract the text
            for you to edit, or start from a blank template.
          </p>
        ) : (
          <ul className="divide-y">
            {bases.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-3">
                <Link href={`/resumes/${r.id}`} className="font-medium hover:underline">
                  {r.title}
                </Link>
                <span className="text-xs text-muted-foreground">
                  updated {new Date(r.updated_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">
          Tailored <span className="text-muted-foreground">({tailored.length})</span>
        </h2>
        {tailored.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Tailor from any job&apos;s page — open a job and hit “Tailor resume”.
          </p>
        ) : (
          <ul className="divide-y">
            {tailored.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-3">
                <Link href={`/resumes/${r.id}`} className="min-w-0 truncate font-medium hover:underline">
                  {r.title}
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  {r.pdf_path && <Badge variant="secondary">PDF</Badge>}
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
