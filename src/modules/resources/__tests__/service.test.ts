import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { countWords, extractHeadings } from "@/lib/text";
import { RESOURCE_TOPICS } from "../constants";
import { LIBRARY_DIR, loadLibraryContent } from "../content";
import { addsLink } from "../links";
import { askHref, cleanUrl, isShortenedLink, libraryHref, normalizeUrl, parseLibraryParams, recheckCutoff } from "../service";
import { resourceInputSchema } from "../validation";

describe("links", () => {
  it("gives every address of the same page one key", () => {
    const key = "example.org/guides/speaking?page=2&q=voice";
    for (const link of [
      "https://example.org/guides/speaking?page=2&q=voice",
      "https://www.example.org/guides/speaking/?q=voice&page=2",
      "https://EXAMPLE.org//guides/speaking/?q=voice&page=2&utm_source=news&utm_medium=email&fbclid=abc#tips",
      "https://example.org/guides/speaking/index.html?page=2&q=voice&gclid=1",
      "  https://example.org:443/guides/speaking?q=voice&page=2#top ",
    ]) {
      expect(normalizeUrl(link), link).toBe(key);
    }
    expect(normalizeUrl("https://example.org/")).toBe("example.org");
    expect(normalizeUrl("https://example.org/Guides/speaking")).not.toBe(normalizeUrl("https://example.org/guides/speaking"));
    expect(normalizeUrl("https://example.org/a%2Db")).toBe(normalizeUrl("https://example.org/a-b"));
  });

  it("recognizes the same video behind every kind of YouTube link", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PL123",
      "https://youtu.be/dQw4w9WgXcQ?si=share",
      "https://m.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    ]) {
      expect(normalizeUrl(link), link).toBe("youtube.com/watch?v=dQw4w9WgXcQ");
    }
    expect(normalizeUrl("https://www.youtube.com/@TVWashington")).toBe("youtube.com/@TVWashington");
  });

  it("refuses anything that isn't a plain https page, and link shorteners", () => {
    for (const link of ["http://example.org", "javascript:alert(1)", "data:text/html,hi", "https://user:pw@example.org", "https://localhost/a", "example.org", ""]) {
      expect(normalizeUrl(link), link).toBeNull();
      expect(cleanUrl(link), link).toBeNull();
    }
    expect(isShortenedLink("https://bit.ly/3abc")).toBe(true);
    expect(isShortenedLink("https://www.tinyurl.com/3abc")).toBe(true);
    expect(isShortenedLink("https://youtu.be/dQw4w9WgXcQ")).toBe(false);
  });

  it("drops tracking parameters from the stored address and keeps the rest as typed", () => {
    expect(cleanUrl("https://www.example.org/a?id=7&utm_campaign=x#part")).toBe("https://www.example.org/a?id=7#part");
    expect(cleanUrl("https://example.org/a?q=a%20b")).toBe("https://example.org/a?q=a%20b");
  });

  it("notices when an edited guide leads somewhere new, however the link is written", () => {
    const before = "Read [this](https://example.org/a/) first, then [our lesson](/learn/speaking).";
    for (const added of [
      "https://evil.example/a",
      "www.evil.example",
      "<https://evil.example>",
      "[worksheet](https://example.org/b)",
      "[worksheet](//evil.example/a)",
      "[worksheet](https:&#47;&#47;evil.example)",
      "[worksheet](https:\\/\\/evil.example)",
      "[worksheet](http:evil.example)",
      "[worksheet](https:evil.example)",
      "[worksheet][1]\n\n[1]: //evil.example",
      "[worksheet]\n\n[worksheet]: https&colon;//evil.example 'Print it'",
      "[write to us](mailto:coach&#64;evil.example)",
    ]) {
      expect(addsLink(before, `${before}\n\n${added}`), added).toBe(true);
    }
    for (const after of [
      "First read https://www.example.org/a please.",
      "No links at all.",
      `${before} Then [the glossary](/resources?q=words) and [the steps](#steps).`,
      `${before} An address like \`https://evil.example\` is a warning sign.`,
    ]) {
      expect(addsLink(before, after), after).toBe(false);
    }
    // Also behind more nested quotes than a page shows.
    expect(addsLink(before, `${">".repeat(20_000)} [hi](//evil.example)`)).toBe(true);
    // Readers of a paragraph full of links see the rest of it as text, and an address in there is a link again.
    expect(addsLink(before, `${"[next](/learn) ".repeat(120)}[https://evil.example](/learn)`)).toBe(true);
  });
});

describe("filters", () => {
  it("reads search params defensively and writes short links", () => {
    expect(parseLibraryParams({ q: "  city   hall ", topic: "civics", kind: "nope", sort: "helpful", picks: "1", page: "3" })).toEqual({
      q: "city hall", topic: "civics", kind: null, sort: "helpful", picks: true, page: 3,
    });
    expect(parseLibraryParams({ topic: ["media", "study"], page: "-2" })).toMatchObject({ topic: "media", sort: "newest", picks: false, page: 1 });
    expect(libraryHref({ q: "city hall", topic: "civics", kind: null, sort: "newest", picks: false, page: 1 })).toBe("/resources?q=city+hall&topic=civics");
    expect(libraryHref({})).toBe("/resources");
  });
});

it("asks for another look after six months", () => {
  expect(recheckCutoff("2027-02")).toBe("2026-08");
});

it("links to Q&A with the resource and a topic it knows", () => {
  expect(askHref({ id: "abc", topic: "service" })).toBe("/qa/ask?about=%2Fresources%2Fabc&tag=volunteering");
});

describe("input", () => {
  const link = { format: "link", kind: "article", topic: "civics", title: "How a bill moves", description: "A clear explanation of each step.", audience: "", url: "https://example.org/bill" };

  it("keeps links and written guides apart", () => {
    expect(resourceInputSchema.safeParse(link).success).toBe(true);
    expect(resourceInputSchema.safeParse({ ...link, body: "Also some text" }).success).toBe(false);
    const page = { ...link, format: "page", kind: "guide", url: undefined, body: "x".repeat(100) };
    expect(resourceInputSchema.safeParse(page).success).toBe(false);
    const { url: _url, ...written } = page;
    void _url;
    expect(resourceInputSchema.safeParse(written).success).toBe(true);
    expect(resourceInputSchema.safeParse({ ...written, kind: "video" }).success).toBe(false);
  });

  it("reports every problem at once", () => {
    const parsed = resourceInputSchema.safeParse({ ...link, title: "Hi", description: "Short", url: "http://example.org" });
    const fields = parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]);
    expect(new Set(fields)).toEqual(new Set(["title", "description", "url"]));
  });
});

describe("the starter library", () => {
  const { resources } = loadLibraryContent();

  it("labels every table column in the club's own pages, for screen readers", () => {
    for (const entry of resources) {
      const lines = entry.body.split("\n");
      for (const [index, line] of lines.entries()) {
        if (/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(line.trim())) expect(lines[index - 1], `${entry.key}: ${lines[index - 1]}`).not.toMatch(/\|\s*\|/);
      }
    }
  });

  it("covers every topic with several links and at least one page of our own", () => {
    for (const topic of RESOURCE_TOPICS) {
      const entries = resources.filter((entry) => entry.topic === topic);
      expect(entries.filter((entry) => entry.url).length, `${topic}: links`).toBeGreaterThanOrEqual(4);
      expect(entries.some((entry) => !entry.url), `${topic}: a page of our own`).toBe(true);
    }
  });

  it("uses every page file and gives long ones headings to jump to", () => {
    const written = resources.filter((entry) => !entry.url);
    expect(readdirSync(join(process.cwd(), LIBRARY_DIR, "pages"))).toHaveLength(written.length);
    for (const entry of written.filter((page) => countWords(page.body) > 300)) expect(extractHeadings(entry.body, 2).length, entry.key).toBeGreaterThanOrEqual(3);
  });
});
