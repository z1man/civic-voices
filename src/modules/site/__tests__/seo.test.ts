import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { listPublicNewsEntries } from "@/modules/announcements/queries";
import { listPublishedPosts, type PublicPostSummary } from "@/modules/blog/queries";
import { listPublicEventPaths } from "@/modules/events/public";
import { guidePaths } from "@/modules/guide/service";
import { ADMIN_NAV, APP_NAV } from "@/modules/registry";
import { absoluteUrl, PUBLIC_PAGES } from "../seo";

vi.mock("@/modules/blog/queries", () => ({ listPublishedPosts: vi.fn(async () => []) }));
vi.mock("@/modules/learn/public", () => ({ listPublicCourses: vi.fn(async () => []) }));
vi.mock("@/modules/events/public", () => ({ listPublicEventPaths: vi.fn(async () => []) }));
vi.mock("@/modules/announcements/queries", () => ({ listPublicNewsEntries: vi.fn(async () => []) }));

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
    for (const path of ["/blog/our-first-meeting", "/courses/public-speaking-101", "/events/open-house", "/news/welcome", "/calendar.ics"]) {
      expect(blocked(path), path).toBe(false);
    }
    expect(blocked("/search?q=budget")).toBe(true);
  });
});

describe("sitemap.xml", () => {
  const updatedAt = new Date("2027-01-10T18:00:00Z");

  it("lists the public pages and everything published on them", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([post]);
    vi.mocked(listPublicEventPaths).mockResolvedValueOnce([{ path: "/events/open-house", updatedAt }]);
    const urls = (await sitemap()).map((entry) => entry.url);
    const always = [...PUBLIC_PAGES.map((page) => page.path), ...guidePaths()];
    expect(urls).toEqual([...always, "/events/open-house", "/blog/our-first-meeting"].map((path) => absoluteUrl(path)));
  });

  it("still lists everything else when one list can't be read", async () => {
    vi.mocked(listPublishedPosts).mockRejectedValue(new Error("database unavailable"));
    vi.mocked(listPublicNewsEntries).mockResolvedValueOnce([{ slug: "welcome", updatedAt }]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toHaveLength(PUBLIC_PAGES.length + guidePaths().length + 1);
    expect(urls).toContain(absoluteUrl("/news/welcome"));
  });
});
