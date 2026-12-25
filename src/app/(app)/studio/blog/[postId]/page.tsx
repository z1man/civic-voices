import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Clock3, EyeOff, Flag, MessageSquareText, PartyPopper } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { BlogFlash } from "@/modules/blog/components/blog-flash";
import { BlogStatusBadge } from "@/modules/blog/components/blog-status-badge";
import { AuthorPostEditor } from "@/modules/blog/components/post-editor";
import { PostPreview } from "@/modules/blog/components/post-preview";
import { DeletePostButton, TakedownButton, WithdrawButton } from "@/modules/blog/components/studio-actions";
import { WorkflowSteps } from "@/modules/blog/components/workflow-steps";
import { WritingNotice } from "@/modules/blog/components/writing-notice";
import { BLOG_STATUS_META } from "@/modules/blog/constants";
import { getMyPost, type StudioPost } from "@/modules/blog/queries";
import { isAuthorEditable } from "@/modules/blog/service";

export const metadata: Metadata = { title: "My post · Blog Studio" };

function Callout({
  icon: Icon,
  tone,
  title,
  children,
  actions,
}: {
  icon: typeof Clock3;
  tone: "sun" | "coral" | "leaf" | "muted";
  title: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const styles = {
    sun: "bg-sun-soft text-sun-ink ring-sun/40",
    coral: "bg-coral-soft text-coral-ink ring-coral/30",
    leaf: "bg-leaf-soft text-leaf-ink ring-leaf/30",
    muted: "bg-muted text-muted-foreground ring-foreground/10",
  }[tone];
  return (
    <div className={cn("flex flex-col gap-4 rounded-xl p-4 ring-1 ring-inset sm:flex-row sm:items-center sm:justify-between sm:p-5", styles)}>
      <div className="flex min-w-0 items-start gap-3">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="min-w-0 text-sm leading-relaxed">
          <p className="font-semibold text-foreground">{title}</p>
          {children}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

function ReviewerNote({ post }: { post: StudioPost }) {
  if (!post.reviewNote) return null;
  return (
    <blockquote className="mt-2 rounded-lg bg-card/70 px-3.5 py-2.5 text-[0.9375rem] whitespace-pre-line text-foreground ring-1 ring-foreground/8">
      {post.reviewNote}
      <footer className="mt-1.5 text-xs text-muted-foreground">
        — {post.reviewerName ?? "A reviewer"}
        {post.reviewedAt && <>, {formatClub(post.reviewedAt, "MMM d")}</>}
      </footer>
    </blockquote>
  );
}

function StatusCallout({ post }: { post: StudioPost }) {
  const hidden = post.moderationStatus === "hidden" || post.moderationStatus === "rejected";
  switch (post.status) {
    case "changes_requested":
      return post.reviewNote ? (
        <Callout icon={MessageSquareText} tone="coral" title="A reviewer asked for changes">
          <p>Make your edits below, then resubmit when you&apos;re ready.</p>
          <ReviewerNote post={post} />
        </Callout>
      ) : (
        <Callout icon={MessageSquareText} tone="coral" title="A reviewer took this post down from the blog">
          <p>Ask a club leader what should change. You can edit it below and send it again.</p>
        </Callout>
      );
    // Withdrawn after a round of changes, or taken down because the writer asked for it.
    case "draft":
      return post.reviewNote ? (
        <Callout icon={MessageSquareText} tone="muted" title="A note from the reviewer">
          <ReviewerNote post={post} />
        </Callout>
      ) : null;
    case "in_review":
      return (
        <Callout
          icon={Clock3}
          tone="sun"
          title="Waiting for review"
          actions={<WithdrawButton id={post.id} />}
        >
          <p>
            Submitted {post.submittedAt ? <RelativeTime date={post.submittedAt} /> : "recently"}. A student leader or {CLUB.advisor.name} will
            read it soon — you&apos;ll get a notification.
          </p>
        </Callout>
      );
    case "published":
      return hidden ? (
        <Callout icon={EyeOff} tone="coral" title="A moderator has hidden this post from the blog">
          <p>It isn&apos;t public right now. A student leader or {CLUB.advisor.name} will follow up with you.</p>
        </Callout>
      ) : (
        <Callout
          icon={PartyPopper}
          tone="leaf"
          title={post.publishedAt ? `Published on ${formatClub(post.publishedAt, "MMMM d, yyyy")}` : "Published"}
          actions={
            <>
              {post.publicHref && (
                <Button asChild>
                  <Link href={post.publicHref}>
                    View on the blog
                    <ArrowUpRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              )}
              {post.takedownRequestedAt ? null : <TakedownButton id={post.id} />}
            </>
          }
        >
          {post.takedownRequestedAt ? (
            <p className="flex items-center gap-1.5 font-medium">
              <Flag aria-hidden className="size-3.5" />
              You asked to take it down. A reviewer will unpublish it soon.
            </p>
          ) : (
            <p>Only reviewers can edit a published post. Want it gone? Ask to take it down anytime.</p>
          )}
        </Callout>
      );
    case "declined":
      return (
        <Callout icon={MessageSquareText} tone="muted" title="This post won't be published">
          <p>Read the note, keep what you learned, and start something new anytime.</p>
          <ReviewerNote post={post} />
        </Callout>
      );
    default:
      return null;
  }
}

export default async function StudioPostPage({ params }: PageProps<"/studio/blog/[postId]">) {
  const user = await requireUser();
  const { postId } = await params;
  const post = await getMyPost(user, postId);
  if (!post) notFound();
  const editable = isAuthorEditable(post.status) && can(user, "blog.write");
  const deletable = post.status !== "published";

  return (
    <>
      <BlogFlash />
      <PageHeader
        size="compact"
        title={post.title}
        description={post.status === "changes_requested" && !post.reviewNote ? "It isn't on the blog anymore." : BLOG_STATUS_META[post.status].description}
        emoji={post.coverEmoji}
        tone={post.tone}
        breadcrumb={[{ label: "Blog Studio", href: "/studio/blog" }, { label: post.title }]}
        actions={<BlogStatusBadge status={post.status} className="h-7 px-2.5 text-sm" />}
      />
      <WritingNotice user={user} />

      <div className="grid gap-6">
        <WorkflowSteps status={post.status} />
        <StatusCallout post={post} />
      </div>

      <div className="mt-10">
        {editable ? (
          <AuthorPostEditor
            authorName={user.displayName}
            flags={post.flags}
            resubmitting={post.status === "changes_requested"}
            initial={{
              id: post.id,
              title: post.title,
              excerpt: post.summary,
              body: post.body,
              coverEmoji: post.coverEmoji,
              tone: post.tone,
              tags: post.tags,
            }}
          />
        ) : (
          <PostPreview
            label={post.status === "published" ? "Your published post" : "Your post"}
            title={post.title}
            excerpt={post.excerpt}
            body={post.body}
            coverEmoji={post.coverEmoji}
            tone={post.tone}
            tags={post.tags}
            authorName={user.displayName}
            publishedAt={post.status === "published" ? post.publishedAt : null}
            readingMinutes={post.readingMinutes}
          />
        )}
      </div>

      {deletable && (
        <Section className="mt-12 border-t border-border/70 pt-8" level={3} title="Delete this post" description="Deleting can't be undone.">
          <DeletePostButton id={post.id} />
        </Section>
      )}
    </>
  );
}
