/** SEO helpers for public news (client-safe). Everything is signed with the club's name, never a person's. */
import type { Metadata } from "next";
import { CLUB } from "@/config/club";
import { absoluteUrl } from "@/modules/site/seo";
import { CATEGORY_META } from "./constants";
import type { PublicNews } from "./queries";
import { newsPath } from "./service";

export const NEWS_FEED_PATH = "/news/feed.xml";
export const NEWS_FEED_TITLE = `${CLUB.name} news`;

/** `<link rel="alternate" type="application/rss+xml">` for the news pages. */
export function newsAlternates(canonical: string): NonNullable<Metadata["alternates"]> {
  return { canonical, types: { "application/rss+xml": [{ url: NEWS_FEED_PATH, title: NEWS_FEED_TITLE }] } };
}

/** schema.org NewsArticle for one public announcement. */
export function newsArticleJsonLd(
  news: Pick<PublicNews, "slug" | "title" | "summary" | "category" | "publishedAt" | "updatedAt">,
): Record<string, unknown> {
  const url = absoluteUrl(newsPath(news.slug));
  const club = { "@type": "Organization", name: CLUB.name, url: absoluteUrl("/") };
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: news.title,
    description: news.summary,
    articleSection: CATEGORY_META[news.category].label,
    datePublished: news.publishedAt.toISOString(),
    dateModified: news.updatedAt.toISOString(),
    url,
    mainEntityOfPage: url,
    image: absoluteUrl("/opengraph-image"),
    isAccessibleForFree: true,
    author: club,
    publisher: { ...club, logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg") } },
  };
}
