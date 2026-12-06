import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { ForumGuidelines } from "@/modules/forum/components/forum-aside";
import { ForumPostingNotice } from "@/modules/forum/components/posting-notice";
import { ThreadForm } from "@/modules/forum/components/thread-form";
import { getThreadForEdit, postsNeedReview } from "@/modules/forum/queries";
import { categoryHref, threadHref, truncate } from "@/modules/forum/service";

export const metadata: Metadata = { title: "Edit discussion · Forum" };

export default async function EditThreadPage({ params }: PageProps<"/forum/t/[threadId]/edit">) {
  const user = await requireUser();
  const { threadId } = await params;
  const thread = await getThreadForEdit(user, threadId);
  if (!thread) notFound();
  const reviewed = await postsNeedReview(user);

  return (
    <>
      <PageHeader
        size="compact"
        title="Edit your discussion"
        description="Fix a typo or add a detail. Your edit is checked by the safety filter again."
        emoji={thread.category.emoji}
        tone={thread.category.tone}
        breadcrumb={[
          { label: "Forum", href: "/forum" },
          { label: thread.category.name, href: categoryHref(thread.category.slug) },
          { label: truncate(thread.title, 40), href: threadHref(thread.id) },
          { label: "Edit" },
        ]}
      />
      <ForumPostingNotice user={user} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        {can(user, "content.post") ? (
          <ThreadForm
            mode="edit"
            initial={{ id: thread.id, title: thread.title, body: thread.body }}
            reviewed={reviewed}
            cancelHref={threadHref(thread.id)}
          />
        ) : (
          <EmptyState
            emoji="lock"
            title="Editing is paused for your account"
            description="You can still read your discussion, or delete it from its page."
            action={
              <Button asChild size="lg">
                <Link href={threadHref(thread.id)}>Back to the discussion</Link>
              </Button>
            }
          />
        )}
        <ForumGuidelines />
      </div>
    </>
  );
}
