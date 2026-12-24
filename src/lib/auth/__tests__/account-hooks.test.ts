import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { user } from "@/db/schema";
import type { AccountHook } from "@/lib/auth/account-hooks";
import { banUser, deleteUser, setConsentStatus, setUserRole, unbanUser } from "@/lib/auth/admin";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";

const { calls, hooks } = vi.hoisted(() => ({ calls: [] as string[], hooks: [] as AccountHook[] }));
vi.mock("@/modules/account-hooks", () => ({ ACCOUNT_HOOKS: hooks }));

const t = setupTestDb();
const accountOf = async (id: string) => (await t.db.select({ role: user.role, banned: user.banned }).from(user).where(eq(user.id, id)))[0];

beforeEach(() => {
  calls.length = 0;
  hooks.length = 0;
  hooks.push(
    { module: "broken", changed: async () => Promise.reject(new Error("boom")), deleting: async () => Promise.reject(new Error("boom")) },
    {
      module: "events",
      changed: async ({ userId }) => void calls.push(`changed ${JSON.stringify(await accountOf(userId))}`),
      deleting: async ({ userId }) => {
        calls.push(`deleting ${(await accountOf(userId))?.role}`);
        return async () => void calls.push(`deleted ${await accountOf(userId)}`);
      },
    },
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("account hooks", () => {
  it("tells the modules about a new role, withdrawn consent, a pause and its end, after the change is saved", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    await setUserRole(admin, member.id, "alumni");
    await setConsentStatus(admin, member.id, "pending");
    await banUser(admin, member.id, { reason: "Asked for a break" });
    await unbanUser(admin, member.id);
    expect(calls).toEqual(['changed {"role":"alumni","banned":false}', 'changed {"role":"alumni","banned":false}', 'changed {"role":"alumni","banned":true}', 'changed {"role":"alumni","banned":false}']);
  });

  it("lets a module look at an account before it is deleted and act afterwards, even when another module fails", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    await deleteUser(admin, member.id);
    expect(calls).toEqual(["deleting member", "deleted undefined"]);
    expect(console.error).toHaveBeenCalledOnce();
  });
});
