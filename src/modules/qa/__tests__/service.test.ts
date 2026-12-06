import { describe, expect, it } from "vitest";
import { questionInputSchema } from "../validation";
import { escapeLike, highlightParts, parseQaParams, plainExcerpt, qaListHref, screenedStatus, sortAnswers } from "../service";

describe("list params", () => {
  it("falls back to defaults for unknown or hostile values", () => {
    expect(parseQaParams({ filter: "everything", tag: "politics", page: "-3", q: ["  how   to ", "x"] })).toEqual({
      filter: "all", tag: null, q: "how to", page: 1,
    });
    expect(parseQaParams({ filter: "mine", tag: "site-help", page: "4", q: "x".repeat(300) })).toMatchObject({
      filter: "mine", tag: "site-help", page: 4, q: "x".repeat(100),
    });
  });

  it("builds short links that keep filters and reset the page", () => {
    expect(qaListHref({ filter: "all", tag: null, q: "", page: 1 })).toBe("/qa");
    expect(qaListHref({ filter: "unanswered", tag: "civics", q: "city council", page: 2 })).toBe(
      "/qa?filter=unanswered&tag=civics&q=city+council&page=2",
    );
  });
});

describe("search helpers", () => {
  it("escapes LIKE wildcards so search text matches literally", () => {
    expect(escapeLike("100%_done\\ok")).toBe("100\\%\\_done\\\\ok");
  });

  it("splits text around case-insensitive matches, treating the query literally", () => {
    expect(highlightParts("Speech or speeches?", "speech")).toEqual([
      { text: "Speech", match: true }, { text: " or ", match: false }, { text: "speech", match: true }, { text: "es?", match: false },
    ]);
    expect(highlightParts("Is (a+b) ok?", "(a+b)")).toEqual([
      { text: "Is ", match: false }, { text: "(a+b)", match: true }, { text: " ok?", match: false },
    ]);
    expect(highlightParts("No query", " ")).toEqual([{ text: "No query", match: false }]);
  });

  it("turns Markdown into a short plain-text excerpt", () => {
    expect(plainExcerpt("## Hi\n\n**Bold** and _soft_ [link](https://example.com) `code`\n- item")).toBe("Hi Bold and soft link code item");
    const long = plainExcerpt("word ".repeat(100), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("answers and statuses", () => {
  const at = (minute: number) => new Date(Date.UTC(2027, 0, 5, 16, minute));
  it("orders the published accepted answer first, then helpful votes, then age", () => {
    const answers = [
      { id: "a", status: "published" as const, helpfulCount: 0, createdAt: at(1) },
      { id: "b", status: "published" as const, helpfulCount: 3, createdAt: at(2) },
      { id: "c", status: "published" as const, helpfulCount: 3, createdAt: at(0) },
      { id: "d", status: "hidden" as const, helpfulCount: 9, createdAt: at(3) },
    ];
    expect(sortAnswers(answers, "a").map((a) => a.id)).toEqual(["a", "d", "c", "b"]);
    expect(sortAnswers(answers, "d").map((a) => a.id)).toEqual(["d", "c", "b", "a"]);
  });

  it("sends hidden or rejected work back to the queue after an edit", () => {
    expect(screenedStatus("hidden", "published")).toBe("pending");
    expect(screenedStatus("rejected", "published")).toBe("pending");
    expect(screenedStatus("published", "published")).toBe("published");
    expect(screenedStatus("published", "pending")).toBe("pending");
  });

  it("requires one to three known topics and reads the advisor switch", () => {
    const base = { title: "How do city councils vote?", tags: ["civics", "civics"], askAdvisor: "on" };
    expect(questionInputSchema.parse(base)).toMatchObject({ tags: ["civics"], askAdvisor: true, body: "" });
    expect(questionInputSchema.safeParse({ ...base, tags: [] }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...base, tags: ["civics", "club", "other", "writing"] }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...base, tags: ["politics"] }).success).toBe(false);
    expect(questionInputSchema.parse({ ...base, askAdvisor: undefined }).askAdvisor).toBe(false);
  });
});
