import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Markdown } from "@/components/shared/markdown";
import { dueLabel, formatSpan, relativeDay, startsLabel, addMonths, isMonthKey, weekdayOf } from "../dates";
import { countWords, extractHeadings, highlightSegments, limitNesting, plainText, readableText, safeAppPath, safeHttpsUrl, slugify, urlHost } from "../text";
import { parseSearchQuery } from "../search/types";
import { csvResponse } from "../csv";

const at = (iso: string) => new Date(iso);

describe("links people type", () => {
  it("only accepts absolute https links to real hosts", () => {
    expect(safeHttpsUrl(" https://www.archives.gov/founding-docs ")).toBe("https://www.archives.gov/founding-docs");
    for (const bad of ["http://example.org", "javascript:alert(1)", "https://user:pw@example.org", "https://localhost/x", "//example.org", "not a link", "data:text/html,x"]) {
      expect(safeHttpsUrl(bad), bad).toBeNull();
    }
    expect(urlHost("https://www.archives.gov/founding-docs")).toBe("archives.gov");
  });

  it("only accepts in-app paths", () => {
    expect(safeAppPath("/learn/public-speaking-101?x=1#top")).toBe("/learn/public-speaking-101?x=1#top");
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "/.//evil.example", "learn", "/a b", "/a\\b"]) {
      expect(safeAppPath(bad), bad).toBeNull();
    }
  });

  it("makes readable slugs", () => {
    expect(slugify("Speak Up: Débate Night!")).toBe("speak-up-debate-night");
    expect(slugify("Ωδή", "event")).toBe("event");
    expect(slugify("a".repeat(80))).toHaveLength(60);
  });
});

it("shows moderators a text without its marks, but every address exactly as it was written", () => {
  expect(readableText("# Our *park*\n> **Two** lamps, see [the plan](https://example.org/_lamps_/plan)")).toBe("Our park\nTwo lamps, see the plan (https://example.org/_lamps_/plan)");
  expect(readableText("**Look at https://example.org/__a__/b now** and http://example.org/*c*/d")).toBe("Look at https://example.org/__a__/b now and http://example.org/*c*/d");
  expect(readableText("_See_ www.example.org/_a_/b or [this](//example.org/_a_/b)")).toBe("See www.example.org/_a_/b or this (//example.org/_a_/b)");
});

it("links a table of contents to the headings Markdown renders", () => {
  const source = "## The **opening**: earn it\n\nText\n\n```\n## not a heading\n```\n\n### Try it\n\n#### Too deep\n\n## The opening: earn it";
  const links = extractHeadings(source);
  expect(links).toEqual([
    { id: "section-the-opening-earn-it", text: "The opening: earn it", level: 2 },
    { id: "section-try-it", text: "Try it", level: 3 },
  ]);
  const { container } = render(<Markdown source={source} headingIds />);
  for (const link of links) expect(container.querySelector(`#${link.id}`)?.textContent).toBe(link.text);
});

it("keeps the number of a numbered heading, like the rendered anchor does", () => {
  const source = "# 1. Opening\n\n## 2) A **strong** close";
  const { container } = render(<Markdown source={source} headingIds />);
  const links = extractHeadings(source);
  expect(links.map((link) => link.text)).toEqual(["1. Opening", "2) A strong close"]);
  for (const link of links) expect(container.querySelector(`#${link.id}`)?.textContent).toBe(link.text);
});

it("shows endlessly nested quotes, lists and footnotes as text instead of taking the page down", () => {
  // A line can also end in a lone carriage return, and a footnote can hold quotes and lists.
  for (const [marker, before] of [[">", ""], ["> ", ""], ["1. ", ""], ["> - ", ""], ["- > ", ""], ["+ * ", ""], ["> ", "Before\r"], ["- ", "a[^b]\n\n[^b]: "], ["[^b]: ", "a[^b]\n\n"]]) {
    const { container, unmount } = render(<Markdown source={`${before}${marker.repeat(20_000 / marker.length)}end\n\nAfter`} />);
    expect(container.textContent, marker).toContain("After");
    expect(container.querySelectorAll("blockquote, li").length, marker).toBeLessThanOrEqual(10);
    unmount();
  }
  const divider = "- ".repeat(30);
  for (const ordinary of ["> > quoted twice", "- a\n  - b\n    1. c", divider, "[^1]: - a source", `> ${divider}`, "-----", "a > b > c", "12. twelve"]) expect(limitNesting(ordinary)).toBe(ordinary);
  expect(limitNesting("1. ".repeat(12))).toBe(`${"1. ".repeat(10)}1\\. 1. `);
  expect(limitNesting(`${divider}\r\nNext line`)).toBe(`${divider}\nNext line`);
});

it("shows endless emphasis and links as text, and formats the paragraphs around them as usual", () => {
  // Each of these took the parser 5 to 15 seconds, and most then overflowed the stack.
  for (const [open, close] of [["*", "*"], ["_", "_"], ["*_", "_*"], ["*~", "~*"], ["![", "](/b)"], ["[^", "]"]]) {
    const times = Math.floor(20_000 / (open.length + close.length));
    const { container, unmount } = render(<Markdown source={`**Before**\n\n${open.repeat(times)}a${close.repeat(times)}\n\n[After](/learn)`} />);
    expect(container.querySelector("strong")?.textContent, open).toBe("Before");
    expect(container.querySelector('a[href="/learn"]')?.textContent, open).toBe("After");
    expect(container.querySelectorAll("p > * *").length, open).toBeLessThan(400);
    unmount();
  }
});

it("formats long worksheets: blanks to fill in don't count as emphasis", () => {
  const { container } = render(<Markdown source={`${"The __________ branch makes **laws**. ".repeat(90)}[Answers](/library)`} />);
  expect(container.querySelectorAll("strong")).toHaveLength(90);
  expect(container.querySelector("a")?.textContent).toBe("Answers");
  expect(container.textContent).toContain("The __________ branch");
});

it("opens other sites in a new tab however their address is written, and our own pages in place", () => {
  const { container } = render(<Markdown source={"[a](https://example.org) [b](//example.org/x) [c](http:example.org) [d](/learn) [e](#part) [f](mailto:a@example.org)"} />);
  const targets = [...container.querySelectorAll("a")].map((link) => link.target);
  expect(targets).toEqual(["_blank", "_blank", "_blank", "", "", "_blank"]);
  expect(container.querySelector('a[href="http:example.org"]')?.getAttribute("rel")).toContain("noopener");
});

it("reads tables as plain lists in excerpts", () => {
  expect(plainText("Before\n\n| Part | What to write |\n| --- | :---: |\n| Hook | A question |\n\nAfter")).toBe(
    "Before · Part, What to write · Hook, A question · After",
  );
});

it("leaves out code blocks, but not what follows a fence nobody closed", () => {
  expect(plainText("Before\n\n```js\nconst secret = 1;\n```\n\nAfter ``x + y`` ends.")).toBe("Before · After x + y ends.");
  expect(plainText("Before\n\n```\nstill typing")).toBe("Before · still typing");
  expect(extractHeadings("```\n# Not a heading\n```\n## Real ##\n## C#").map((link) => link.text)).toEqual(["Real", "C#"]);
});

it("finds code blocks inside steps and quotes, and none in a line that only starts with code", () => {
  expect(plainText("1. Run this:\n\n    ```sh\n    npm install\n    ```\n\n2. Done.")).toBe("Run this: Done.");
  expect(plainText("> ```\n> secret\n> ```\n> Said Ana")).toBe("Said Ana");
  expect(plainText("```npm test``` runs the tests\n\nThen read on.\n\n```\ncode\n```\n\nThe end.")).toBe("npm test runs the tests · Then read on. The end.");
  expect(plainText("Before\r\n\r\n---\r\n\r\n```\r\ncode\r\n```\r\nAfter")).toBe("Before · After");
});

it("stays fast whatever members type", () => {
  const size = 20_000;
  const fill = (unit: string) => unit.repeat(Math.ceil(size / unit.length)).slice(0, size);
  const hard = ["\n", " ", "\n \n", "|", "| ", "-", "--|", "- ", "#", "# ", "*", "**a ", "_a ", "~~a", "[", "![", "[a](", "`", "```\n", ">", "1. ", "|--"].map(fill);
  const started = performance.now();
  for (const text of [...hard, ...hard.map((part) => `## a${part}b`)]) {
    countWords(text);
    extractHeadings(text);
  }
  // 44 texts at the length limit; one of them used to take minutes.
  expect(performance.now() - started).toBeLessThan(4000);
});

it("counts words without Markdown syntax", () => {
  expect(countWords("# Title\n\nIt's a **well-made** point: 3 reasons.\n\n- one\n- two")).toBe(9);
});

it("highlights every search term, longest first", () => {
  expect(highlightSegments("Civic voices and civic duty", ["civic", "civic voices"])).toEqual([
    { text: "Civic voices", match: true },
    { text: " and ", match: false },
    { text: "civic", match: true },
    { text: " duty", match: false },
  ]);
});

it("splits a search into words and ignores empty or one-letter queries", () => {
  expect(parseSearchQuery("  How  to   speak a ")).toEqual({ phrase: "How to speak a", terms: ["how", "to", "speak"] });
  expect(parseSearchQuery("a")).toBeNull();
  expect(parseSearchQuery("%%")).toBeNull();
  expect(parseSearchQuery(["city council", "x"])?.terms).toEqual(["city", "council"]);
});

describe("club-time labels", () => {
  const now = at("2027-01-05T18:00:00Z"); // Tuesday 10:00 AM in Bellevue

  it("describes due dates and starts by club day", () => {
    expect(dueLabel(at("2027-01-06T01:00:00Z"), now)).toBe("Due today at 5:00 PM");
    expect(dueLabel(at("2027-01-07T01:00:00Z"), now)).toBe("Due tomorrow at 5:00 PM");
    expect(dueLabel(at("2027-01-09T01:00:00Z"), now)).toBe("Due Fri, Jan 8 at 5:00 PM");
    expect(dueLabel(at("2027-01-05T17:00:00Z"), now)).toBe("Was due today at 9:00 AM");
    expect(startsLabel(at("2027-01-06T00:20:00Z"), at("2027-01-06T01:20:00Z"), now)).toBe("Today at 4:20 PM");
    expect(startsLabel(at("2027-01-05T17:30:00Z"), at("2027-01-05T18:30:00Z"), now)).toBe("Happening now");
    expect(relativeDay(at("2027-01-05T07:00:00Z"), now)).toBe("Yesterday");
  });

  it("formats spans within one day and across days", () => {
    expect(formatSpan(at("2027-01-09T18:00:00Z"), at("2027-01-09T20:00:00Z"))).toBe("Sat, Jan 9 · 10:00 AM–12:00 PM");
    expect(formatSpan(at("2027-01-09T18:00:00Z"), at("2027-01-10T20:00:00Z"))).toBe("Sat, Jan 9, 10:00 AM – Sun, Jan 10, 12:00 PM");
  });

  it("does calendar math on keys", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(isMonthKey("2027-13")).toBe(false);
    expect(weekdayOf("2027-01-05")).toBe(2);
  });
});

it("downloads CSV files privately with a safe name", async () => {
  const response = csvResponse("a,b\r\n", "Speech lab / grades.csv");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="Speech-lab-grades.csv"');
});
