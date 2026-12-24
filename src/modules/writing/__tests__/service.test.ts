import { describe, expect, it } from "vitest";
import { PROMPTS } from "../content";
import { diffWords, summarizeDiff, type DiffPart } from "../diff";
import { cleanLine, cleanText, goalMessage, goalProgress, readinessBlocker, sameWriting, timeLabel, versionsToPrune, weeklyPromptIndex } from "../service";

const join = (parts: DiffPart[], ...types: DiffPart["type"][]) => parts.filter((part) => types.includes(part.type)).map((part) => part.text).join("");

describe("comparing versions", () => {
  it("marks only the words that changed and leaves other paragraphs alone", () => {
    const before = "The park needs shade.\n\nKids get hot.\n\nThank you.";
    const after = "Our park needs more shade.\n\nKids get hot.\n\nThank you.";
    const parts = diffWords(before, after);
    expect(parts.filter((part) => part.type !== "same")).toEqual([
      { type: "removed", text: "The " },
      { type: "added", text: "Our " },
      { type: "added", text: "more " },
    ]);
    expect(summarizeDiff(parts)).toEqual({ added: 2, removed: 1 });
  });

  it("always rebuilds both texts, whatever changed", () => {
    // Small deterministic generator, so a failure can be repeated.
    let state = 42;
    const next = (max: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % max;
    };
    const vocabulary = ["a", "park", "shade,", "the", "\n", "\n\n", "  ", "tree.", "- item", "é", "**bold**"];
    const text = (length: number) => Array.from({ length }, () => vocabulary[next(vocabulary.length)] + (next(2) ? " " : "")).join("");
    for (let round = 0; round < 150; round += 1) {
      const before = text(next(40));
      const after = next(3) === 0 ? text(next(40)) : before.slice(0, next(before.length + 1)) + text(next(8)) + before.slice(next(before.length + 1));
      const parts = diffWords(before, after);
      expect(join(parts, "same", "removed")).toBe(before);
      expect(join(parts, "same", "added")).toBe(after);
      expect(parts.every((part, index) => part.text !== "" && part.type !== parts[index - 1]?.type)).toBe(true);
    }
  });

  it("stays quick when two long pieces have nothing in common", () => {
    const long = (word: string) => Array.from({ length: 3400 }, (_, index) => `${word}${index}`).join(" ");
    const [before, after] = [long("a"), long("b")];
    const started = performance.now();
    expect(diffWords(before, after)).toEqual([{ type: "removed", text: before }, { type: "added", text: after }]);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(diffWords("", "")).toEqual([]);
  });
});

describe("prompt of the week", () => {
  it("gives every prompt its week before repeating, and changes genre from week to week", () => {
    const weeks = Array.from({ length: PROMPTS.length }, (_, index) => {
      const monday = new Date(Date.UTC(2026, 8, 7 + index * 7, 20));
      const day = new Date(monday.getTime() - ((monday.getUTCDay() + 6) % 7) * 86_400_000);
      // ISO week of a Thursday in that week.
      const thursday = new Date(day.getTime() + 3 * 86_400_000);
      const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
      const week = Math.floor((Date.UTC(thursday.getUTCFullYear(), thursday.getUTCMonth(), thursday.getUTCDate()) - yearStart) / (7 * 86_400_000)) + 1;
      return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
    });
    const picks = weeks.map((week) => weeklyPromptIndex(PROMPTS.length, week));
    expect(new Set(picks).size).toBe(PROMPTS.length);
    const repeatsGenre = picks.filter((pick, index) => index > 0 && PROMPTS[pick].genre === PROMPTS[picks[index - 1]].genre);
    expect(repeatsGenre).toHaveLength(0);
    expect(weeklyPromptIndex(0, weeks[0])).toBe(0);
    expect(weeklyPromptIndex(1, weeks[3])).toBe(0);
  });
});

describe("which versions stay", () => {
  const versions = Array.from({ length: 25 }, (_, index) => ({ number: index + 1 }));

  it("drops the oldest but never the shared one, and still keeps at most the limit", () => {
    const dropped = versionsToPrune(versions, (version) => version.number === 2, 20).map((version) => version.number);
    expect(dropped).toEqual([6, 5, 4, 3, 1]);
    expect(versionsToPrune(versions.slice(0, 20), () => false, 20)).toEqual([]);
  });

  it("keeps the newest version even when protected ones fill the limit", () => {
    const dropped = versionsToPrune(versions.slice(0, 6), (version) => version.number <= 3, 3).map((version) => version.number);
    expect(dropped).toEqual([5, 4]);
  });
});

describe("word goals, readiness and text cleaning", () => {
  it("encourages without ever going past 100% or below zero", () => {
    expect(goalProgress(120, 400)).toEqual({ percent: 30, remaining: 280, reached: false });
    expect(goalProgress(399, 400)).toEqual({ percent: 99, remaining: 1, reached: false });
    expect(goalProgress(950, 400)).toEqual({ percent: 100, remaining: 0, reached: true });
    expect(goalProgress(50, null)).toEqual({ percent: null, remaining: 0, reached: false });
    expect(goalMessage(399, 400)).toContain("1 word to go");
    expect(timeLabel("speech", 650)).toBe("About 5 min to say out loud");
    expect(timeLabel("narrative", 90)).toBe("Under a minute to read");
    expect(timeLabel("narrative", 0)).toBeNull();
  });

  it("asks for a title and enough words before sharing, and only a title and some text before finishing", () => {
    expect(readinessBlocker({ title: " A ", words: 500 }, "share")?.field).toBe("title");
    expect(readinessBlocker({ title: "Shade", words: 29 }, "share")?.field).toBe("body");
    expect(readinessBlocker({ title: "Shade", words: 30 }, "share")).toBeNull();
    expect(readinessBlocker({ title: "Shade", words: 0 }, "finish")?.field).toBe("body");
    expect(readinessBlocker({ title: "Shade", words: 1 }, "finish")).toBeNull();
  });

  it("removes what Postgres can't store but keeps what the writer typed", () => {
    expect(cleanText("Line one\r\nLine two \u0000\u0007\n\ttab ")).toBe("Line one\nLine two \n\ttab ");
    expect(cleanLine("  My\n  title  ")).toBe("My title");
  });

  it("tells whether there is something new for readers: title, text or kind, not stray spaces in the title", () => {
    const shared = { title: "Shade", body: "Plant trees.", genre: "persuasive" as const };
    expect(sameWriting({ ...shared, title: " Shade " }, shared)).toBe(true);
    for (const change of [{ title: "More shade" }, { body: "Plant trees. Soon." }, { genre: "speech" as const }]) {
      expect(sameWriting({ ...shared, ...change }, shared)).toBe(false);
    }
  });
});
