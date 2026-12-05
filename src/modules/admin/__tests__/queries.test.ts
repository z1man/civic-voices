import { eq } from "drizzle-orm";
import { create } from "qrcode";
import { describe, expect, it } from "vitest";
import { auditLog, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { createInvite, revokeInvite, setConsentStatus } from "@/lib/auth/admin";
import { setSetting } from "@/lib/settings";
import { setupTestDb } from "@/test/db";
import { createTestInvite, createTestUser } from "@/test/factories";
import { qrMatrix } from "../qr";
import {
  countActiveInvites,
  getAdminOverview,
  getInviteById,
  getMemberSummary,
  getSettingChanges,
  listAuditEntries,
  lookupUsers,
} from "../queries";

const t = setupTestDb();

describe("member summary", () => {
  it("counts roles, consent, paused and new members (advisor only)", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    await createTestUser(t.db, { ageBand: "under13" });
    await createTestUser(t.db, { role: "guest" });
    await createTestUser(t.db, { banned: true });
    const pauseEnded = await createTestUser(t.db);
    await t.db.update(user).set({ banned: true, banExpires: new Date(Date.now() - 60_000) }).where(eq(user.id, pauseEnded.id));

    const summary = await getMemberSummary(admin);
    expect(summary).toMatchObject({ total: 6, consentPending: 1, paused: 1, newThisWeek: 6 });
    expect(summary.byRole).toEqual({ admin: 1, leader: 1, member: 3, alumni: 0, guest: 1 });
    await expect(getMemberSummary(leader)).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("invites", () => {
  it("counts only invites that can still be redeemed", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    await createTestInvite(t.db);
    await createTestInvite(t.db, { expiresAt: null, maxUses: 30, uses: 3 });
    await createTestInvite(t.db, { revokedAt: new Date() });
    await createTestInvite(t.db, { expiresAt: new Date(Date.now() - 1000) });
    await createTestInvite(t.db, { maxUses: 1, uses: 1 });
    expect(await countActiveInvites(admin)).toBe(2);
  });

  it("loads one invite for the printable card, with its status", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Ms. L" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const invite = await createInvite(admin, { maxUses: 5, expiresInDays: 7, note: "Spring cohort" });

    const loaded = await getInviteById(admin, invite.id);
    expect(loaded).toMatchObject({ code: invite.code, maxUses: 5, status: "active", note: "Spring cohort", createdBy: { displayName: "Ms. L" } });
    await revokeInvite(admin, invite.id);
    expect((await getInviteById(admin, invite.id))?.status).toBe("revoked");
    expect(await getInviteById(admin, "missing")).toBeNull();
    await expect(getInviteById(leader, invite.id)).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("overview", () => {
  it("shows leaders only the moderation side", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    await setSetting("registrationOpen", false, admin.id);

    const forLeader = await getAdminOverview(leader);
    expect(forLeader.moderation).toMatchObject({ openReports: 0, queue: { total: 0 } });
    expect(forLeader).toMatchObject({ members: null, activeInvites: null, settings: null });

    const forAdmin = await getAdminOverview(admin);
    expect(forAdmin.members?.total).toBe(2);
    expect(forAdmin.activeInvites).toBe(0);
    expect(forAdmin.settings).toEqual({ registrationOpen: false, premoderation: true, hasAnnouncement: false });
  });
});

describe("lookupUsers", () => {
  it("returns public basics only, for moderators", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db, { displayName: "Maya R.", username: "maya_r" });
    const found = await lookupUsers(leader, [member.id, member.id, "missing"]);
    expect(Object.keys(found)).toEqual([member.id]);
    expect(found[member.id]).toEqual({ id: member.id, username: "maya_r", displayName: "Maya R.", role: "member", avatar: member.avatar, banned: false });
    expect(JSON.stringify(found)).not.toContain("@users.civicvoices.invalid");
    await expect(lookupUsers(member, [member.id])).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("audit entries", () => {
  it("describes entries with current names, masks invite codes, and pages with `before`", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Ms. L" });
    const kid = await createTestUser(t.db, { username: "kid_a", ageBand: "under13" });
    const invite = await createInvite(admin, { maxUses: 1 });
    // Keep the two entries in different milliseconds so the `before` cursor is deterministic.
    await t.db.update(auditLog).set({ createdAt: new Date(Date.now() - 60_000) }).where(eq(auditLog.action, "invite.created"));
    await setConsentStatus(admin, kid.id, "granted");
    await t.db.update(user).set({ username: "kid_b" }).where(eq(user.id, kid.id));

    const first = await listAuditEntries(admin, {}, { limit: 1 });
    expect(first.hasMore).toBe(true);
    expect(first.rows[0]).toMatchObject({
      action: "user.consent_changed",
      actor: { displayName: "Ms. L" },
      targetUser: { username: "kid_b" },
      description: { summary: "Confirmed parent consent for @kid_b" },
    });

    const older = await listAuditEntries(admin, { before: first.rows[0].createdAt }, { limit: 5 });
    expect(older.hasMore).toBe(false);
    expect(older.rows.map((row) => row.action)).toEqual(["invite.created"]);
    expect(JSON.stringify(older.rows)).not.toContain(invite.code);
    expect(older.rows[0].description.summary).toContain(invite.code.slice(0, 10));

    const leader = await createTestUser(t.db, { role: "leader" });
    await expect(listAuditEntries(leader, {})).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("settings changes", () => {
  it("reports who last changed each setting", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Ms. L" });
    await setSetting("premoderation", false, admin.id);
    const changes = await getSettingChanges(admin);
    expect(changes.premoderation).toMatchObject({ updatedBy: "Ms. L" });
    expect(changes.premoderation.updatedAt).toBeInstanceOf(Date);
  });
});

describe("qrMatrix", () => {
  it("encodes every dark module of the QR code in the SVG path", () => {
    const url = "https://civicvoices.org/signup?code=CIVIC-7KQ2-M9XP";
    const { size, path } = qrMatrix(url);
    const expected = create(url, { errorCorrectionLevel: "M" }).modules;
    expect(size).toBe(expected.size);
    const painted = [...path.matchAll(/h(\d+)v1/g)].reduce((sum, match) => sum + Number(match[1]), 0);
    expect(painted).toBe(expected.data.reduce((sum, bit) => sum + (bit ? 1 : 0), 0));
  });
});
