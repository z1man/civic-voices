import { describe, expect, it } from "vitest";
import type { SessionUser } from "@/lib/auth/types";
import { getBadge, type BadgeDef } from "@/lib/badges/catalog";
import {
  arrivalFlags,
  badgeStatuses,
  dayLabel,
  dayPart,
  exploreGroups,
  formatDelta,
  greetingName,
  groupBadges,
  groupByClubDay,
  hubTagline,
  ledgerEvents,
  levelLadder,
  meetingCountdown,
  nextBadgeGoal,
  normalizeUsernameParam,
  parseCursor,
  parseNotificationFilter,
  summarizeNextMeeting,
  type LedgerLike,
} from "../service";

const member: Pick<SessionUser, "role" | "banned" | "consentStatus"> = { role: "member", banned: false, consentStatus: "not_required" };
const badge = (id: string) => getBadge(id) as BadgeDef;

describe("greeting", () => {
  it("uses the part of the day in club time (Pacific), across DST", () => {
    expect(dayPart(new Date("2027-01-05T16:00:00Z"))).toBe("morning"); // 8:00 AM PST
    expect(dayPart(new Date("2027-01-05T21:00:00Z"))).toBe("afternoon"); // 1:00 PM PST
    expect(dayPart(new Date("2027-01-06T02:00:00Z"))).toBe("evening"); // 6:00 PM PST
    expect(dayPart(new Date("2027-01-06T07:30:00Z"))).toBe("night"); // 11:30 PM PST
    expect(dayPart(new Date("2027-04-06T15:30:00Z"))).toBe("morning"); // 8:30 AM PDT
  });

  it("greets students by first name and adults by their display name", () => {
    expect(greetingName("Maya R.")).toBe("Maya");
    expect(greetingName("  Leo   K. ", "leader")).toBe("Leo");
    expect(greetingName("Ms. Liu", "admin")).toBe("Ms. Liu");
    expect(greetingName("Club Advisor", "admin")).toBe("Club Advisor");
    expect(greetingName("Dr. Ana Park", "guest")).toBe("Dr. Ana");
    expect(greetingName("   ")).toBe("friend");
  });

  it("leads with meeting-day news, then a night-time nudge, then a daily encouragement", () => {
    const start = new Date("2027-01-06T00:20:00Z");
    expect(hubTagline(new Date("2027-01-06T00:30:00Z"), { status: "live", start })).toMatch(/meeting right now/);
    expect(hubTagline(new Date("2027-01-05T18:00:00Z"), { status: "today", start })).toBe("Club meets today at 4:20 PM — see you there!");
    expect(hubTagline(new Date("2027-01-06T07:30:00Z"), null)).toMatch(/^Up late\?/);
    const morning = new Date("2027-01-07T17:00:00Z");
    expect(hubTagline(morning, null)).toBe(hubTagline(new Date("2027-01-07T19:00:00Z"), null));
    expect(hubTagline(morning, null).length).toBeGreaterThan(10);
  });
});

describe("next meeting", () => {
  const dates = ["2027-01-05", "2027-01-12", "2027-01-19"];

  it("counts down to the first meeting before the term starts", () => {
    const m = summarizeNextMeeting(new Date("2026-12-04T20:00:00Z"), dates)!;
    expect(m).toMatchObject({ date: "2027-01-05", status: "upcoming", daysUntil: 32, number: 1, total: 3 });
    expect(m.start.toISOString()).toBe("2027-01-06T00:20:00.000Z");
    expect(meetingCountdown(m)).toBe("In about 5 weeks");
  });

  it("knows when the meeting is today, live, and over", () => {
    expect(summarizeNextMeeting(new Date("2027-01-05T18:00:00Z"), dates)).toMatchObject({ date: "2027-01-05", status: "today", daysUntil: 0 });
    expect(summarizeNextMeeting(new Date("2027-01-06T00:30:00Z"), dates)).toMatchObject({ date: "2027-01-05", status: "live" });
    const after = summarizeNextMeeting(new Date("2027-01-06T02:00:00Z"), dates)!;
    expect(after).toMatchObject({ date: "2027-01-12", status: "upcoming", daysUntil: 7, number: 2 });
    expect(meetingCountdown(after)).toBe("In 7 days");
    expect(summarizeNextMeeting(new Date("2027-01-20T02:00:00Z"), dates)).toBeNull();
  });

  it("words the countdown", () => {
    expect(meetingCountdown({ status: "live", daysUntil: 0 })).toBe("Happening now");
    expect(meetingCountdown({ status: "today", daysUntil: 0 })).toBe("Today");
    expect(meetingCountdown({ status: "upcoming", daysUntil: 1 })).toBe("Tomorrow");
    expect(meetingCountdown({ status: "upcoming", daysUntil: 13 })).toBe("In 13 days");
  });
});

describe("explore groups", () => {
  it("skips the Home group, follows the sidebar's permissions, and marks built modules", () => {
    const groups = exploreGroups(member, ["forum"]);
    expect(groups.map((g) => g.id)).toEqual(["learn", "community", "club", "play"]);
    const tiles = groups.flatMap((g) => g.tiles);
    expect(tiles.find((t) => t.href === "/forum")?.built).toBe(true);
    expect(tiles.find((t) => t.href === "/learn")?.built).toBe(false);
    expect(tiles.some((t) => t.href === "/studio/blog")).toBe(true);
    expect(tiles.every((t) => !("icon" in t))).toBe(true);
  });

  it("hides the blog studio from guests and from members awaiting parent consent", () => {
    const hrefs = (u: typeof member) => exploreGroups(u).flatMap((g) => g.tiles.map((t) => t.href));
    expect(hrefs({ ...member, consentStatus: "pending" })).not.toContain("/studio/blog");
    expect(hrefs({ ...member, role: "guest" })).not.toContain("/studio/blog");
    expect(hrefs({ ...member, role: "guest" })).toContain("/arcade");
  });
});

describe("badges", () => {
  it("marks earned badges, locks badges from unbuilt modules, and tracks level/streak progress", () => {
    const awardedAt = new Date("2026-12-01T18:00:00Z");
    const statuses = badgeStatuses([{ badge: badge("welcome"), awardedAt }], { level: 3, weeklyStreak: 2 }, ["hub"]);
    const byId = new Map(statuses.map((s) => [s.badge.id, s]));
    expect(byId.get("welcome")).toMatchObject({ earned: true, awardedAt, available: true, progress: null });
    expect(byId.get("first-lesson")).toMatchObject({ earned: false, module: "learn", available: false });
    expect(byId.get("streak-4")?.progress).toEqual({ current: 2, target: 4, unit: "week" });
    expect(byId.get("level-5")?.progress).toEqual({ current: 3, target: 5, unit: "level" });
    expect(badgeStatuses([], { level: 1, weeklyStreak: 0 }, ["learn"]).find((s) => s.badge.id === "first-lesson")?.available).toBe(true);
  });

  it("groups by category with milestones first", () => {
    const groups = groupBadges(badgeStatuses([{ badge: badge("welcome"), awardedAt: new Date() }], { level: 1, weeklyStreak: 0 }));
    expect(groups[0]).toMatchObject({ category: "milestone", label: "Milestones", earned: 1 });
    expect(groups.reduce((n, g) => n + g.badges.length, 0)).toBe(badgeStatuses([], { level: 1, weeklyStreak: 0 }).length);
  });

  it("suggests the badge closest to being earned", () => {
    expect(nextBadgeGoal(badgeStatuses([], { level: 1, weeklyStreak: 3 }))?.badge.id).toBe("streak-4");
    expect(nextBadgeGoal(badgeStatuses([], { level: 4, weeklyStreak: 0 }))?.badge.id).toBe("level-5");
  });
});

describe("level ladder", () => {
  it("shows levels 1–10 with the member's position and milestone badges", () => {
    const steps = levelLadder(350);
    expect(steps).toHaveLength(10);
    expect(steps.slice(0, 5).map((s) => s.xp)).toEqual([0, 100, 300, 600, 1000]);
    expect(steps.map((s) => s.state).slice(0, 4)).toEqual(["reached", "reached", "current", "upcoming"]);
    expect(steps[4].badge?.id).toBe("level-5");
    expect(steps[9].badge?.id).toBe("level-10");
  });

  it("extends past level 10 so the next two levels are visible", () => {
    const steps = levelLadder(5000); // level 10
    expect(steps).toHaveLength(12);
    expect(steps[9].state).toBe("current");
  });
});

describe("XP history", () => {
  const at = new Date("2027-01-05T19:00:00Z");
  const row = (o: Partial<LedgerLike>): LedgerLike => ({ currency: "xp", amount: 5, reason: "daily_login", refType: "club_day", refId: "2027-01-05", createdAt: at, ...o });

  it("merges the XP and coin rows of one award and names badge bonuses", () => {
    const events = ledgerEvents([
      row({ currency: "xp", amount: 5 }),
      row({ currency: "coins", amount: 5 }),
      row({ reason: "badge", refType: "badge", refId: "welcome", currency: "coins", amount: 20 }),
      row({ reason: "shop_purchase", refType: "item", refId: "seed", currency: "coins", amount: -12, createdAt: new Date(at.getTime() - 1000) }),
      row({ reason: "brand_new_reason", refType: null, refId: null, amount: 3, createdAt: new Date(at.getTime() - 2000) }),
    ]);
    expect(events).toHaveLength(4);
    expect(events[0]).toMatchObject({ label: "Checked in at your hub", xp: 5, coins: 5 });
    expect(events[1]).toMatchObject({ label: "Badge bonus", detail: "Welcome Aboard", emoji: "waving-hand", coins: 20 });
    expect(formatDelta(events[0])).toBe("+5 XP · +5 coins");
    expect(formatDelta(events[2])).toBe("−12 coins");
    expect(events[3]).toMatchObject({ label: "Club activity", emoji: "sparkles" });
    expect(formatDelta({ xp: 0, coins: 1 })).toBe("+1 coin");
  });

  it("groups by club day with friendly labels", () => {
    const now = new Date("2027-01-06T20:00:00Z"); // Wed Jan 6, noon PST
    const groups = groupByClubDay(
      [
        { id: "a", createdAt: new Date("2027-01-06T18:00:00Z") },
        { id: "b", createdAt: new Date("2027-01-06T05:00:00Z") }, // Jan 5, 9 PM PST
        { id: "c", createdAt: new Date("2027-01-04T20:00:00Z") },
      ],
      now,
    );
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["Today", ["a"]],
      ["Yesterday", ["b"]],
      ["Monday, January 4", ["c"]],
    ]);
    expect(dayLabel("2026-12-30", "2027-01-06")).toBe("Wednesday, December 30, 2026");
  });
});

describe("params", () => {
  it("normalizes profile usernames from the URL", () => {
    expect(normalizeUsernameParam("Maya_R")).toBe("maya_r");
    expect(normalizeUsernameParam("%40maya_r")).toBe("maya_r");
    expect(normalizeUsernameParam("ab")).toBeNull();
    expect(normalizeUsernameParam("bad%20name")).toBeNull();
    expect(normalizeUsernameParam("%E0%A4%A")).toBeNull();
    expect(normalizeUsernameParam("a".repeat(21))).toBeNull();
  });

  it("reads one-time arrival flags, the notification filter, and cursors", () => {
    expect(arrivalFlags({ welcome: "1", denied: ["1", "0"] })).toEqual({ welcome: true, denied: true, passwordChanged: false });
    expect(arrivalFlags({ passwordChanged: "true" })).toEqual({ welcome: false, denied: false, passwordChanged: false });
    expect(parseNotificationFilter("unread")).toBe("unread");
    expect(parseNotificationFilter(["nope"])).toBe("all");
    expect(parseCursor("0B0C1D2E-3F40-4a5b-8c6d-7e8f90a1b2c3")).toBe("0b0c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3");
    expect(parseCursor("1; drop table")).toBeNull();
    expect(parseCursor(undefined)).toBeNull();
  });
});
