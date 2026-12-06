import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { PublicPostCard } from "../queries";
import { CoverArt } from "./cover-art";
import { Byline, postHref, TopicChips } from "./post-card";

/** The newest post, large: cover panel + headline + teaser. One link covers the whole card. */
export function FeaturedPost({ post }: { post: PublicPostCard }) {
  const t = toneClasses(post.tone);
  return (
    <article className="group relative grid overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/8 transition-shadow duration-300 hover:shadow-lg has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <CoverArt emoji={post.coverEmoji} tone={post.tone} size="feature" priority>
        <span className="absolute top-4 left-4 rounded-full bg-card/85 px-3 py-1 text-xs font-semibold tracking-wide text-foreground shadow-xs backdrop-blur-sm">
          Latest story
        </span>
      </CoverArt>
      <div className="flex flex-col p-6 sm:p-8 lg:p-10">
        <TopicChips labels={post.tags} tone={post.tone} max={3} className="mb-4" />
        <h2 className="font-display text-3xl leading-[1.1] font-semibold tracking-tight text-balance break-words sm:text-4xl">
          <Link
            href={postHref(post.slug)}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl"
          >
            {post.title}
          </Link>
        </h2>
        {post.excerpt && <p className="mt-4 line-clamp-4 text-base text-pretty break-words text-muted-foreground sm:text-lg">{post.excerpt}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-8">
          <Byline authorName={post.authorName} publishedAt={post.publishedAt} readingMinutes={post.readingMinutes} className="text-sm" />
          <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", t.text)}>
            Read the story
            <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
