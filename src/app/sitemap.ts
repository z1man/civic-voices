import type { MetadataRoute } from "next";
import { listPublishedPosts } from "@/modules/blog/queries";
import { absoluteUrl, PUBLIC_PAGES } from "@/modules/site/seo";

// Built without a database (e.g. the Docker build), then refreshed hourly at runtime.
export const revalidate = 3600;

/** sitemap.xml — the public pages plus every published blog post. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = PUBLIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  let posts: MetadataRoute.Sitemap = [];
  try {
    posts = (await listPublishedPosts()).map((post) => ({
      url: absoluteUrl(`/blog/${encodeURIComponent(post.slug)}`),
      lastModified: post.publishedAt,
      changeFrequency: "monthly",
      priority: 0.6,
    }));
  } catch (error) {
    console.error("[sitemap] Could not list blog posts; serving public pages only.", error);
  }

  return [...pages, ...posts];
}
