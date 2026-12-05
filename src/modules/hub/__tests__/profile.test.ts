import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, ledger, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { setupTestDb } from "@/test/db";
import { createTestUser, getTestStats } from "@/test/factories";
import { claimDailyVisit, ProfileInputError, saveProfile, setLeaderboardPreference, UNFRIENDLY_NAME_MESSAGE } from "../profile";

const t = setupTestDb();

async function row(id: string) {
  const [found] = await t.db.select({ name: user.name, avatar: user.avatar }).from(user).where(eq(user.id, id));
  return found;
}

describe("saveProfile", () => {
  it("updates the name and avatar, and audits the display-name change", async () => {
    const maya = await createTestUser(t.db, { displayName: "Maya R." });
    const result = await saveProfile(maya, { displayName: "  Maya   Rose R. ", avatar: { emoji: "otter", color: "sky" } });
    expect(result).toEqual({ displayName: "Maya Rose R.", avatar: { emoji: "otter", color: "sky" }, changed: { displayName: true, avatar: true } });
    expect(await row(maya.id)).toEqual({ name: "Maya Rose R.", avatar: { emoji: "otter", color: "sky" } });

    const entries = await t.db.select().from(auditLog);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ actorId: maya.id, action: "user.profile_updated", targetType: "user", targetId: maya.id });
    expect(entries[0].meta).toMatchObject({ self: true, name: "Maya Rose R.", previousName: "Maya R.", username: maya.username });
  });

  it("doesn't audit avatar-only changes and doesn't write when nothing changed", async () => {
    const leo = await createTestUser(t.db, { displayName: "Leo K." });
    const avatarOnly = await saveProfile(leo, { displayName: "Leo K.", avatar: { emoji: "owl", color: "grape" } });
    expect(avatarOnly.changed).toEqual({ displayName: false, avatar: true });
    const unchanged = await saveProfile(leo, { displayName: "Leo K.", avatar: { emoji: "owl", color: "grape" } });
    expect(unchanged.changed).toEqual({ displayName: false, avatar: false });
    expect(await t.db.select().from(auditLog)).toHaveLength(0);
    expect((await row(leo.id)).avatar).toEqual({ emoji: "owl", color: "grape" });
  });

  it("applies the sign-up rules to display names and only allows avatar animals", async () => {
    const ava = await createTestUser(t.db, { displayName: "Ava T." });
    const attempt = (displayName: string, avatar = { emoji: "fox", color: "teal" }) => saveProfile(ava, { displayName, avatar });

    await expect(attempt("ava@example.com")).rejects.toMatchObject({ field: "displayName", message: "Please don't include an email address." });
    await expect(attempt("A")).rejects.toBeInstanceOf(ProfileInputError);
    await expect(attempt("Call 425-555-0123")).rejects.toMatchObject({ field: "displayName" });
    await expect(attempt("Stfu Squad")).rejects.toMatchObject({ field: "displayName", message: UNFRIENDLY_NAME_MESSAGE });
    await expect(attempt("Ava T.", { emoji: "carrot", color: "teal" })).rejects.toMatchObject({ field: "avatar" });
    await expect(attempt("Ava T.", { emoji: "fox", color: "neon" })).rejects.toMatchObject({ field: "avatar" });
    expect((await row(ava.id)).name).toBe("Ava T.");
  });

  it("refuses paused accounts", async () => {
    const paused = await createTestUser(t.db, { banned: true });
    await expect(saveProfile(paused, { displayName: "New Name", avatar: { emoji: "fox", color: "teal" } })).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("setLeaderboardPreference", () => {
  it("stores the opt-in for members and refuses guests", async () => {
    const member = await createTestUser(t.db);
    expect(await setLeaderboardPreference(member, true)).toEqual({ optIn: true });
    expect((await getTestStats(t.db, member.id))?.leaderboardOptIn).toBe(true);
    await setLeaderboardPreference(member, false);
    expect((await getTestStats(t.db, member.id))?.leaderboardOptIn).toBe(false);

    const guest = await createTestUser(t.db, { role: "guest" });
    await expect(setLeaderboardPreference(guest, true)).rejects.toBeInstanceOf(UserFacingError);
    expect((await getTestStats(t.db, guest.id))?.leaderboardOptIn).toBe(false);
  });
});

describe("claimDailyVisit", () => {
  it("rewards the first hub visit of each club day once", async () => {
    const member = await createTestUser(t.db);
    const tuesday = new Date("2027-01-05T18:00:00Z");
    expect(await claimDailyVisit(member, { now: tuesday })).toMatchObject({ xp: 5, coins: 5 });
    expect(await claimDailyVisit(member, { now: new Date("2027-01-06T07:00:00Z") })).toMatchObject({ xp: 0, coins: 0 }); // 11 PM same club day
    expect(await claimDailyVisit(member, { now: new Date("2027-01-06T18:00:00Z") })).toMatchObject({ xp: 5, coins: 5 });

    const rows = await t.db.select().from(ledger).where(eq(ledger.userId, member.id));
    expect(rows.map((r) => r.refId).sort()).toEqual(["2027-01-05", "2027-01-05", "2027-01-06", "2027-01-06"]);
    expect(await getTestStats(t.db, member.id)).toMatchObject({ xp: 10, coins: 10, weeklyStreak: 1, lastActiveWeek: "2027-W01" });
  });

  it("gives guests nothing", async () => {
    const guest = await createTestUser(t.db, { role: "guest" });
    expect(await claimDailyVisit(guest)).toMatchObject({ xp: 0, coins: 0 });
    expect(await t.db.select().from(ledger)).toHaveLength(0);
  });
});
