import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { notifications } from "@/db/schema";
import { awardBadge } from "@/lib/badges";
import { award } from "@/lib/economy";
import { notify } from "@/lib/notifications";
import { clubDateTime } from "@/lib/time";
import { meetingsMeetings } from "@/modules/meetings/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { claimDailyVisit } from "../profile";
import { getAchievements, getHubDashboard, getProfileView, getTaglineMeeting, listNotificationsPage } from "../queries";
import { hubTagline } from "../service";

const t = setupTestDb();

describe("getProfileView (privacy)", () => {
  async function setup() {
    const maya = await createTestUser(t.db, { username: "maya_r", displayName: "Maya R.", xp: 120, coins: 30 });
    await awardBadge(maya.id, "welcome");
    return {
      maya,
      classmate: await createTestUser(t.db),
      leader: await createTestUser(t.db, { role: "leader" }),
      admin: await createTestUser(t.db, { role: "admin" }),
    };
  }

  it("shows other members the public basics and badges, never stats or emails", async () => {
    const { classmate } = await setup();
    const view = await getProfileView(classmate, "maya_r");
    expect(view).not.toBeNull();
    expect(view!.profile).toMatchObject({ username: "maya_r", displayName: "Maya R.", role: "member", grade: 8, paused: false });
    expect(Object.keys(view!.profile).sort()).toEqual(["avatar", "displayName", "grade", "id", "joinedAt", "paused", "role", "username"]);
    expect(view!.badges.map((b) => b.badge.id)).toEqual(["welcome"]);
    expect(view!.canSeePrivate).toBe(false);
    expect(view!.private).toBeNull();
    expect(JSON.stringify(view)).not.toContain("civicvoices.invalid");
  });

  it("keeps private stats for the member themselves and admins only (not leaders)", async () => {
    const { maya, leader, admin } = await setup();
    const self = await getProfileView(maya, "maya_r");
    expect(self).toMatchObject({ isSelf: true, canSeePrivate: true });
    expect(self!.private?.stats).toMatchObject({ xp: 120, coins: 50 }); // 30 + welcome badge bonus
    expect(self!.private?.recentXp).toEqual([]); // the badge's coin-only bonus isn't listed while coins are hidden

    // Her quiz scores could be read from the list of recent XP, so the advisor only gets the totals.
    expect((await getProfileView(admin, "maya_r"))?.private).toMatchObject({ stats: { xp: 120 }, recentXp: null });
    expect((await getProfileView(leader, "maya_r"))?.private).toBeNull();
  });

  it("accepts @-prefixed or capitalized usernames and rejects unknown or invalid ones", async () => {
    const { classmate } = await setup();
    expect((await getProfileView(classmate, "%40Maya_R"))?.profile.username).toBe("maya_r");
    expect(await getProfileView(classmate, "nobody_here")).toBeNull();
    expect(await getProfileView(classmate, "../admin")).toBeNull();
  });

  it("hides paused accounts from members but not from admins", async () => {
    const { classmate, admin } = await setup();
    await createTestUser(t.db, { username: "paused_pat", banned: true });
    expect(await getProfileView(classmate, "paused_pat")).toBeNull();
    expect((await getProfileView(admin, "paused_pat"))?.profile.paused).toBe(true);
  });
});

describe("listNotificationsPage", () => {
  it("pages newest-first without skipping notifications that share a timestamp", async () => {
    const user = await createTestUser(t.db);
    const same = new Date("2027-01-05T19:00:00Z");
    await t.db.insert(notifications).values(
      Array.from({ length: 23 }, (_, i) => ({
        userId: user.id,
        type: "test",
        title: `Note ${i}`,
        // Eight share one instant (like several notifications written in one transaction).
        createdAt: i < 8 ? same : new Date(same.getTime() - (i + 1) * 60_000),
      })),
    );
    const seen: string[] = [];
    let before: string | null = null;
    let pages = 0;
    do {
      const page = await listNotificationsPage(user.id, { before, limit: 5 });
      seen.push(...page.items.map((n) => n.id));
      before = page.nextCursor;
      pages += 1;
    } while (before && pages < 10);
    expect(pages).toBe(5);
    expect(new Set(seen).size).toBe(23);
    const all = await t.db.select({ id: notifications.id }).from(notifications).where(eq(notifications.userId, user.id));
    expect(new Set(seen)).toEqual(new Set(all.map((n) => n.id)));
  });

  it("filters unread, counts unread, and ignores other members' cursors", async () => {
    const user = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    await notify(user.id, { type: "a", title: "First" });
    await notify(user.id, { type: "b", title: "Second" });
    await notify(other.id, { type: "c", title: "Not yours" });
    const [first] = await t.db.select().from(notifications).where(eq(notifications.title, "First"));
    await t.db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, first.id));

    const unread = await listNotificationsPage(user.id, { filter: "unread" });
    expect(unread.items.map((n) => n.title)).toEqual(["Second"]);
    expect(unread.unreadCount).toBe(1);
    expect((await listNotificationsPage(user.id)).items).toHaveLength(2);

    const [foreign] = await t.db.select().from(notifications).where(eq(notifications.userId, other.id));
    expect((await listNotificationsPage(user.id, { before: foreign.id })).items).toEqual([]);
  });
});

describe("getHubDashboard", () => {
  it("offers the daily check-in until it's claimed, and never to guests", async () => {
    const member = await createTestUser(t.db);
    const guest = await createTestUser(t.db, { role: "guest" });
    const now = new Date("2027-01-05T18:00:00Z");
    expect((await getHubDashboard(member, { now })).canClaimDaily).toBe(true);
    await claimDailyVisit(member, { now });
    const after = await getHubDashboard(member, { now });
    expect(after.canClaimDaily).toBe(false);
    expect(after.stats).toMatchObject({ xp: 5, coins: 5, weeklyStreak: 1 });
    expect((await getHubDashboard(member, { now: new Date("2027-01-06T18:00:00Z") })).canClaimDaily).toBe(true);
    expect((await getHubDashboard(guest, { now })).canClaimDaily).toBe(false);
  });

  it("returns badges newest first and the three latest notifications", async () => {
    const member = await createTestUser(t.db);
    await awardBadge(member.id, "welcome");
    await award(member.id, { xp: 1000 }, "admin_grant", { dailyCap: null }); // reaches level 5 → "level-5" badge
    for (let i = 0; i < 6; i++) await notify(member.id, { type: "test", title: `Extra ${i}` });
    const data = await getHubDashboard(member);
    expect(data.badges.map((b) => b.badge.id)).toEqual(["level-5", "welcome"]);
    expect(data.notifications).toHaveLength(3);
    expect(data.unreadCount).toBeGreaterThanOrEqual(8);
  });
});

describe("getTaglineMeeting", () => {
  const now = new Date("2027-01-05T18:00:00Z"); // 10:00 on a club day (club time)
  const addMeeting = (date: string, values: Partial<typeof meetingsMeetings.$inferInsert> = {}) =>
    t.db.insert(meetingsMeetings).values({
      date,
      kind: "regular",
      status: "scheduled",
      title: "Club meeting",
      location: "Room 214",
      startsAt: clubDateTime(date, "16:20"),
      endsAt: clubDateTime(date, "17:20"),
      ...values,
    });

  it("uses the club schedule until the meetings table has rows", async () => {
    expect(await getTaglineMeeting(now)).toMatchObject({ status: "today", start: clubDateTime("2027-01-05", "16:20") });
  });

  it("doesn't announce a cancelled club day, and announces special meetings", async () => {
    await addMeeting("2027-01-05", { status: "cancelled" });
    await addMeeting("2027-01-07", { kind: "special", startsAt: clubDateTime("2027-01-07", "15:00"), endsAt: clubDateTime("2027-01-07", "16:00") });
    expect(await getTaglineMeeting(now)).toEqual({ status: "upcoming", start: clubDateTime("2027-01-07", "15:00") });
    expect(hubTagline(now, await getTaglineMeeting(now))).not.toMatch(/Club meets today/);

    const special = new Date("2027-01-07T18:00:00Z");
    expect(hubTagline(special, await getTaglineMeeting(special))).toBe("Club meets today at 3:00 PM — see you there!");
    expect(await getTaglineMeeting(new Date("2027-01-07T23:30:00Z"))).toMatchObject({ status: "live" });
    expect(await getTaglineMeeting(new Date("2027-01-08T01:00:00Z"))).toBeNull();
  });
});

describe("getAchievements", () => {
  it("returns the member's own merged XP history", async () => {
    const member = await createTestUser(t.db);
    await claimDailyVisit(member);
    await awardBadge(member.id, "welcome");
    const data = await getAchievements(member);
    expect(data.history.map((e) => [e.reason, e.xp, e.coins])).toEqual([["daily_login", 5, 5]]);
    expect(data.historyTruncated).toBe(false);
    expect(data.badges).toHaveLength(1);
  });
});
