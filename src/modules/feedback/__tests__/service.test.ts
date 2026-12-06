import { describe, expect, it } from "vitest";
import { buildContext, deriveTitle, describeUserAgent, excerpt, isLinkablePath, needsTeamReply, redactPagePath, sanitizePagePath } from "../service";

describe("feedback text helpers", () => {
  it("uses the member's summary or derives one from the first line", () => {
    expect(deriveTitle("  Timer  is hard to read ", "anything")).toBe("Timer is hard to read");
    expect(deriveTitle("", "\n  The daily challenge froze.\nMore details here.")).toBe("The daily challenge froze.");
    const long = deriveTitle("", "word ".repeat(60));
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long.endsWith("…")).toBe(true);
    expect(deriveTitle("", "**Bold** [link](https://example.com) text")).toBe("Bold link text");
  });

  it("makes plain-text excerpts", () => {
    expect(excerpt("# Title\n\n- one\n- two `code`", 100)).toBe("Title one two code");
  });
});

describe("page paths", () => {
  it("keeps only same-site paths without query strings or fragments", () => {
    expect(sanitizePagePath("/practice/quiz?attempt=abc&token=x#q3")).toBe("/practice/quiz");
    expect(sanitizePagePath("/learn/civics-101/lesson-2")).toBe("/learn/civics-101/lesson-2");
    for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil", "javascript:alert(1)", "/api/agent/feedback", "", null]) {
      expect(sanitizePagePath(bad)).toBeNull();
    }
    expect(sanitizePagePath(`/${"a".repeat(400)}`)).toHaveLength(300);
  });

  it("never turns into a link to another site after dot segments are resolved", () => {
    for (const tricky of ["/.//evil.com", "/..//evil.com", "/%2e//evil.com", "/a/..//evil.com", "/learn//x"]) {
      const path = sanitizePagePath(tricky);
      expect(path === null || (path.startsWith("/") && !path.startsWith("//"))).toBe(true);
      if (path) expect(isLinkablePath(path)).toBe(true);
    }
    expect(sanitizePagePath("/.//evil.com")).toBe("/evil.com");
    expect(isLinkablePath("//evil.com")).toBe(false);
  });

  it("replaces usernames in profile paths", () => {
    expect(sanitizePagePath("/u/alice_s")).toBe("/u/[username]");
    expect(sanitizePagePath("/u//alice_s/")).toBe("/u/[username]/");
    expect(sanitizePagePath(sanitizePagePath("/u/alice_s/badges"))).toBe("/u/[username]/badges");
    expect(sanitizePagePath("/learn/[slug]")).toBeNull();
    expect(redactPagePath("/u/[username]")).toBe("/u/[username]");
    expect(redactPagePath("/hub/settings")).toBe("/hub/settings");
    expect(isLinkablePath("/u/[username]")).toBe(false);
  });
});

describe("device context", () => {
  it("attaches device details only when the member leaves them on, and always the app version", () => {
    const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    expect(buildContext(null, { userAgent: ua, appVersion: "abc123" })).toEqual({ appVersion: "abc123" });
    expect(buildContext({ viewport: "390x844", theme: "dark", reducedMotion: true }, { userAgent: `${ua}\u0000`, appVersion: null })).toEqual({
      viewport: "390x844", theme: "dark", reducedMotion: true, userAgent: ua,
    });
    expect(buildContext({ viewport: "huge" }, { userAgent: "x".repeat(500) }).userAgent).toHaveLength(300);
    expect(buildContext({ viewport: "huge" }, {}).viewport).toBeUndefined();
  });

  it("summarizes common browsers", () => {
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"))
      .toBe("Edge 131 · Windows");
    expect(describeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"))
      .toBe("Safari 18 · iPhone");
    expect(describeUserAgent("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"))
      .toBe("Chrome 130 · ChromeOS");
    expect(describeUserAgent(undefined)).toBe("Unknown browser");
  });
});

describe("needs a reply", () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 11, 6, 12, minutes));
  it("is true while the author spoke last on an open item", () => {
    expect(needsTeamReply({ status: "new", memberActivityAt: at(0), teamReplyAt: null })).toBe(true);
    expect(needsTeamReply({ status: "acknowledged", memberActivityAt: at(0), teamReplyAt: at(5) })).toBe(false);
    expect(needsTeamReply({ status: "planned", memberActivityAt: at(9), teamReplyAt: at(5) })).toBe(true);
    expect(needsTeamReply({ status: "done", memberActivityAt: at(9), teamReplyAt: at(5) })).toBe(false);
  });
});
