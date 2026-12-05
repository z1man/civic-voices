import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { PublicPostSummary } from "@/modules/blog/queries";
import { Reveal } from "../reveal";
import { SiteHeading } from "../site-heading";

function PostCard({ post }: { post: PublicPostSummary }) {
  const t = tone(post.tone);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <div aria-hidden className={cn("relative grid h-40 place-items-center overflow-hidden", t.softBg)}>
        <div className="pattern-dots pattern-fade absolute inset-0 opacity-70" />
        <Emoji
          name={post.coverEmoji}
          size={80}
          decorative
          className="relative rotate-6 drop-shadow-[0_14px_16px_rgb(16_40_63/0.18)] transition-transform duration-500 group-hover:rotate-0 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {post.tags.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-1.5" aria-label="Tags">
            {post.tags.slice(0, 2).map((tag) => (
              <li key={tag} className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold", t.soft)}>
                {tag}
              </li>
            ))}
          </ul>
        )}
        <h3 className="font-display text-xl leading-snug font-semibold tracking-tight">
          <Link
            href={`/blog/${encodeURIComponent(post.slug)}`}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {post.title}
          </Link>
        </h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-[0.9375rem] text-muted-foreground">{post.excerpt}</p>}
        <p className="mt-auto flex flex-wrap items-center gap-x-1.5 pt-5 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{post.authorName}</span>
          <span aria-hidden>·</span>
          <time dateTime={post.publishedAt.toISOString()}>{formatClub(post.publishedAt, "MMM d, yyyy")}</time>
          <span aria-hidden>·</span>
          <span>{post.readingMinutes} min read</span>
          <ArrowUpRight aria-hidden className={cn("ml-auto size-4 opacity-0 transition-opacity group-hover:opacity-100", t.text)} />
        </p>
      </div>
    </article>
  );
}

/** "Latest from the blog" — renders nothing until there are published posts. */
export function LatestPosts({ posts }: { posts: PublicPostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="latest-posts-title">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="latest-posts-title"
          eyebrow="From the blog"
          tone="berry"
          title="Latest from the blog"
          description="News, ideas, and writing from Civic Voices members."
          actions={
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/blog">
                All posts
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        />
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {posts.map((post, i) => (
            <li key={post.slug}>
              <Reveal delay={i * 80} className="h-full">
                <PostCard post={post} />
              </Reveal>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
