import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FeedbackNav } from "@/modules/feedback/components/feedback-nav";
import { UpdatePost } from "@/modules/feedback/components/update-post";
import { listPublishedUpdates } from "@/modules/feedback/queries";

export const metadata: Metadata = { title: "What's new" };

export default async function Page({ searchParams }: PageProps<"/feedback/updates">) {
  const user = await requireUser();
  const query = await searchParams;
  const requested = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Number(query.page) : 1;
  const { updates, page, totalPages } = await listPublishedUpdates(user, { page: requested });
  return (
    <>
      <PageHeader
        eyebrow="You said, we did"
        title="What's new on Civic Voices"
        description="Fixes and features that started as member feedback. If yours helped, you'll see a thank-you on the post."
        emoji="megaphone"
        tone="teal"
      />
      <FeedbackNav current="/feedback/updates" />
      {updates.length ? (
        <div className="grid max-w-3xl gap-6">
          {updates.map((update) => <UpdatePost key={update.id} update={update} />)}
          <PaginationLinks page={page} totalPages={totalPages} basePath="/feedback/updates" />
        </div>
      ) : (
        <EmptyState
          emoji="megaphone"
          tone="teal"
          title="The first update is on its way"
          description="When a bug gets fixed or an idea ships, the team posts it here — and thanks the members who suggested it."
          action={
            can(user, "feedback.submit") ? (
              <Button asChild size="lg"><Link href="/feedback/new">Share an idea</Link></Button>
            ) : undefined
          }
        />
      )}
    </>
  );
}
