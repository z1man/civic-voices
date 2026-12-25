import type { MetadataRoute } from "next";
import { listPublicNewsEntries } from "@/modules/announcements/queries";
import { listPublishedPosts } from "@/modules/blog/queries";
import { listPublicEventPaths } from "@/modules/events/public";
import { guidePaths } from "@/modules/guide/service";
import { listPublicCourses } from "@/modules/learn/public";
import { absoluteUrl, PUBLIC_PAGES } from "@/modules/site/seo";

// Built without a database (e.g. the Docker build), then refreshed hourly at runtime.
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];
type Rules = Pick<Entry, "changeFrequency" | "priority">;

/** Detail pages from the database. A list that can't be read is left out; the rest of the sitemap still works. */
const DETAILS: { name: string; rules: Rules; list: () => Promise<{ path: string; updatedAt: Date }[]> }[] = [
  {
    name: "courses",
    rules: { changeFrequency: "monthly", priority: 0.8 },
    list: async () => (await listPublicCourses()).map((course) => ({ path: `/courses/${course.slug}`, updatedAt: course.updatedAt })),
  },
  { name: "events", rules: { changeFrequency: "weekly", priority: 0.7 }, list: () => listPublicEventPaths() },
  {
    name: "news",
    rules: { changeFrequency: "monthly", priority: 0.6 },
    list: async () => (await listPublicNewsEntries()).map((entry) => ({ path: `/news/${entry.slug}`, updatedAt: entry.updatedAt })),
  },
  {
    name: "blog posts",
    rules: { changeFrequency: "monthly", priority: 0.6 },
    list: async () => (await listPublishedPosts()).map((post) => ({ path: `/blog/${encodeURIComponent(post.slug)}`, updatedAt: post.publishedAt })),
  },
];

/** sitemap.xml — the public pages and the user guide, plus every published course, public event, news item and blog post. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = PUBLIC_PAGES.map((page): Entry => ({ url: absoluteUrl(page.path), changeFrequency: page.changeFrequency, priority: page.priority }));
  const details = await Promise.all(
    DETAILS.map(async ({ name, rules, list }) => {
      try {
        return (await list()).map((item): Entry => ({ url: absoluteUrl(item.path), lastModified: item.updatedAt, ...rules }));
      } catch (error) {
        console.error(`[sitemap] Could not list ${name}; leaving them out.`, error);
        return [];
      }
    }),
  );
  const guide = guidePaths().map((path): Entry => ({ url: absoluteUrl(path), changeFrequency: "monthly", priority: 0.5 }));
  return [...pages, ...guide, ...details.flat()];
}
