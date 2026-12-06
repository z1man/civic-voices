import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatClub } from "@/lib/time";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { PublicPostSummary } from "../queries";
import { CoverArt } from "./cover-art";

export function postHref(slug: string): string {
  return `/blog/${encodeURIComponent(slug)}`;
}

/** "Maya R. · Jan 6, 2027 · 3 min read" — display name only (never a username or a profile link). */
export function Byline({
  authorName,
  publishedAt,
  readingMinutes,
  dateLabel,
  className,
}: {
  authorName: string;
  publishedAt?: Date | null;
  readingMinutes: number;
  /** Shown instead of the date (e.g. "Draft"). */
  dateLabel?: string;
  className?: string;
}) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground", className)}>
      <span className="font-semibold text-foreground">{authorName}</span>
      <span aria-hidden>·</span>
      {publishedAt ? <time dateTime={publishedAt.toISOString()}>{formatClub(publishedAt, "MMM d, yyyy")}</time> : <span>{dateLabel ?? "Not published yet"}</span>}
      <span aria-hidden>·</span>
      <span>{readingMinutes} min read</span>
    </p>
  );
}

export function TopicChips({ labels, tone, max = 2, className }: { labels: string[]; tone: string; max?: number; className?: string }) {
  if (labels.length === 0) return null;
  const t = toneClasses(tone);
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Topics">
      {labels.slice(0, max).map((label) => (
        <li key={label} className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold", t.soft)}>
          {label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Public post card (blog grid, "More from the club", editor preview). The whole card is one link.
 * Pass `href={null}` for a non-interactive preview.
 */
export function PostCard({
  post,
  headingLevel = 3,
  href,
  className,
}: {
  post: Pick<PublicPostSummary, "slug" | "title" | "excerpt" | "coverEmoji" | "tone" | "tags" | "authorName" | "readingMinutes"> & {
    publishedAt: Date | null;
  };
  headingLevel?: 2 | 3;
  href?: string | null;
  className?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const link = href === undefined ? postHref(post.slug) : href;
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8",
        link &&
          "transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50",
        className,
      )}
    >
      <CoverArt emoji={post.coverEmoji} tone={post.tone} size="card" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <TopicChips labels={post.tags} tone={post.tone} className="mb-3" />
        <Heading className="font-display text-xl leading-snug font-semibold tracking-tight text-balance break-words">
          {link ? (
            <Link
              href={link}
              className="outline-none after:absolute after:inset-0 after:rounded-2xl"
            >
              {post.title}
            </Link>
          ) : (
            post.title || "Untitled post"
          )}
        </Heading>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-[0.9375rem] break-words text-muted-foreground">{post.excerpt}</p>}
        <div className="mt-auto flex items-end gap-3 pt-5">
          <Byline authorName={post.authorName} publishedAt={post.publishedAt} readingMinutes={post.readingMinutes} />
          {link && (
            <ArrowUpRight
              aria-hidden
              className={cn(
                "ml-auto size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-has-[a:focus-visible]:opacity-100",
                toneClasses(post.tone).text,
              )}
            />
          )}
        </div>
      </div>
    </article>
  );
}
