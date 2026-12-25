import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { account, invites, user, userStats } from "@/db/schema";
import { createAccount, consentFor } from "@/lib/auth/accounts";
import { createInvite, listInvites, revokeInvite } from "@/lib/auth/admin";
import { inviteProblem, redeemInvite } from "@/lib/auth/invites";
import { signUpSchema } from "@/lib/auth/validation";
import { rateLimit } from "@/lib/rate-limit";
import { setupTestDb } from "@/test/db";
import { createTestInvite, createTestUser } from "@/test/factories";

const t = setupTestDb();

describe("inviteProblem", () => {
  const now = new Date("2027-01-10T00:00:00Z");
  const base = { revokedAt: null, expiresAt: new Date("2027-02-01T00:00:00Z"), uses: 0, maxUses: 1 };
  it("explains why an invite can't be used", () => {
    expect(inviteProblem(base, now)).toBeNull();
    expect(inviteProblem(null, now)).toBe("not_found");
    expect(inviteProblem({ ...base, revokedAt: now }, now)).toBe("revoked");
    expect(inviteProblem({ ...base, expiresAt: new Date("2027-01-09T00:00:00Z") }, now)).toBe("expired");
    expect(inviteProblem({ ...base, uses: 1 }, now)).toBe("used_up");
    expect(inviteProblem({ ...base, expiresAt: null, uses: 4, maxUses: 5 }, now)).toBeNull();
  });
});

describe("redeemInvite", () => {
  it("consumes one use, accepting the code in any typed form", async () => {
    const invite = await createTestInvite(t.db, { code: "CIVIC-7KQ2-M9XP", maxUses: 2, role: "leader" });
    const result = await t.db.transaction((tx) => redeemInvite(tx, " civic 7kq2 m9xp "));
    expect(result.ok && result.invite.role).toBe("leader");
    const [row] = await t.db.select().from(invites).where(eq(invites.id, invite.id));
    expect(row.uses).toBe(1);
  });

  it("rejects unknown, revoked, expired and used-up codes without consuming them", async () => {
    await createTestInvite(t.db, { code: "CIVIC-AAAA-AAAA", revokedAt: new Date() });
    await createTestInvite(t.db, { code: "CIVIC-BBBB-BBBB", expiresAt: new Date(Date.now() - 1000) });
    await createTestInvite(t.db, { code: "CIVIC-CCCC-CCCC", uses: 1, maxUses: 1 });
    const problems = [];
    for (const code of ["CIVIC-ZZZZ-ZZZZ", "CIVIC-AAAA-AAAA", "CIVIC-BBBB-BBBB", "CIVIC-CCCC-CCCC"]) {
      const result = await t.db.transaction((tx) => redeemInvite(tx, code));
      problems.push(result.ok ? "ok" : result.problem);
    }
    expect(problems).toEqual(["not_found", "revoked", "expired", "used_up"]);
    const rows = await t.db.select({ uses: invites.uses }).from(invites);
    expect(rows.map((r) => r.uses).sort()).toEqual([0, 0, 1]);
  });

  it("rolls the use back when account creation fails in the same transaction", async () => {
    const invite = await createTestInvite(t.db);
    await expect(
      t.db.transaction(async (tx) => {
        const redeemed = await redeemInvite(tx, invite.code);
        expect(redeemed.ok).toBe(true);
        throw new Error("username taken");
      }),
    ).rejects.toThrow("username taken");
    const [row] = await t.db.select().from(invites).where(eq(invites.id, invite.id));
    expect(row.uses).toBe(0);
  });
});

describe("createAccount", () => {
  it("creates the user, a hashed credential account, and stats", async () => {
    const created = await createAccount({ username: "Maya_R", displayName: "Maya R.", password: "correct horse", role: "member", grade: 7, ageBand: "under13" });
    expect(created.username).toBe("maya_r");
    const [row] = await t.db.select().from(user).where(eq(user.id, created.id));
    expect(row).toMatchObject({ name: "Maya R.", role: "member", grade: 7, consentStatus: "pending", mustChangePassword: false });
    expect(row.email).toMatch(/@users\.civicvoices\.invalid$/);
    const [credential] = await t.db.select().from(account).where(eq(account.userId, created.id));
    expect(credential.providerId).toBe("credential");
    expect(credential.password).not.toContain("correct horse");
    expect(await t.db.select().from(userStats).where(eq(userStats.userId, created.id))).toHaveLength(1);
    expect(consentFor("teen")).toBe("not_required");
  });
});

describe("sign-up form validation", () => {
  const valid = {
    inviteCode: "CIVIC-7KQ2-M9XP",
    displayName: "  Maya   R. ",
    username: "Maya_R",
    password: "long enough",
    grade: "7",
    ageBand: "under13",
    agreeGuidelines: "on",
  };
  it("normalizes valid input", () => {
    const parsed = signUpSchema.parse(valid);
    expect(parsed).toMatchObject({ displayName: "Maya R.", username: "maya_r", grade: 7, ageBand: "under13" });
    // "Adult / alumni" (grade "") makes the account adult without the age question.
    expect(signUpSchema.parse({ ...valid, grade: "", ageBand: undefined })).toMatchObject({ grade: null, ageBand: "adult" });
  });
  it("rejects personal info in names, bad usernames, and missing answers", () => {
    const errors = (input: Record<string, unknown>) => Object.keys(signUpSchema.safeParse(input).error?.flatten().fieldErrors ?? {});
    // Everything that's missing at once, not the age only after the rest is right.
    expect(errors({ ...valid, displayName: "", ageBand: undefined, agreeGuidelines: undefined }).sort()).toEqual(["ageBand", "agreeGuidelines", "displayName"]);
    expect(errors({ ...valid, displayName: "maya@example.com" })).toContain("displayName");
    expect(errors({ ...valid, displayName: "Call 425 555 0123" })).toContain("displayName");
    expect(errors({ ...valid, username: "no spaces" })).toContain("username");
    expect(errors({ ...valid, username: "ab" })).toContain("username");
    expect(errors({ ...valid, agreeGuidelines: undefined })).toContain("agreeGuidelines");
    // An unchecked checkbox is simply absent from FormData.
    expect(errors(Object.fromEntries(Object.entries(valid).filter(([key]) => key !== "agreeGuidelines")))).toContain("agreeGuidelines");
    expect(errors({ ...valid, grade: "none" })).toContain("grade");
    expect(errors({ ...valid, grade: "5" })).toContain("grade");
    expect(errors({ ...valid, ageBand: undefined })).toContain("ageBand");
  });
});

describe("admin invite services", () => {
  it("creates, lists and revokes invites with audit-friendly views", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const invite = await createInvite(admin, { role: "leader", maxUses: 3, expiresInDays: 7, note: "Officers" });
    expect(invite).toMatchObject({ role: "leader", maxUses: 3, uses: 0, status: "active", note: "Officers" });
    await expect(createInvite(leader, {})).rejects.toThrow(/advisor/);
    await revokeInvite(admin, invite.id);
    expect(await listInvites(admin)).toHaveLength(0);
    expect((await listInvites(admin, { includeInactive: true }))[0].status).toBe("revoked");
  });
});

describe("rateLimit", () => {
  it("allows up to the limit within a window", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit("test:key", { limit: 3, windowSec: 60 }));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3].retryAfterSec).toBeGreaterThan(0);
    expect(results[0].remaining).toBe(2);
  });
});
