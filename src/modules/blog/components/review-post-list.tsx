import Link from "next/link";
import { Flag } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { flagLabel, type ReviewFilter } from "../constants";
import type { ReviewPostSummary } from "../queries";
import { BlogStatusBadge } from "./blog-status-badge";
import { CoverArt } from "./cover-art";

function When({ post, filter }: { post: ReviewPostSummary; filter: ReviewFilter }) {
  if (filter === "in_review" && post.submittedAt) {
    return (
      <span>
        Submitted <RelativeTime date={post.submittedAt} />
      </span>
    );
  }
  if (filter === "published" && post.publishedAt) {
    return (
      <span>
        Published <RelativeTime date={post.publishedAt} />
      </span>
    );
  }
  return post.reviewedAt ? (
    <span>
      Reviewed <RelativeTime date={post.reviewedAt} />
    </span>
  ) : (
    <span>
      Updated <RelativeTime date={post.updatedAt} />
    </span>
  );
}

/** Review queue rows: cover, status, writer (members-only console, so display name + @username), flags. */
export function ReviewPostList({ posts, filter }: { posts: ReviewPostSummary[]; filter: ReviewFilter }) {
  return (
    <ol className="grid gap-3">
      {posts.map((post) => {
        const hidden = post.moderationStatus === "hidden" || post.moderationStatus === "rejected";
        const href = `/admin/blog/${post.id}`;
        return (
          <li
            key={post.id}
            className={cn(
              "group relative flex gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-colors hover:bg-muted/40 sm:p-5",
              post.takedownRequestedAt && "ring-coral/40",
            )}
          >
            <CoverArt emoji={post.coverEmoji} tone={post.tone} size="tile" className="hidden sm:grid" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
                <BlogStatusBadge status={post.status} />
                {hidden && <StatusBadge status="hidden" label="Hidden by a moderator" />}
                {post.isOwn && <span className="rounded-full bg-sun-soft px-2 py-0.5 font-semibold text-sun-ink">Your post</span>}
                {post.takedownRequestedAt && post.status === "published" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2 py-0.5 font-semibold text-coral-ink">
                    <Flag aria-hidden className="size-3" />
                    Writer asked to take it down
                  </span>
                )}
                <When post={post} filter={filter} />
              </div>
              <h3 className="mt-2 font-display text-lg leading-snug font-semibold break-words">
                <Link
                  href={href}
                  className="outline-none after:absolute after:inset-0 after:rounded-xl group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {post.title}
                </Link>
              </h3>
              {post.excerpt && <p className="mt-1 line-clamp-2 text-sm break-words text-muted-foreground">{post.excerpt}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                <UserChip user={post.author} size="xs" showRole className="relative z-10" />
                <span>{post.readingMinutes} min read</span>
                {post.flags.length > 0 && (
                  <ul aria-label="Automatic flags" className="flex flex-wrap gap-1.5">
                    {post.flags.map((flag) => (
                      <li
                        key={flag}
                        className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2 py-0.5 font-semibold text-coral-ink ring-1 ring-coral/30 ring-inset"
                      >
                        <Flag aria-hidden className="size-3" />
                        {flagLabel(flag)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="relative z-10 hidden shrink-0 self-center sm:block">
              <Button asChild size="sm" variant={filter === "in_review" && post.canReview ? "default" : "outline"} tabIndex={-1} aria-hidden>
                <Link href={href}>{filter === "in_review" && post.canReview ? "Review" : "Open"}</Link>
              </Button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
