import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import type { StudioPostSummary } from "../queries";
import { BlogStatusBadge } from "./blog-status-badge";
import { CoverArt } from "./cover-art";

/** The writer's posts in Blog Studio: one clickable row per post with its status and timing. */
export function StudioPostList({ posts, label }: { posts: StudioPostSummary[]; label: string }) {
  return (
    <DataList aria-label={label}>
      {posts.map((post) => {
        const hidden = post.moderationStatus === "hidden" || post.moderationStatus === "rejected";
        return (
          <DataListItem
            key={post.id}
            href={`/studio/blog/${post.id}`}
            title={post.title}
            description={post.excerpt || undefined}
            leading={<CoverArt emoji={post.coverEmoji} tone={post.tone} size="thumb" />}
            meta={
              <>
                <BlogStatusBadge status={post.status} />
                {hidden && <StatusBadge status="hidden" label="Hidden by a moderator" />}
                {post.takedownRequestedAt && post.status === "published" && (
                  <span className="rounded-full bg-coral-soft px-2 py-0.5 font-semibold text-coral-ink">Takedown requested</span>
                )}
                {post.status === "published" && post.publishedAt ? (
                  <span>Published {formatClub(post.publishedAt, "MMM d, yyyy")}</span>
                ) : post.status === "in_review" && post.submittedAt ? (
                  <span>
                    Submitted <RelativeTime date={post.submittedAt} />
                  </span>
                ) : (
                  <span>
                    Edited <RelativeTime date={post.updatedAt} />
                  </span>
                )}
                <span aria-hidden>·</span>
                <span>{post.readingMinutes} min read</span>
                {post.source === "writing_lab" && (
                  <>
                    <span aria-hidden>·</span>
                    <span>From the Writing Lab</span>
                  </>
                )}
              </>
            }
            trailing={
              post.publicHref ? (
                <Button asChild size="sm" variant="ghost" className="text-muted-foreground">
                  <Link href={post.publicHref}>
                    View live
                    <ArrowUpRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              ) : undefined
            }
          />
        );
      })}
    </DataList>
  );
}
