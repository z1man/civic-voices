import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import { getBlogHubSummary } from "../queries";
import { CoverArt } from "./cover-art";
import { postHref } from "./post-card";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Hub dashboard widget: "Your blog posts" (count + continue link) for writers with unpublished posts,
 * otherwise the newest public post. Renders nothing when there is neither.
 */
export async function BlogHubWidget({ user }: HubWidgetProps) {
  const summary = await getBlogHubSummary(user);

  if (summary.canWrite && (summary.latestDraft || summary.inReview > 0)) {
    const draft = summary.latestDraft;
    const counts = [summary.drafts > 0 && `${plural(summary.drafts, "draft")} in progress`, summary.inReview > 0 && `${summary.inReview} in review`]
      .filter(Boolean)
      .join(" · ");
    return (
      <HubSection id="blog-drafts" eyebrow="Blog Studio" emoji="newspaper" tone="ink" title="Your blog posts" href="/studio/blog" linkLabel="All my posts">
        <HubCard className="grid gap-4">
          <div className="flex items-start gap-4">
            {draft && <CoverArt emoji={draft.coverEmoji} tone={draft.tone} size="tile" />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{counts}</p>
              {draft ? (
                <>
                  <h3 className="mt-1 line-clamp-2 font-display text-lg leading-snug font-semibold">{draft.title}</h3>
                  {draft.status === "changes_requested" ? (
                    <p className="mt-1 text-sm font-medium text-coral-ink">{draft.hasReviewNote ? "A reviewer left you a note." : "A reviewer took it down from the blog."}</p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock3 aria-hidden className="size-3.5" />
                      Edited <RelativeTime date={draft.updatedAt} />
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">A student leader or the advisor is reading your post. We&apos;ll let you know.</p>
              )}
            </div>
          </div>
          {draft && (
            <Button asChild size="sm" className="w-fit">
              <Link href={`/studio/blog/${draft.id}`}>
                {draft.status !== "changes_requested" ? "Continue writing" : draft.hasReviewNote ? "Read the note" : "Open it"}
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </HubCard>
      </HubSection>
    );
  }

  const post = summary.latestPost;
  if (!post) return null;
  return (
    <HubSection id="blog-latest" eyebrow="Club blog" emoji="newspaper" tone="ink" title="Fresh from the blog" href="/blog" linkLabel="All posts">
      <HubCard className="group flex items-start gap-4 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
        <CoverArt emoji={post.coverEmoji} tone={post.tone} size="tile" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg leading-snug font-semibold">
            <Link
              href={postHref(post.slug)}
              className="outline-none after:absolute after:inset-0 after:rounded-xl group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4"
            >
              {post.title}
            </Link>
          </h3>
          {post.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{post.excerpt}</p>}
          <p className="mt-2 text-xs text-muted-foreground">
            {post.authorName} · {formatClub(post.publishedAt, "MMM d")} · {post.readingMinutes} min read
          </p>
        </div>
      </HubCard>
      {summary.canWrite && (
        <p className="mt-3 text-sm text-muted-foreground">
          Have a story to share?{" "}
          <Link href="/studio/blog/new" className="font-medium text-primary underline-offset-4 hover:underline">
            Start a post
          </Link>
        </p>
      )}
    </HubSection>
  );
}
