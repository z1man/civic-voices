import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowDown, EyeOff, Flag, Info, MessageSquareText } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { PageHeader } from "@/components/shared/page-header";
import { UserChip } from "@/components/shared/user-chip";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { NoAccess } from "@/modules/admin/components/no-access";
import { BlogFlash } from "@/modules/blog/components/blog-flash";
import { BlogStatusBadge } from "@/modules/blog/components/blog-status-badge";
import { PostPreview } from "@/modules/blog/components/post-preview";
import { ReviewActions } from "@/modules/blog/components/review-actions";
import { flagLabel, FLAG_HINTS } from "@/modules/blog/constants";
import { getReviewPost, type ReviewPost } from "@/modules/blog/queries";
import { tagLabel } from "@/modules/blog/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Review post · Blog review" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/blog")!;

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>
      <h2 className="mb-3 font-display text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

/** Status lines for reviewers (the writer-facing copy lives in BLOG_STATUS_META). */
const REVIEWER_STATUS: Record<ReviewPost["status"], string> = {
  draft: "Private draft.",
  in_review: "Waiting for a decision.",
  changes_requested: "Sent back to the writer with a note.",
  published: "Live on the public blog.",
  declined: "Not published — the writer can read the note.",
};

function decisionHelp(post: ReviewPost): string {
  if (!post.canReview) return `You wrote this post, so ${CLUB.advisor.name} or another student leader will review it.`;
  switch (post.status) {
    case "in_review":
      return "Read the whole post first. Publishing puts it on the public blog, the home page, and the RSS feed.";
    case "published":
      return "It's live. Edit small things yourself, or unpublish it to send it back to the writer.";
    case "changes_requested":
      return "Waiting for the writer to edit and resubmit.";
    case "declined":
      return "Declined. The writer can read your note.";
    default:
      return REVIEWER_STATUS[post.status];
  }
}

export default async function ReviewPostPage({ params }: PageProps<"/admin/blog/[postId]">) {
  const viewer = await requireUser();
  if (!can(viewer, "blog.publish")) return <NoAccess item={nav} />;
  const { postId } = await params;
  const post = await getReviewPost(viewer, postId);
  if (!post) notFound();
  const hidden = post.moderationStatus === "hidden" || post.moderationStatus === "rejected";

  return (
    <>
      <BlogFlash />
      <PageHeader
        size="compact"
        title={post.title}
        emoji={post.coverEmoji}
        tone={post.tone}
        breadcrumb={[{ label: "Blog review", href: "/admin/blog" }, { label: post.title }]}
        description={post.status === "changes_requested" && !post.reviewNote ? "Taken down. It's back with the writer." : REVIEWER_STATUS[post.status]}
        actions={<BlogStatusBadge status={post.status} className="h-7 px-2.5 text-sm" />}
      />

      <a
        href="#review-decision"
        className="-mt-4 mb-6 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
      >
        <ArrowDown aria-hidden className="size-4" />
        Go to the decision
      </a>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <PostPreview
          label="How it reads on the blog"
          title={post.title}
          excerpt={post.excerpt}
          body={post.body}
          coverEmoji={post.coverEmoji}
          tone={post.tone}
          tags={post.tags}
          authorName={post.author.displayName}
          publishedAt={post.status === "published" ? post.publishedAt : null}
          readingMinutes={post.readingMinutes}
        />

        <aside id="review-decision" className="grid min-w-0 scroll-mt-20 gap-4 lg:sticky lg:top-20" aria-label="Review">
          <Card title="Decision">
            <p className="mb-4 text-sm text-muted-foreground">{decisionHelp(post)}</p>
            {hidden && (
              <p className="mb-4 flex items-start gap-2 rounded-lg bg-coral-soft p-3 text-sm text-coral-ink">
                <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
                A moderator hid this post (for example, after a report). It isn&apos;t public until it&apos;s restored.
              </p>
            )}
            {post.takedownRequestedAt && post.status === "published" && (
              <p className="mb-4 flex items-start gap-2 rounded-lg bg-coral-soft p-3 text-sm text-coral-ink">
                <Flag aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  The writer asked to take this post down <RelativeTime date={post.takedownRequestedAt} />. Please unpublish it.
                </span>
              </p>
            )}
            <ReviewActions
              canModerate={can(viewer, "content.moderate")}
              post={{
                id: post.id,
                title: post.title,
                status: post.status,
                moderationStatus: post.moderationStatus,
                flags: post.flags,
                publicHref: post.publicHref,
                canReview: post.canReview,
                takedownRequested: !!post.takedownRequestedAt,
                version: post.updatedAt.toISOString(),
              }}
            />
          </Card>

          {post.flags.length > 0 && (
            <Card title="Automatic check">
              <ul className="grid gap-2 text-sm">
                {post.flags.map((flag) => (
                  <li key={flag} className="flex items-start gap-2">
                    <Flag aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
                    <span>
                      <span className="font-semibold">{flagLabel(flag)}.</span>{" "}
                      <span className="text-muted-foreground">{FLAG_HINTS[flag] ?? "Take a careful look."}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">The filter can be wrong — read the post and decide. When in doubt, ask for changes.</p>
            </Card>
          )}

          {post.reviewNote && post.status !== "published" && (
            <Card title={post.status === "in_review" ? "Earlier note to the writer" : "Note to the writer"}>
              <blockquote className="flex items-start gap-2 text-sm whitespace-pre-line">
                <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {post.reviewNote}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    — {post.reviewerName ?? "A reviewer"}
                    {post.reviewedAt && `, ${formatClub(post.reviewedAt, "MMM d")}`}
                  </span>
                </span>
              </blockquote>
            </Card>
          )}

          <Card title="Details">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Writer</dt>
              <dd className="min-w-0">
                <UserChip user={post.author} size="xs" showRole />
              </dd>
              {post.submittedAt && (
                <>
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd>
                    <RelativeTime date={post.submittedAt} />
                  </dd>
                </>
              )}
              {post.publishedAt && (
                <>
                  <dt className="text-muted-foreground">{post.status === "published" ? "Published" : "First published"}</dt>
                  <dd>{formatClub(post.publishedAt, "MMM d, yyyy")}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Length</dt>
              <dd>
                {post.wordCount.toLocaleString("en-US")} words · {post.readingMinutes} min read
              </dd>
              <dt className="text-muted-foreground">Topics</dt>
              <dd>{post.tags.length ? post.tags.map(tagLabel).join(", ") : "None"}</dd>
              {post.slug && (
                <>
                  <dt className="text-muted-foreground">Link</dt>
                  <dd className="truncate font-mono text-xs leading-5">/blog/{post.slug}</dd>
                </>
              )}
              {post.source === "writing_lab" && (
                <>
                  <dt className="text-muted-foreground">Started in</dt>
                  <dd>Writing Lab</dd>
                </>
              )}
            </dl>
            <p className="mt-4 flex items-start gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              <Info aria-hidden className="mt-px size-3.5 shrink-0" />
              The public blog shows the writer&apos;s display name only.
            </p>
          </Card>
        </aside>
      </div>
    </>
  );
}
