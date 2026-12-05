import "server-only";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { account, user, userStats } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { checkText } from "@/lib/moderation/filter";
import { DEFAULT_AVATAR, type AgeBand, type AvatarConfig, type ConsentStatus, type Role, type SessionUser } from "./types";
import { avatarSchema, displayNameSchema } from "./validation";

/** Accounts need an email for Better Auth; we store an undeliverable placeholder and never show it. */
export const PLACEHOLDER_EMAIL_DOMAIN = "users.civicvoices.invalid";

export function placeholderEmail(): string {
  return `${crypto.randomUUID()}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

/** Under-13 accounts need advisor-confirmed parental consent before posting. */
export function consentFor(ageBand: AgeBand): ConsentStatus {
  return ageBand === "under13" ? "pending" : "not_required";
}

/**
 * Hash a password exactly like Better Auth does (scrypt via `better-auth/crypto`), so accounts we
 * create can sign in through Better Auth. If a custom `emailAndPassword.password.hash` is ever
 * configured in `./auth`, update this too.
 */
export function hashUserPassword(password: string): Promise<string> {
  return hashPassword(password);
}

export type NewAccount = {
  /** Lowercased automatically. Must already be validated (see `usernameSchema`). */
  username: string;
  displayName: string;
  password: string;
  role: Role;
  grade?: number | null;
  ageBand: AgeBand;
  /** Defaults to `consentFor(ageBand)`. */
  consentStatus?: ConsentStatus;
  avatar?: AvatarConfig;
  mustChangePassword?: boolean;
};

/**
 * Create a user, their Better Auth credential account and their `user_stats` row in one transaction
 * (nested as a savepoint when `db` is already a transaction). Does not check invites or reserved
 * names — callers do (see `signUpWithInviteAction`, `scripts/seed.ts`, `createTestUser`).
 *
 * @throws the database unique-violation error if the username is taken.
 */
export async function createAccount(
  input: NewAccount,
  opts: { db?: Database; passwordHash?: string } = {},
): Promise<{ id: string; username: string }> {
  const database = opts.db ?? defaultDb;
  // Hash before opening the transaction: scrypt is deliberately slow (callers holding locks can
  // pre-hash with `hashUserPassword` and pass `passwordHash`).
  const passwordHash = opts.passwordHash ?? (await hashUserPassword(input.password));
  const id = crypto.randomUUID();
  const username = input.username.trim().toLowerCase();
  await database.transaction(async (tx) => {
    await tx.insert(user).values({
      id,
      name: input.displayName.trim(),
      email: placeholderEmail(),
      emailVerified: false,
      username,
      displayUsername: username,
      role: input.role,
      grade: input.grade ?? null,
      ageBand: input.ageBand,
      consentStatus: input.consentStatus ?? consentFor(input.ageBand),
      avatar: input.avatar ?? DEFAULT_AVATAR,
      mustChangePassword: input.mustChangePassword ?? false,
    });
    await tx.insert(account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: passwordHash,
    });
    await tx.insert(userStats).values({ userId: id }).onConflictDoNothing();
  });
  return { id, username };
}

/** Replace a user's password (creating the credential account if missing). Does not touch sessions. */
export async function setUserPassword(userId: string, password: string, opts: { db?: Database } = {}): Promise<void> {
  const database = opts.db ?? defaultDb;
  const passwordHash = await hashUserPassword(password);
  const updated = await database
    .update(account)
    .set({ password: passwordHash })
    .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
    .returning({ id: account.id });
  if (updated.length === 0) {
    await database.insert(account).values({ accountId: userId, providerId: "credential", userId, password: passwordHash });
  }
}

/** True if the (lowercased) username already exists. */
export async function isUsernameTaken(username: string, opts: { db?: Database } = {}): Promise<boolean> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username.trim().toLowerCase()))
    .limit(1);
  return rows.length > 0;
}

/**
 * Throws a `UserFacingError` if a display name or username contains profanity or personal info.
 * (Format rules live in the zod schemas in `./validation`.)
 */
export function assertCleanName(value: string, what: "display name" | "username"): void {
  const check = checkText(value.replace(/_/g, " "));
  if (!check.ok) {
    throw new UserFacingError(`Please choose a different ${what} — keep it friendly and free of personal info.`);
  }
}

/**
 * Self-service profile update for the signed-in member (display name and/or generated avatar).
 * Validates, filters profanity/personal info, and returns the saved values.
 */
export async function updateOwnProfile(
  actor: Pick<SessionUser, "id" | "banned">,
  patch: { displayName?: string; avatar?: AvatarConfig },
  opts: { db?: Database } = {},
): Promise<{ displayName?: string; avatar?: AvatarConfig }> {
  if (actor.banned) throw new UserFacingError("Your account can't make changes right now.");
  const database = opts.db ?? defaultDb;
  const values: { name?: string; avatar?: AvatarConfig } = {};
  if (patch.displayName !== undefined) {
    const parsed = displayNameSchema.safeParse(patch.displayName);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check your display name.");
    assertCleanName(parsed.data, "display name");
    values.name = parsed.data;
  }
  if (patch.avatar !== undefined) {
    const parsed = avatarSchema.safeParse(patch.avatar);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please pick an avatar.");
    values.avatar = parsed.data;
  }
  if (values.name === undefined && values.avatar === undefined) return {};
  await database.update(user).set(values).where(eq(user.id, actor.id));
  return { displayName: values.name, avatar: values.avatar };
}
