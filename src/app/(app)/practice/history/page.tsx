import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { getAttemptHistory } from "@/modules/practice/queries";

export const metadata: Metadata = { title: "My practice history" };

export default async function Page({ searchParams }: PageProps<"/practice/history">) {
  const viewer = await requireUser();
  const params = await searchParams;
  const parsed = z.coerce.number().int().min(1).max(10000).default(1).safeParse(params.page);
  if (!parsed.success) notFound();
  const history = await getAttemptHistory(viewer, parsed.data);
  return (
    <>
      <PageHeader title="Look how far you have come." eyebrow="My practice history"
        description="Your completed runs, answers, and explanations. This is a private learning record, not a competition."
        emoji="books" tone="sky" breadcrumb={[{ label: "Practice", href: "/practice" }, { label: "My history" }]}
        actions={<Button asChild variant="outline"><Link href="/practice">Keep practicing</Link></Button>} />
      {history.attempts.length === 0 ? <EmptyState title="Your first chapter starts here" emoji="open-book"
        description="Finish a practice quiz and it will appear here, ready to revisit whenever you like."
        action={<Button asChild><Link href="/practice">Find a quiz</Link></Button>} /> : (
        <>
          <div className="divide-y divide-border overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-border">
            {history.attempts.map((attempt) => (
              <Link key={attempt.id} href={`/practice/attempt/${attempt.id}`} className="flex flex-col gap-3 p-5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="font-display text-lg">{attempt.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{attempt.completedAt && formatClub(attempt.completedAt, "MMM d, yyyy 'at' h:mm a")} · {attempt.mode === "daily" ? "Daily challenge" : "Practice"}</p></div>
                <div className="flex items-center gap-3"><Badge variant="secondary">{attempt.correct} / {attempt.total} correct</Badge><span className="text-sm text-muted-foreground">+{attempt.rewardXp} XP</span></div>
              </Link>
            ))}
          </div>
          <div className="mt-6"><PaginationLinks page={history.page} totalPages={history.pages} basePath="/practice/history" /></div>
        </>
      )}
    </>
  );
}
