import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { MyFeedbackCard } from "@/modules/feedback/components/feedback-cards";
import { FeedbackNav } from "@/modules/feedback/components/feedback-nav";
import { listMyFeedback } from "@/modules/feedback/queries";

export const metadata: Metadata = { title: "My feedback" };

const STEPS = [
  { title: "You tell us", body: "A bug, an idea, or a typo — from any page, with the Feedback button at the top." },
  { title: "We read and reply", body: "The club advisor and our AI dev assistant read every message and answer right here." },
  { title: "You see what changed", body: "Fixes and new features show up on What's new, and you get a notification." },
];

export default async function Page({ searchParams }: PageProps<"/feedback">) {
  const user = await requireUser();
  const query = await searchParams;
  const requested = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Number(query.page) : 1;
  const { items, page, totalPages } = await listMyFeedback(user, { page: requested });
  const canSend = can(user, "feedback.submit");
  const newButton = canSend && (
    <Button asChild size="lg">
      <Link href="/feedback/new">
        <Plus aria-hidden data-icon="inline-start" />
        New feedback
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader
        eyebrow="Feedback"
        title="Help shape Civic Voices"
        description="Found a bug or have an idea? Tell the team. Only you, the club advisor, and our AI dev assistant can read what you send."
        emoji="thought-balloon"
        tone="berry"
        actions={newButton}
      />
      <FeedbackNav current="/feedback" />
      {!canSend && (
        <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">
          You can send feedback once the club advisor confirms your parent&apos;s permission. Until then, a club leader can pass your idea along!
        </p>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          {items.length ? (
            <div className="grid gap-3">
              {items.map((item) => <MyFeedbackCard key={item.id} item={item} />)}
              <PaginationLinks page={page} totalPages={totalPages} basePath="/feedback" className="mt-3" />
            </div>
          ) : (
            <EmptyState
              emoji="thought-balloon"
              tone="berry"
              title="Your ideas make this place better"
              description="Nothing sent yet. When something breaks, confuses you, or sparks an idea, tell us — it takes a minute."
              action={newButton || undefined}
              secondaryAction={
                <Button asChild variant="ghost" size="lg">
                  <Link href="/feedback/updates">See what&apos;s new</Link>
                </Button>
              }
            />
          )}
        </div>
        <aside aria-labelledby="how-feedback-works" className="h-fit rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
          <h2 id="how-feedback-works" className="font-display text-lg font-semibold">How feedback works</h2>
          <ol className="mt-4 grid gap-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-berry-soft text-sm font-semibold text-berry-ink">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold">{step.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex gap-2 rounded-lg bg-grape-soft/60 p-3 text-xs leading-relaxed text-grape-ink">
            <Bot aria-hidden className="mt-0.5 size-4 shrink-0" />
            The AI dev assistant helps build this site. It sees your message and page details, but is never given your name or username.
          </p>
        </aside>
      </div>
    </>
  );
}
