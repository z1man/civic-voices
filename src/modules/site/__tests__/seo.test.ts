import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { listPublishedPosts, type PublicPostSummary } from "@/modules/blog/queries";
import { ADMIN_NAV, APP_NAV } from "@/modules/registry";
import { absoluteUrl, PUBLIC_PAGES } from "../seo";

vi.mock("@/modules/blog/queries", () => ({ listPublishedPosts: vi.fn(async () => []) }));

const post: PublicPostSummary = {
  slug: "our-first-meeting",
  title: "Our first meeting",
  excerpt: "",
  coverEmoji: "memo",
  tone: "teal",
  tags: [],
  authorName: "Maya R.",
  publishedAt: new Date("2027-01-06T18:00:00Z"),
  readingMinutes: 3,
};

afterEach(() => vi.mocked(listPublishedPosts).mockReset());

describe("robots.txt", () => {
  it("keeps every members-only and admin route out of search engines, but not public pages", () => {
    const { rules } = robots();
    const disallow = [rules].flat().flatMap((rule) => [rule.disallow ?? []].flat());
    const blocked = (path: string) => disallow.some((prefix) => path.startsWith(prefix));

    for (const item of [...APP_NAV, ...ADMIN_NAV]) expect(blocked(item.href), item.href).toBe(true);
    expect(blocked("/u/maya_r")).toBe(true);
    for (const page of PUBLIC_PAGES) expect(blocked(page.path), page.path).toBe(false);
    expect(blocked("/blog/our-first-meeting")).toBe(false);
    expect(blocked("/calendar.ics")).toBe(false);
  });
});

describe("sitemap.xml", () => {
  it("lists the public pages and published blog posts", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([post]);
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toEqual([...PUBLIC_PAGES.map((p) => absoluteUrl(p.path)), absoluteUrl("/blog/our-first-meeting")]);
  });

  it("still lists the public pages when the blog can't be read", async () => {
    vi.mocked(listPublishedPosts).mockRejectedValue(new Error("database unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sitemap()).toHaveLength(PUBLIC_PAGES.length);
  });
});
