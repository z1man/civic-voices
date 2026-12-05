/**
 * Test data factories. Fast: users are inserted directly (no password hashing) unless you pass a
 * `password`, in which case a real Better Auth credential account is created.
 */
import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { account, invites, siteSettings, user, userStats } from "@/db/schema";
import { hashUserPassword, placeholderEmail } from "@/lib/auth/accounts";
import { toSessionUser } from "@/lib/auth/session-user";
import { DEFAULT_AVATAR, type AgeBand, type AvatarConfig, type ConsentStatus, type Role, type SessionUser } from "@/lib/auth/types";
import { inviteCode } from "@/lib/codes";
import type { SiteSettings } from "@/lib/settings";

let counter = 0;

export type TestUserOptions = {
  role?: Role;
  username?: string;
  displayName?: string;
  /** When set, also creates a credential account with this password (slower: scrypt). */
  password?: string;
  grade?: number | null;
  ageBand?: AgeBand;
  consentStatus?: ConsentStatus;
  avatar?: AvatarConfig;
  banned?: boolean;
  mustChangePassword?: boolean;
  /** Starting balances (creates the user_stats row either way). */
  xp?: number;
  coins?: number;
  leaderboardOptIn?: boolean;
};

/** Insert a user (+ user_stats) and return it as a `SessionUser` for calling services. */
export async function createTestUser(db: Database, opts: TestUserOptions = {}): Promise<SessionUser> {
  counter += 1;
  const id = crypto.randomUUID();
  const role = opts.role ?? "member";
  const username = opts.username ?? `${role}_${counter}_${id.slice(0, 4)}`;
  const ageBand = opts.ageBand ?? (role === "admin" || role === "guest" ? "adult" : "teen");
  const [row] = await db
    .insert(user)
    .values({
      id,
      name: opts.displayName ?? `Test ${role} ${counter}`,
      email: placeholderEmail(),
      username,
      displayUsername: username,
      role,
      grade: opts.grade === undefined ? (ageBand === "adult" ? null : 8) : opts.grade,
      ageBand,
      consentStatus: opts.consentStatus ?? (ageBand === "under13" ? "pending" : "not_required"),
      avatar: opts.avatar ?? DEFAULT_AVATAR,
      banned: opts.banned ?? false,
      mustChangePassword: opts.mustChangePassword ?? false,
    })
    .returning();
  await db.insert(userStats).values({
    userId: id,
    xp: opts.xp ?? 0,
    coins: opts.coins ?? 0,
    leaderboardOptIn: opts.leaderboardOptIn ?? false,
  });
  if (opts.password) {
    await db.insert(account).values({
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashUserPassword(opts.password),
    });
  }
  return toSessionUser(row);
}

/** Insert an invite (defaults: member, 1 use, expires in 30 days). */
export async function createTestInvite(
  db: Database,
  opts: Partial<Pick<typeof invites.$inferInsert, "role" | "maxUses" | "uses" | "expiresAt" | "revokedAt" | "note" | "createdBy">> & { code?: string } = {},
) {
  const [row] = await db
    .insert(invites)
    .values({
      code: opts.code ?? inviteCode(),
      role: opts.role ?? "member",
      maxUses: opts.maxUses ?? 1,
      uses: opts.uses ?? 0,
      expiresAt: opts.expiresAt === undefined ? new Date(Date.now() + 30 * 86_400_000) : opts.expiresAt,
      revokedAt: opts.revokedAt ?? null,
      note: opts.note ?? null,
      createdBy: opts.createdBy ?? null,
    })
    .returning();
  return row;
}

/** Store a site setting directly (bypasses validation/audit). */
export async function setTestSetting<K extends keyof SiteSettings>(db: Database, key: K, value: SiteSettings[K]): Promise<void> {
  await db
    .insert(siteSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value } });
}

/** Re-read a user's stats row (or undefined). */
export async function getTestStats(db: Database, userId: string) {
  const [row] = await db.select().from(userStats).where(eq(userStats.userId, userId)).limit(1);
  return row;
}
