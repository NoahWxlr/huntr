import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DiscoverForm } from "./discover-form";
import { followAllSeeded, followCompany, unfollowCompany } from "./actions";

export default async function CompaniesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: companies }, { data: watchlist }] = await Promise.all([
    supabase.from("companies").select("*").order("name"),
    supabase.from("company_watchlist").select("company_id"),
  ]);

  const followedIds = new Set(watchlist?.map((w) => w.company_id) ?? []);
  const followed = (companies ?? []).filter((c) => followedIds.has(c.id));
  const suggested = (companies ?? []).filter((c) => !followedIds.has(c.id));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
          <p className="text-sm text-muted-foreground">
            Followed companies are scraped directly from their ATS job board —
            the freshest, most reliable source. Paste any careers link to add one.
          </p>
        </div>
        <DiscoverForm />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">
          Following <span className="text-muted-foreground">({followed.length})</span>
        </h2>
        {followed.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Not following anyone yet — add a URL above or follow suggestions below.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {followed.map((c) => (
              <Card key={c.id}>
                <CardContent className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.name}</p>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{c.ats_type}</Badge>
                      {!c.verified_at && (
                        <span className="text-xs text-muted-foreground">unverified</span>
                      )}
                    </div>
                  </div>
                  <form action={unfollowCompany}>
                    <input type="hidden" name="company_id" value={c.id} />
                    <Button variant="ghost" size="sm">Unfollow</Button>
                  </form>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-medium">
            Suggested <span className="text-muted-foreground">({suggested.length})</span>
          </h2>
          {suggested.length > 0 && (
            <form action={followAllSeeded}>
              <Button variant="outline" size="sm">Follow all</Button>
            </form>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {suggested.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.name}</p>
                  <Badge variant="outline">{c.ats_type}</Badge>
                </div>
                <form action={followCompany}>
                  <input type="hidden" name="company_id" value={c.id} />
                  <Button variant="secondary" size="sm">Follow</Button>
                </form>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
