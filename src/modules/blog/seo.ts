/** SEO helpers for the public blog (client-safe). Authors are deliberately left out of machine-readable data. */
import type { Metadata } from "next";
import { CLUB } from "@/config/club";
import { absoluteUrl } from "@/modules/site/seo";
import type { PublicPost } from "./queries";

export const FEED_PATH = "/blog/feed.xml";
export const FEED_TITLE = `${CLUB.name} blog`;

/** `<link rel="alternate" type="application/rss+xml">` for blog pages. */
export function feedAlternates(canonical: string): NonNullable<Metadata["alternates"]> {
  return { canonical, types: { "application/rss+xml": [{ url: FEED_PATH, title: FEED_TITLE }] } };
}

/** schema.org BlogPosting for one post (no author name: we keep minors' names out of structured data). */
export function blogPostingJsonLd(post: Pick<PublicPost, "slug" | "title" | "excerpt" | "publishedAt" | "tags">): Record<string, unknown> {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt.toISOString(),
    url,
    mainEntityOfPage: url,
    ...(post.tags.length ? { keywords: post.tags.join(", ") } : {}),
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: CLUB.name, url: absoluteUrl("/"), logo: absoluteUrl("/icon.svg") },
  };
}
