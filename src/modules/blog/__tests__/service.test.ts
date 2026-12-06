import { describe, expect, it } from "vitest";
import { checkText } from "@/lib/moderation/filter";
import { BLOG_LIMITS, BLOG_TAGS, FIRST_PAGE_SIZE, PAGE_SIZE } from "../constants";
import { DEMO_TEXT } from "../seed";
import {
  buildRssFeed,
  countWords,
  effectiveExcerpt,
  escapeXml,
  excerptFrom,
  findTag,
  hasEnoughToSubmit,
  isValidSlug,
  moderationItemStatus,
  normalizeTags,
  plainText,
  publicPageSlice,
  readingMinutes,
  slugify,
  uniqueSlug,
} from "../service";

describe("slugs", () => {
  it("turns titles into short, URL-safe slugs", () => {
    expect(slugify("Our First Meeting!")).toBe("our-first-meeting");
    expect(slugify("  Café & Civics: what’s next?  ")).toBe("cafe-and-civics-whats-next");
    expect(slugify("¿¿??")).toBe("");
    const long = slugify("A very long title that keeps going and going well past the limit we allow in a link", 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("-")).toBe(false);
    expect(isValidSlug(long)).toBe(true);
  });

  it("validates slugs from the URL", () => {
    expect(isValidSlug("our-first-meeting-2")).toBe(true);
    for (const bad of ["", "Our-First", "a--b", "-a", "a/b", "feed.xml", "x".repeat(101)]) expect(isValidSlug(bad)).toBe(false);
  });

  it("adds a number when a slug is taken", () => {
    expect(uniqueSlug("recap", new Set())).toBe("recap");
    expect(uniqueSlug("recap", new Set(["recap", "recap-2"]))).toBe("recap-3");
    expect(uniqueSlug("", new Set())).toBe("post");
  });
});

describe("text helpers", () => {
  const markdown = [
    "# Big **news**",
    "",
    "We met at the [library](https://example.com) and _talked_ about `civics`.",
    "",
    "- one idea",
    "1. two ideas",
    "> a quote",
    "",
    "| a | b |",
    "| --- | --- |",
    "| c | d |",
  ].join("\n");

  it("strips Markdown syntax", () => {
    const text = plainText(markdown);
    expect(text).toContain("Big news We met at the library and talked about civics.");
    expect(text).not.toMatch(/[#*_`>[\]()|]/);
    expect(text).not.toContain("---");
  });

  it("counts words and reading time (at least a minute)", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("Hello, **brave** new world — 2027!")).toBe(5);
    expect(readingMinutes("tiny")).toBe(1);
    expect(readingMinutes(Array.from({ length: 600 }, () => "word").join(" "))).toBe(3);
  });

  it("builds excerpts at a word boundary", () => {
    const body = "Civic voices matter. ".repeat(20);
    const excerpt = excerptFrom(body, 60);
    expect(excerpt.length).toBeLessThanOrEqual(61);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerptFrom("Short and sweet.")).toBe("Short and sweet.");
    expect(effectiveExcerpt("  My summary ", body)).toBe("My summary");
    expect(effectiveExcerpt("", "Opening line.")).toBe("Opening line.");
  });

  it("requires a real paragraph before submitting", () => {
    expect(hasEnoughToSubmit(`**${"a".repeat(BLOG_LIMITS.submitMinChars - 1)}**`)).toBe(false);
    expect(hasEnoughToSubmit("a".repeat(BLOG_LIMITS.submitMinChars))).toBe(true);
  });
});

describe("topics", () => {
  it("finds topics by id or label and keeps at most three known ones", () => {
    expect(findTag("writing")?.label).toBe("Writing");
    expect(findTag("meeting RECAP")?.id).toBe("meeting-recap");
    expect(findTag("unknown")).toBeUndefined();
    expect(normalizeTags(["writing", "Writing", "nope", "civics", "community", "tips"])).toEqual(["writing", "civics", "community"]);
    expect(new Set(BLOG_TAGS.map((tag) => tag.id)).size).toBe(BLOG_TAGS.length);
  });
});

describe("public pagination", () => {
  it("puts a featured post plus a 3-column grid on page one", () => {
    expect(publicPageSlice(1, 0)).toEqual({ page: 1, offset: 0, limit: FIRST_PAGE_SIZE, totalPages: 1 });
    expect(publicPageSlice(1, FIRST_PAGE_SIZE).totalPages).toBe(1);
    expect(publicPageSlice(2, FIRST_PAGE_SIZE + 1)).toEqual({ page: 2, offset: FIRST_PAGE_SIZE, limit: PAGE_SIZE, totalPages: 2 });
    expect(publicPageSlice(3, FIRST_PAGE_SIZE + PAGE_SIZE + 1)).toEqual({
      page: 3,
      offset: FIRST_PAGE_SIZE + PAGE_SIZE,
      limit: PAGE_SIZE,
      totalPages: 3,
    });
    expect(publicPageSlice(99, 12).page).toBe(2);
    expect(publicPageSlice(Number.NaN, 12).page).toBe(1);
  });
});

describe("moderation status mapping", () => {
  it("lets moderator decisions win over the editorial state", () => {
    expect(moderationItemStatus({ status: "published", moderationStatus: "published" })).toBe("published");
    expect(moderationItemStatus({ status: "published", moderationStatus: "hidden" })).toBe("hidden");
    expect(moderationItemStatus({ status: "in_review", moderationStatus: "published" })).toBe("pending");
    expect(moderationItemStatus({ status: "declined", moderationStatus: "published" })).toBe("rejected");
    expect(moderationItemStatus({ status: "draft", moderationStatus: "rejected" })).toBe("rejected");
  });
});

describe("RSS feed", () => {
  it("escapes text and shows display names only", () => {
    const xml = buildRssFeed(
      { title: "Civic Voices blog", link: "https://example.org/blog", feedUrl: "https://example.org/blog/feed.xml", description: "News & notes" },
      [
        {
          title: 'Tips <for> "speakers" & writers',
          url: "https://example.org/blog/tips",
          publishedAt: new Date("2027-01-06T18:00:00Z"),
          authorName: "Maya R.",
          excerpt: "Pause \u0007before you start.",
          categories: ["Tips & how-tos"],
        },
      ],
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<title>Tips &lt;for&gt; &quot;speakers&quot; &amp; writers</title>");
    expect(xml).toContain("<dc:creator>Maya R.</dc:creator>");
    expect(xml).toContain("<category>Tips &amp; how-tos</category>");
    expect(xml).toContain("<pubDate>Wed, 06 Jan 2027 18:00:00 GMT</pubDate>");
    expect(xml).toContain("<lastBuildDate>Wed, 06 Jan 2027 18:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("<description>Pause before you start.</description>");
    expect(escapeXml("it's")).toBe("it&apos;s");
  });
});

describe("demo seed content", () => {
  it("passes the word and personal-info filter", () => {
    for (const text of Object.values(DEMO_TEXT)) expect(checkText(text).flags).toEqual([]);
  });
});
