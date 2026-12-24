import { CLUB } from "@/config/club";
import { buildRssFeed } from "@/modules/blog/service";
import { CATEGORY_META } from "@/modules/announcements/constants";
import { listPublicNews } from "@/modules/announcements/queries";
import { NEWS_FEED_PATH, NEWS_FEED_TITLE } from "@/modules/announcements/seo";
import { newsPath } from "@/modules/announcements/service";
import { absoluteUrl } from "@/modules/site/seo";

export const dynamic = "force-dynamic";

/**
 * RSS 2.0 feed of the 20 newest public announcements, signed with the club's name. Nothing may serve a stored
 * copy without asking again, so a post that ended or was taken down is gone from the next fetch.
 */
export async function GET(): Promise<Response> {
  let news;
  try {
    news = await listPublicNews({ limit: 20, order: "newest" });
  } catch (error) {
    console.error("[announcements] Could not build the news feed", error);
    return new Response("The feed is temporarily unavailable.", { status: 503, headers: { "Retry-After": "300" } });
  }

  const xml = buildRssFeed(
    {
      title: NEWS_FEED_TITLE,
      link: absoluteUrl("/news"),
      feedUrl: absoluteUrl(NEWS_FEED_PATH),
      description: `Official announcements from ${CLUB.name}, a student club at ${CLUB.school}.`,
    },
    news.map((item) => ({
      title: item.title,
      url: absoluteUrl(newsPath(item.slug)),
      publishedAt: item.publishedAt,
      authorName: CLUB.name,
      excerpt: item.summary,
      categories: [CATEGORY_META[item.category].label],
    })),
  );

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
