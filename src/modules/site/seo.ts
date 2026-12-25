/**
 * SEO helpers for the public site: canonical URLs, per-page metadata, crawlable pages, and the
 * members-only paths that robots.txt keeps out of search engines. Client-safe.
 */
import type { Metadata, MetadataRoute } from "next";
import { CLUB } from "@/config/club";
import { ADMIN_NAV, APP_NAV } from "@/modules/registry";

/** Canonical origin (same source as `metadataBase` in the root layout), without a trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** The brand card served by src/app/opengraph-image.tsx (and twitter-image.tsx). */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = `${CLUB.name} — ${CLUB.tagline} A student club at ${CLUB.school}, ${CLUB.grades.label}.`;
const OG_IMAGE = { url: "/opengraph-image", type: "image/png", alt: OG_ALT, ...OG_SIZE };

export function absoluteUrl(path = "/"): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

type SitemapEntry = MetadataRoute.Sitemap[number];

/** Public pages, in sitemap order. */
export const PUBLIC_PAGES: { path: string; priority: number; changeFrequency: SitemapEntry["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/courses", priority: 0.9, changeFrequency: "weekly" },
  { path: "/events", priority: 0.8, changeFrequency: "weekly" },
  { path: "/news", priority: 0.8, changeFrequency: "weekly" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/schedule", priority: 0.8, changeFrequency: "weekly" },
  { path: "/join", priority: 0.9, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
  { path: "/guide", priority: 0.7, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
  { path: "/guidelines", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "yearly" },
];

/**
 * Members-only and account paths (never useful in search results). Derived from the module registry
 * so new modules are covered automatically. Robots rules are prefix matches, so "/hub" also covers
 * "/hub/settings"; "/u/" keeps its slash so it can't swallow future public pages like "/updates".
 */
export function membersOnlyPaths(): string[] {
  const prefixes = new Set<string>();
  for (const item of [...APP_NAV, ...ADMIN_NAV]) {
    const first = item.href.split("/")[1];
    if (first) prefixes.add(`/${first}`);
  }
  for (const extra of ["/u/", "/search", "/change-password", "/api/"]) prefixes.add(extra);
  return [...prefixes].sort();
}

/**
 * Page metadata with a canonical URL and Open Graph fields. A page's `openGraph` replaces the parent's
 * (including the inherited brand-card image), so this repeats the site-wide values and the image.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: CLUB.name,
      locale: "en_US",
      url: path,
      title: `${title} · ${CLUB.name}`,
      description,
      images: [OG_IMAGE],
    },
  };
}

/** schema.org Organization for the home page. */
export function organizationJsonLd(): Record<string, unknown> {
  const [locality, region] = CLUB.city.split(",").map((part) => part.trim());
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: CLUB.name,
    slogan: CLUB.tagline,
    description: CLUB.description,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icon.svg"),
    address: { "@type": "PostalAddress", addressLocality: locality, addressRegion: region, addressCountry: "US" },
  };
}

/** schema.org FAQPage for the FAQ page. */
export function faqJsonLd(items: { question: string; answer: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
