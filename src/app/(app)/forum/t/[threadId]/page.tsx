import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, MessageSquareDashed, MessagesSquare, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { REMOVED_LABEL } from "@/modules/forum/constants";
import { ForumPostingNotice } from "@/modules/forum/components/posting-notice";
import { ReplyForm } from "@/modules/forum/components/replies";
import { ReplyCard, ThreadArticle } from "@/modules/forum/components/thread-view";
import { getThread, listReplies, postsNeedReview } from "@/modules/forum/queries";
import { categoryHref, displayTitle, parsePage, plural, replyGate, threadHref } from "@/modules/forum/service";

// Shared by generateMetadata and the page within one request (same viewer object from getCurrentUser).
const loadThread = cache(getThread);

export async function generateMetadata({ params }: PageProps<"/forum/t/[threadId]">): Promise<Metadata> {
  const { threadId } = await params;
  const viewer = await getCurrentUser();
  const thread = viewer ? await loadThread(viewer, threadId) : null;
  return { title: thread ? `${displayTitle(thread)} · Forum` : "Forum" };
}

export default async function ThreadPage({ params, searchParams }: PageProps<"/forum/t/[threadId]">) {
  const user = await requireUser();
  const [{ threadId }, query] = await Promise.all([params, searchParams]);
  const thread = await loadThread(user, threadId);
  if (!thread) notFound();

  const [{ replies, total, page, totalPages }, reviewed] = await Promise.all([
    listReplies(user, thread.id, {
      page: parsePage(query.page),
      last: query.page === "last",
      postId: typeof query.post === "string" ? query.post : undefined,
    }),
    postsNeedReview(user),
  ]);
  const gate = replyGate(thread);
  const canPost = can(user, "content.post");
  const showReplies = replies.length > 0 || gate.open;

  return (
    <>
      <PageHeader
        size="compact"
        title={thread.deletedAt ? <span className="text-muted-foreground italic">{REMOVED_LABEL}</span> : thread.title}
        eyebrow={thread.category.name}
        emoji={thread.category.emoji}
        tone={thread.category.tone}
        breadcrumb={[
          { label: "Forum", href: "/forum" },
          { label: thread.category.name, href: categoryHref(thread.category.slug) },
          { label: "Discussion" },
        ]}
      />
      <ForumPostingNotice user={user} />
      <ThreadArticle thread={thread} viewer={user} />

      {showReplies && (
        <Section
          id="replies"
          className="mt-10"
          title={total > 0 ? plural(total, "reply", "replies") : "Replies"}
          description={totalPages > 1 ? `Page ${page} of ${totalPages}` : undefined}
        >
          {replies.length > 0 ? (
            <>
              <ol className="grid gap-3" aria-label="Replies">
                {replies.map((reply) => (
                  <ReplyCard key={reply.id} reply={reply} thread={thread} viewer={user} />
                ))}
              </ol>
              <PaginationLinks
                page={page}
                totalPages={totalPages}
                basePath={threadHref(thread.id)}
                label="Reply pages"
                className="mt-5"
              />
            </>
          ) : (
            <EmptyState
              icon={MessagesSquare}
              tone={thread.category.tone}
              size="sm"
              level={3}
              title="No replies yet"
              description="Be the first to respond — a kind question or a fresh idea is a great start."
            />
          )}
        </Section>
      )}

      <Section id="reply" className="mt-10" title={gate.open ? "Join the conversation" : undefined}>
        {gate.open && canPost ? (
          <ReplyForm
            threadId={thread.id}
            viewer={{ displayName: user.displayName, avatar: user.avatar, role: user.role }}
            reviewed={reviewed}
          />
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-card/40 p-4 text-sm text-muted-foreground">
            {thread.deletedAt ? (
              <MessageSquareDashed aria-hidden className="mt-0.5 size-4 shrink-0" />
            ) : gate.open ? (
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            ) : (
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="grid gap-3">
              <p>
                {!gate.open
                  ? gate.reason
                  : user.consentStatus === "pending"
                    ? "You can reply once the club advisor confirms your parent's permission."
                    : "Your account can read discussions but can't reply."}
              </p>
              <Button asChild variant="outline" size="sm" className="w-fit">
                <Link href={categoryHref(thread.category.slug)}>More in {thread.category.name}</Link>
              </Button>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
