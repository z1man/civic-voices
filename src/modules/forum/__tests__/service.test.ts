import { describe, expect, it } from "vitest";
import type { SessionUser } from "@/lib/auth/types";
import {
  canModerateItem,
  canStartThreadIn,
  clampPage,
  escapeLike,
  excerptAround,
  highlightSegments,
  normalizeQuery,
  pageCount,
  parsePage,
  plainText,
  replyGate,
  screenedStatus,
  truncate,
} from "../service";

const user = (role: SessionUser["role"], extra: Partial<SessionUser> = {}) => ({
  id: `${role}-1`,
  role,
  banned: false,
  consentStatus: "not_required" as const,
  ...extra,
});

describe("permissions", () => {
  it("lets only moderators start threads in staff-only categories", () => {
    const staffOnly = { staffOnlyThreads: true };
    const open = { staffOnlyThreads: false };
    expect(canStartThreadIn(user("member"), open)).toBe(true);
    expect(canStartThreadIn(user("member"), staffOnly)).toBe(false);
    expect(canStartThreadIn(user("leader"), staffOnly)).toBe(true);
    expect(canStartThreadIn(user("admin"), staffOnly)).toBe(true);
    expect(canStartThreadIn(user("guest"), open)).toBe(false);
    expect(canStartThreadIn(user("member", { consentStatus: "pending" }), open)).toBe(false);
    expect(canStartThreadIn(user("member", { banned: true }), open)).toBe(false);
  });

  it("never lets a student leader moderate their own post, but the advisor may", () => {
    expect(canModerateItem(user("leader"), "someone-else")).toBe(true);
    expect(canModerateItem(user("leader"), "leader-1")).toBe(false);
    expect(canModerateItem(user("admin"), "admin-1")).toBe(true);
    expect(canModerateItem(user("member"), "someone-else")).toBe(false);
    expect(canModerateItem(null, "someone-else")).toBe(false);
  });

  it("explains why a thread is closed to replies", () => {
    const open = { status: "published" as const, locked: false, deletedAt: null };
    expect(replyGate(open)).toEqual({ open: true });
    expect(replyGate({ ...open, locked: true })).toMatchObject({ open: false, reason: expect.stringContaining("locked") });
    expect(replyGate({ ...open, status: "pending" })).toMatchObject({ open: false, reason: expect.stringContaining("approves") });
    expect(replyGate({ ...open, deletedAt: new Date() })).toMatchObject({ open: false, reason: expect.stringContaining("removed") });
  });

  it("sends edited hidden or rejected posts back to the queue", () => {
    expect(screenedStatus("hidden", "published")).toBe("pending");
    expect(screenedStatus("rejected", "published")).toBe("pending");
    expect(screenedStatus("published", "published")).toBe("published");
    expect(screenedStatus("published", "pending")).toBe("pending");
  });
});

describe("text helpers", () => {
  it("turns Markdown into readable plain text", () => {
    expect(plainText("# Big idea\n\n**Bold** and _soft_ words with a [link](https://example.com).")).toBe(
      "Big idea · Bold and soft words with a link.",
    );
    expect(plainText("Reply with:\n- one\n- two\n1. three\n> quoted `code`")).toBe("Reply with: one · two · three · quoted code");
    expect(plainText("snake_case_name stays intact")).toBe("snake_case_name stays intact");
  });

  it("truncates on a word boundary", () => {
    expect(truncate("short", 10)).toBe("short");
    expect(truncate("the quick brown fox jumps over", 16)).toBe("the quick brown…");
  });

  it("builds a window around the first match", () => {
    const text = `${"a ".repeat(60)}the needle is here ${"b ".repeat(60)}`.trim();
    const window = excerptAround(text, "NEEDLE", 20);
    expect(window.startsWith("…")).toBe(true);
    expect(window.endsWith("…")).toBe(true);
    expect(window).toContain("needle");
    expect(excerptAround("no match here", "zebra", 40)).toBe("no match here");
  });

  it("highlights every case-insensitive match literally", () => {
    expect(highlightSegments("Debate club loves debates", "debate")).toEqual([
      { text: "Debate", match: true },
      { text: " club loves ", match: false },
      { text: "debate", match: true },
      { text: "s", match: false },
    ]);
    expect(highlightSegments("cost is $5 (maybe)", "$5 (")).toEqual([
      { text: "cost is ", match: false },
      { text: "$5 (", match: true },
      { text: "maybe)", match: false },
    ]);
    expect(highlightSegments("plain", "")).toEqual([{ text: "plain", match: false }]);
  });

  it("escapes LIKE wildcards and normalizes search input", () => {
    expect(escapeLike("100%_done\\")).toBe("100\\%\\_done\\\\");
    expect(normalizeQuery("  town   hall  ")).toBe("town hall");
    expect(normalizeQuery(["first", "second"])).toBe("first");
    expect(normalizeQuery(undefined)).toBe("");
    expect(normalizeQuery("x".repeat(200))).toHaveLength(80);
  });
});

describe("pagination", () => {
  it("parses and clamps page numbers", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-2")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage(["2"])).toBe(2);
    expect(pageCount(0, 20)).toBe(1);
    expect(pageCount(41, 20)).toBe(3);
    expect(clampPage(9, 3)).toBe(3);
    expect(clampPage(0, 3)).toBe(1);
  });
});
