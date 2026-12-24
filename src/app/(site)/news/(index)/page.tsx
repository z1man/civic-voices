import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bookmark, CalendarDays, Rss } from "lucide-react";
import { Container } from "@/components/shared/container";
import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { parsePage, plural } from "@/lib/text";
import { LeadNews, NewsList } from "@/modules/announcements/components/news-list";
import { getPublicNewsPage } from "@/modules/announcements/queries";
import { NEWS_FEED_PATH, newsAlternates } from "@/modules/announcements/seo";
import { PostCard } from "@/modules/blog/components/post-card";
import { listPublishedPosts } from "@/modules/blog/queries";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { absoluteUrl, pageMetadata } from "@/modules/site/seo";

const DESCRIPTION = `Official announcements from ${CLUB.name}, the student club at ${CLUB.school}, and the latest stories written by its members.`;

export const metadata: Metadata = {
  ...pageMetadata({ title: "News", description: DESCRIPTION, path: "/news" }),
  alternates: newsAlternates("/news"),
};

/** Expiry and schedule times are exact, so this page is never served from a cache. */
export const dynamic = "force-dynamic";

function NewsHeading({ id, title, description, children }: { id: string; title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 space-y-1.5">
        <h2 id={id} className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h2>
        {description && <p className="max-w-2xl text-[0.9375rem] text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function FollowCard({ icon: Icon, title, children }: { icon: typeof Rss; title: string; children: React.ReactNode }) {
  return (
    <li className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-coral-soft text-coral-ink">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
      <div className="mt-1.5 space-y-4 text-[0.9375rem] text-muted-foreground">{children}</div>
    </li>
  );
}

export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const { page: requested } = await searchParams;
  const [news, stories] = await Promise.all([getPublicNewsPage({ page: parsePage(requested) }), listPublishedPosts({ limit: 3 })]);
  const firstPage = news.page === 1;
  const lead = firstPage ? news.items[0] : undefined;
  const rest = lead ? news.items.slice(1) : news.items;

  return (
    <>
      <SitePageHeader
        eyebrow="News"
        title={
          <>
            News from the <Highlight>club</Highlight>
          </>
        }
        description={`Official announcements from ${CLUB.name} for families, members, and the community.`}
        emoji="megaphone"
        tone="coral"
        actions={
          <Button asChild variant="outline" className="rounded-full">
            <a href={NEWS_FEED_PATH}>
              <Rss aria-hidden data-icon="inline-start" />
              RSS feed
            </a>
          </Button>
        }
      />

      <Container className="py-12 sm:py-16">
        <section aria-labelledby="announcements-title">
          <NewsHeading id="announcements-title" title="Announcements">
            {news.total > 0 && (
              <p className="text-sm text-muted-foreground">
                {plural(news.total, "announcement")}
                {news.totalPages > 1 && ` · Page ${news.page} of ${news.totalPages}`}
              </p>
            )}
          </NewsHeading>
          {news.total === 0 ? (
            <EmptyState
              emoji="megaphone"
              tone="coral"
              level={3}
              title="No announcements right now"
              description="Official news for families and the community appears here as soon as the club posts it."
              action={
                <Button asChild variant="outline" className="rounded-full">
                  <Link href="/schedule">See the meeting schedule</Link>
                </Button>
              }
              secondaryAction={
                <Button asChild variant="ghost" className="rounded-full">
                  <Link href="/about">About the club</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6">
              {lead && <LeadNews item={lead} />}
              {rest.length > 0 && <NewsList items={rest} label={lead ? "Earlier announcements" : "Announcements"} />}
              <PaginationLinks page={news.page} totalPages={news.totalPages} basePath="/news" label="News pages" />
            </div>
          )}
        </section>

        {firstPage && stories.length > 0 && (
          <section aria-labelledby="stories-title" className="mt-16 sm:mt-20">
            <NewsHeading
              id="stories-title"
              title="Stories from members"
              description="Meeting recaps, ideas, and writing by club members. Every post is reviewed before it's published."
            >
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/blog">
                  All stories
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </NewsHeading>
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {stories.map((post) => (
                <li key={post.slug}>
                  <PostCard post={post} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>

      <section aria-labelledby="follow-title" className="border-t border-border/70 bg-muted/30">
        <Container className="py-12 sm:py-16">
          <NewsHeading id="follow-title" title="Keep up with the club" />
          <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
            <FollowCard icon={Bookmark} title="Bookmark this page">
              <p>Every public announcement is posted here first, and comes down when it no longer applies.</p>
            </FollowCard>
            <FollowCard icon={Rss} title="Follow the feed">
              <p>Paste this address into any news reader, and new announcements arrive by themselves.</p>
              <CopyButton value={absoluteUrl(NEWS_FEED_PATH)} label="Copy feed address" toastMessage="Feed address copied." />
            </FollowCard>
            <FollowCard icon={CalendarDays} title="Get the meeting dates">
              <p>
                {CLUB.schedule.weekdayLabel}, {CLUB.schedule.timeLabel}. The schedule has every date and a calendar you can subscribe to.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/schedule">
                  Open the schedule
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </FollowCard>
          </ul>
        </Container>
      </section>
    </>
  );
}
