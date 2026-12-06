import { CLUB } from "@/config/club";
import { listPublishedPosts } from "@/modules/blog/queries";
import { FEED_PATH, FEED_TITLE } from "@/modules/blog/seo";
import { buildRssFeed } from "@/modules/blog/service";
import { absoluteUrl } from "@/modules/site/seo";

/**
 * RSS 2.0 feed of the 20 newest published posts (display names only). Not cached by Next.js, so an
 * unpublished or hidden post drops out on the next fetch; readers may cache it for five minutes.
 */
export async function GET(): Promise<Response> {
  let posts;
  try {
    posts = await listPublishedPosts({ limit: 20 });
  } catch (error) {
    console.error("[blog] Could not build the RSS feed", error);
    return new Response("The feed is temporarily unavailable.", { status: 503, headers: { "Retry-After": "300" } });
  }

  const xml = buildRssFeed(
    {
      title: FEED_TITLE,
      link: absoluteUrl("/blog"),
      feedUrl: absoluteUrl(FEED_PATH),
      description: `News, meeting recaps, and writing by ${CLUB.name} members at ${CLUB.school}.`,
    },
    posts.map((post) => ({
      title: post.title,
      url: absoluteUrl(`/blog/${post.slug}`),
      publishedAt: post.publishedAt,
      authorName: post.authorName,
      excerpt: post.excerpt,
      categories: post.tags,
    })),
  );

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
