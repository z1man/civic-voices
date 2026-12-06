import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, PenLine, Rss } from "lucide-react";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { FeaturedPost } from "@/modules/blog/components/featured-post";
import { PostCard } from "@/modules/blog/components/post-card";
import { TopicFilter } from "@/modules/blog/components/topic-filter";
import { WriteForUs } from "@/modules/blog/components/write-for-us";
import { listPublicPostsPage, listPublicTopics } from "@/modules/blog/queries";
import { FEED_PATH, feedAlternates } from "@/modules/blog/seo";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

const DESCRIPTION =
  "Meeting recaps, workshop highlights, and writing by Civic Voices members — every post is read by student leaders and our advisor before it's published.";

export const metadata: Metadata = {
  ...pageMetadata({ title: "Blog", description: DESCRIPTION, path: "/blog" }),
  alternates: feedAlternates("/blog"),
};

const plural = (count: number) => `${count} ${count === 1 ? "post" : "posts"}`;

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  const params = await searchParams;
  const tagParam = typeof params.tag === "string" && params.tag ? params.tag : null;
  const pageParam = Number.parseInt(typeof params.page === "string" ? params.page : "1", 10);
  const [listing, { total, topics }, viewer] = await Promise.all([
    listPublicPostsPage({ page: Number.isFinite(pageParam) ? pageParam : 1, tag: tagParam }),
    listPublicTopics(),
    getCurrentUser(),
  ]);
  const canWrite = can(viewer, "blog.write");
  const featured = listing.page === 1 ? listing.posts[0] : undefined;
  const grid = featured ? listing.posts.slice(1) : listing.posts;
  const unknownTopic = !!tagParam && !listing.tag;

  return (
    <>
      <SitePageHeader
        eyebrow="Blog"
        title={
          <>
            Stories from the <Highlight>club</Highlight>
          </>
        }
        description="Meeting recaps, workshop highlights, and writing by Civic Voices members."
        emoji="newspaper"
        tone="berry"
        actions={
          <>
            {canWrite && (
              <Button asChild className="rounded-full">
                <Link href="/studio/blog/new">
                  <PenLine aria-hidden data-icon="inline-start" />
                  Write a post
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="rounded-full">
              <a href={FEED_PATH}>
                <Rss aria-hidden data-icon="inline-start" />
                RSS feed
              </a>
            </Button>
          </>
        }
      />

      <Container className="py-12 sm:py-16">
        {total === 0 ? (
          <EmptyState
            emoji="writing-hand"
            tone="berry"
            size="lg"
            title="Our first posts are on the way"
            description="Members will start publishing after the first meetings of the term. Check back soon!"
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/schedule">See the meeting schedule</Link>
              </Button>
            }
            secondaryAction={
              canWrite ? (
                <Button asChild className="rounded-full">
                  <Link href="/studio/blog/new">Write the first post</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-8 sm:gap-10">
            <div className="grid gap-3">
              {topics.length > 0 && <TopicFilter topics={topics} active={listing.tag?.id ?? null} total={total} />}
              <p aria-live="polite" className="text-sm text-muted-foreground">
                {unknownTopic
                  ? "That topic doesn't exist."
                  : listing.tag
                    ? `${plural(listing.total)} about ${listing.tag.label}`
                    : plural(listing.total)}
                {listing.totalPages > 1 && ` · Page ${listing.page} of ${listing.totalPages}`}
              </p>
            </div>

            {listing.posts.length === 0 ? (
              <EmptyState
                emoji="compass"
                tone="berry"
                title={unknownTopic ? "We couldn't find that topic" : `No posts about ${listing.tag?.label ?? "this"} yet`}
                description="Try another topic, or read everything from the club."
                action={
                  <Button asChild variant="outline" className="rounded-full">
                    <Link href="/blog">
                      <ArrowLeft aria-hidden data-icon="inline-start" />
                      See all posts
                    </Link>
                  </Button>
                }
              />
            ) : (
              <>
                {featured && <FeaturedPost post={featured} />}
                {grid.length > 0 && (
                  <section aria-labelledby="more-stories-title">
                    <h2 id="more-stories-title" className="mb-5 font-display text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
                      {featured ? "More stories" : listing.tag ? `More about ${listing.tag.label}` : "More stories"}
                    </h2>
                    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {grid.map((post) => (
                        <li key={post.slug}>
                          <PostCard post={post} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <PaginationLinks
                  page={listing.page}
                  totalPages={listing.totalPages}
                  basePath="/blog"
                  query={{ tag: listing.tag?.id }}
                  label="Blog pages"
                />
              </>
            )}
          </div>
        )}
      </Container>

      <WriteForUs canWrite={canWrite} signedIn={!!viewer} />
    </>
  );
}
