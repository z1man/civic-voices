import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Markdown } from "@/components/shared/markdown";
import { ReportButton } from "@/components/shared/report-button";
import { ShareButton } from "@/components/shared/share-button";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CoverArt } from "@/modules/blog/components/cover-art";
import { PostCard, postHref } from "@/modules/blog/components/post-card";
import { MorePostsSkeleton } from "@/modules/blog/components/skeletons";
import { getPublishedPost, listMorePosts, wrotePost } from "@/modules/blog/queries";
import { blogPostingJsonLd, feedAlternates } from "@/modules/blog/seo";
import { JsonLd } from "@/modules/site/components/json-ld";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { pageMetadata } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) return { title: "Post not found", robots: { index: false, follow: true } };
  const path = postHref(post.slug);
  const description = post.excerpt || `A post from the ${CLUB.name} blog.`;
  const base = pageMetadata({ title: post.title, description, path });
  return {
    ...base,
    alternates: feedAlternates(path),
    openGraph: {
      type: "article",
      siteName: CLUB.name,
      locale: "en_US",
      url: path,
      title: `${post.title} · ${CLUB.name}`,
      description,
      publishedTime: post.publishedAt.toISOString(),
      tags: post.tags,
      images: base.openGraph?.images,
    },
  };
}

/** "More from the club" — streamed after the article so it never delays the post itself. */
async function MorePosts({ slug }: { slug: string }) {
  const more = await listMorePosts(slug, 3);
  if (more.length === 0) return null;
  return (
    <section aria-labelledby="more-posts-title" className="border-t border-border/70 bg-muted/30">
      <Container className="py-14 sm:py-20">
        <SiteHeading
          id="more-posts-title"
          eyebrow="Keep reading"
          tone="berry"
          title="More from the club"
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
          {more.map((item) => (
            <li key={item.slug}>
              <PostCard post={item} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/**
 * One public post. No loading boundary sits above this page, so a missing, unpublished or hidden post
 * answers with a real 404 before anything streams.
 */
export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const [post, viewer] = await Promise.all([getPublishedPost(slug), getCurrentUser()]);
  if (!post) notFound();
  const canReport = viewer !== null && !(await wrotePost(viewer, post.id));
  const t = toneClasses(post.tone);

  return (
    <>
      <JsonLd data={blogPostingJsonLd(post)} />
      <article>
        <header className="relative isolate overflow-hidden border-b border-border/70">
          <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-70" />
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute -top-48 -right-40 -z-10 size-[34rem] rounded-full opacity-80 blur-3xl dark:opacity-45",
              t.softBg,
            )}
          />
          <Container className="pt-8 pb-12 sm:pt-12 sm:pb-16">
            <Link
              href="/blog"
              className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ArrowLeft aria-hidden className="size-4" />
              All posts
            </Link>
            <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-14">
              <div className="min-w-0">
                {post.tagIds.length > 0 && (
                  <ul aria-label="Topics" className="flex flex-wrap gap-2">
                    {post.tagIds.map((id, index) => (
                      <li key={id}>
                        <Link
                          href={`/blog?tag=${id}`}
                          className={cn(
                            "inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
                            t.soft,
                          )}
                        >
                          {post.tags[index]}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance break-words sm:text-5xl lg:text-6xl">
                  {post.title}
                </h1>
                {post.excerpt && (
                  <p className="mt-5 max-w-2xl text-lg text-pretty break-words text-muted-foreground sm:text-xl">{post.excerpt}</p>
                )}
                <p className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>
                    By <span className="font-semibold text-foreground">{post.authorName}</span>
                  </span>
                  <span aria-hidden>·</span>
                  <time dateTime={post.publishedAt.toISOString()}>{formatClub(post.publishedAt, "MMMM d, yyyy")}</time>
                  <span aria-hidden>·</span>
                  <span>{post.readingMinutes} min read</span>
                </p>
              </div>
              <CoverArt
                emoji={post.coverEmoji}
                tone={post.tone}
                size="hero"
                priority
                className="order-first shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-foreground/5 ring-inset md:order-none dark:shadow-none"
              />
            </div>
          </Container>
        </header>

        <Container size="sm" className="py-12 sm:py-16">
          <Markdown source={post.body} size="lg" />
          <footer className="mt-14 border-t border-border/70 pt-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" />
                Written by a club member and reviewed by student leaders and {CLUB.advisor.name} before publishing.
              </p>
              <div className="flex shrink-0 items-center gap-1">
                <ShareButton title={post.title} />
                {canReport && <ReportButton targetType="blog_post" targetId={post.id} noun="post" />}
              </div>
            </div>
          </footer>
        </Container>
      </article>

      <Suspense fallback={<MorePostsSkeleton />}>
        <MorePosts slug={post.slug} />
      </Suspense>
    </>
  );
}
