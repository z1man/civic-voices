import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { ShareButton } from "@/components/shared/share-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CLUB } from "@/config/club";
import { formatClub } from "@/lib/time";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { AnnouncementBody } from "@/modules/announcements/components/announcement-body";
import { CategoryBadge, PinnedBadge } from "@/modules/announcements/components/badges";
import { NewsList } from "@/modules/announcements/components/news-list";
import { CATEGORY_META } from "@/modules/announcements/constants";
import { getPublicNews, listMoreNews } from "@/modules/announcements/queries";
import { newsAlternates, newsArticleJsonLd } from "@/modules/announcements/seo";
import { newsPath } from "@/modules/announcements/service";
import { CoverArt } from "@/modules/blog/components/cover-art";
import { JsonLd } from "@/modules/site/components/json-ld";
import { pageMetadata } from "@/modules/site/seo";

/** Expiry and schedule times are exact, so this page is never served from a cache. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const news = await getPublicNews(slug);
  if (!news) return { title: "Announcement not found", robots: { index: false, follow: true } };
  const path = newsPath(news.slug);
  const description = news.summary || `An announcement from ${CLUB.name}.`;
  const base = pageMetadata({ title: news.title, description, path });
  return {
    ...base,
    alternates: newsAlternates(path),
    openGraph: {
      type: "article",
      siteName: CLUB.name,
      locale: "en_US",
      url: path,
      title: `${news.title} · ${CLUB.name}`,
      description,
      publishedTime: news.publishedAt.toISOString(),
      modifiedTime: news.updatedAt.toISOString(),
      section: CATEGORY_META[news.category].label,
      images: base.openGraph?.images,
    },
  };
}

/** Streams in after the article, so it never delays the announcement itself. */
async function MoreNews({ slug }: { slug: string }) {
  const more = await listMoreNews(slug, 3);
  if (more.length === 0) return null;
  return (
    <section aria-labelledby="more-news-title" className="border-t border-border/70 bg-muted/30">
      <Container size="md" className="py-14 sm:py-16">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="more-news-title" className="font-display text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
            More news
          </h2>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/news">
              All news
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        </div>
        <NewsList items={more} label="More announcements" />
      </Container>
    </section>
  );
}

function MoreNewsSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="border-t border-border/70 bg-muted/30">
      <span className="sr-only">Loading more news…</span>
      <Container size="md" className="space-y-5 py-14 sm:py-16">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </Container>
    </div>
  );
}

/**
 * One public announcement, signed with the club's name. No loading boundary sits above this page, so a missing,
 * scheduled, expired or members-only post answers with a real 404 before anything streams.
 */
export default async function NewsArticlePage({ params }: PageProps<"/news/[slug]">) {
  const { slug } = await params;
  const news = await getPublicNews(slug);
  if (!news) notFound();
  const meta = CATEGORY_META[news.category];
  const updated = news.updatedAt > news.publishedAt ? news.updatedAt : null;

  return (
    <>
      <JsonLd data={newsArticleJsonLd(news)} />
      <article>
        <header className="relative isolate overflow-hidden border-b border-border/70">
          <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-70" />
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute -top-48 -right-40 -z-10 size-[34rem] rounded-full opacity-80 blur-3xl dark:opacity-45",
              toneClasses(meta.tone).softBg,
            )}
          />
          <Container size="md" className="pt-8 pb-10 sm:pt-12 sm:pb-14">
            <Link
              href="/news"
              className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ArrowLeft aria-hidden className="size-4" />
              All news
            </Link>
            <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-12">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryBadge category={news.category} />
                  {news.pinned && <PinnedBadge />}
                </div>
                <h1 className="mt-4 font-display text-4xl leading-[1.06] font-semibold tracking-[-0.03em] text-balance break-words sm:text-5xl">
                  {news.title}
                </h1>
                {news.ownSummary && (
                  <p className="mt-5 max-w-2xl text-lg text-pretty break-words text-muted-foreground sm:text-xl">{news.ownSummary}</p>
                )}
                <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{CLUB.name}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={news.publishedAt.toISOString()}>{formatClub(news.publishedAt, "MMMM d, yyyy")}</time>
                  {updated && (
                    <>
                      <span aria-hidden>·</span>
                      <span>
                        Updated <time dateTime={updated.toISOString()}>{formatClub(updated, "MMMM d, yyyy")}</time>
                      </span>
                    </>
                  )}
                </p>
              </div>
              <CoverArt
                emoji={meta.emoji}
                tone={meta.tone}
                size="hero"
                priority
                className="hidden shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-foreground/5 ring-inset md:grid md:size-48 dark:shadow-none"
              />
            </div>
          </Container>
        </header>

        <Container size="sm" className="py-10 sm:py-14">
          <AnnouncementBody body={news.body} linkUrl={news.linkUrl} linkLabel={news.linkLabel} size="lg" forVisitors />
          <footer className="mt-12 flex flex-col gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" />
              An official announcement from {CLUB.name}, the student club at {CLUB.school}.
            </p>
            <ShareButton title={news.title} path={newsPath(news.slug)} className="shrink-0 self-start sm:self-auto" />
          </footer>
        </Container>
      </article>

      <Suspense fallback={<MoreNewsSkeleton />}>
        <MoreNews slug={news.slug} />
      </Suspense>
    </>
  );
}
