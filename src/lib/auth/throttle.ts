import "server-only";
import type { Database } from "@/db";
import { checkRateLimit, isLocalIp, recordRateLimitHit, resetRateLimit } from "@/lib/rate-limit";
import { USERNAME_MAX, USERNAME_MIN, USERNAME_PATTERN } from "./validation";

/**
 * Brute-force and abuse limits for sign-in and sign-up (used by `./actions`).
 *
 * - Only failures count. Successful sign-ins never use up budget, and a success clears the failure
 *   bucket for that username + IP.
 * - Hard blocks are keyed by (username + IP) and by IP — never by username alone, so nobody can lock
 *   the advisor out from somewhere else. Per username there is only a small, capped delay.
 * - A whole club joins from one school network (one NAT IP): sign-up only counts failed invite
 *   lookups, plus a generous cap on accounts created per IP. Validation errors never count.
 * - Local/unknown IPs (development, or a proxy that sets no X-Forwarded-For) skip the IP-keyed
 *   limits — every request would otherwise share one bucket.
 */
export const SIGN_IN_LIMITS = {
  /** Failed sign-ins for one username from one IP → hard block for the rest of the window. */
  userAndIp: { limit: 10, windowSec: 10 * 60 },
  /** Failed sign-ins from one IP across all usernames → hard block. */
  ip: { limit: 50, windowSec: 10 * 60 },
  /** Failed sign-ins for one username from anywhere → only a small delay, never a block. */
  userDelay: { windowSec: 10 * 60, freeFailures: 5, stepMs: 250, maxDelayMs: 3000 },
} as const;

export const SIGN_UP_LIMITS = {
  /** Unknown / expired / used-up / revoked invite codes tried from one IP. */
  badInvites: { limit: 20, windowSec: 60 * 60 },
  /** Accounts successfully created from one IP. */
  accounts: { limit: 60, windowSec: 60 * 60 },
} as const;

type DbOpts = { db?: Database };
type Attempt = { username: string; ip: string };

const COUNT_ONLY = Number.MAX_SAFE_INTEGER;

const keys = {
  pair: (username: string, ip: string) => `signin:fail:pair:${encodeURIComponent(username)}@${ip}`,
  ip: (ip: string) => `signin:fail:ip:${ip}`,
  user: (username: string) => `signin:fail:user:${encodeURIComponent(username)}`,
  badInvite: (ip: string) => `signup:badinvite:ip:${ip}`,
  account: (ip: string) => `signup:account:ip:${ip}`,
};

/** Usernames that can't exist don't get per-username buckets (keeps junk out of rate_limits). */
function isPlausibleUsername(username: string): boolean {
  return username.length >= USERNAME_MIN && username.length <= USERNAME_MAX && USERNAME_PATTERN.test(username);
}

/** Delay before checking a password, from recent failures for that username (any IP). */
export function signInDelayMs(failures: number): number {
  const { freeFailures, stepMs, maxDelayMs } = SIGN_IN_LIMITS.userDelay;
  return Math.min(maxDelayMs, Math.max(0, failures - freeFailures) * stepMs);
}

export type SignInGate = { ok: true; delayMs: number } | { ok: false; retryAfterSec: number };

/** Read-only: may this username try to sign in from this IP right now? (Counts nothing.) */
export async function checkSignIn({ username, ip }: Attempt, opts: DbOpts = {}): Promise<SignInGate> {
  const local = isLocalIp(ip);
  const plausible = isPlausibleUsername(username);
  const [pair, perIp, perUser] = await Promise.all([
    !local && plausible ? checkRateLimit(keys.pair(username, ip), SIGN_IN_LIMITS.userAndIp, opts) : null,
    !local ? checkRateLimit(keys.ip(ip), SIGN_IN_LIMITS.ip, opts) : null,
    plausible ? checkRateLimit(keys.user(username), { limit: COUNT_ONLY, windowSec: SIGN_IN_LIMITS.userDelay.windowSec }, opts) : null,
  ]);
  const blocked = [pair, perIp].filter((r) => r !== null && !r.ok);
  if (blocked.length) return { ok: false, retryAfterSec: Math.max(...blocked.map((r) => r!.retryAfterSec)) };
  return { ok: true, delayMs: signInDelayMs(perUser?.count ?? 0) };
}

/** Count a failed sign-in (wrong username or password). */
export async function recordSignInFailure({ username, ip }: Attempt, opts: DbOpts = {}): Promise<void> {
  const local = isLocalIp(ip);
  const plausible = isPlausibleUsername(username);
  await Promise.all([
    !local && plausible ? recordRateLimitHit(keys.pair(username, ip), SIGN_IN_LIMITS.userAndIp, opts) : null,
    !local ? recordRateLimitHit(keys.ip(ip), SIGN_IN_LIMITS.ip, opts) : null,
    plausible ? recordRateLimitHit(keys.user(username), { limit: COUNT_ONLY, windowSec: SIGN_IN_LIMITS.userDelay.windowSec }, opts) : null,
  ]);
}

/** A successful sign-in consumes nothing and clears the username + IP failure bucket. */
export async function recordSignInSuccess({ username, ip }: Attempt, opts: DbOpts = {}): Promise<void> {
  await resetRateLimit(keys.pair(username, ip), opts);
}

export type SignUpGate = { ok: true } | { ok: false; reason: "bad_invites" | "accounts"; retryAfterSec: number };

/** Read-only: may this IP try to sign up right now? (Counts nothing.) */
export async function checkSignUp(ip: string, opts: DbOpts = {}): Promise<SignUpGate> {
  if (isLocalIp(ip)) return { ok: true };
  const [badInvites, accounts] = await Promise.all([
    checkRateLimit(keys.badInvite(ip), SIGN_UP_LIMITS.badInvites, opts),
    checkRateLimit(keys.account(ip), SIGN_UP_LIMITS.accounts, opts),
  ]);
  if (!badInvites.ok) return { ok: false, reason: "bad_invites", retryAfterSec: badInvites.retryAfterSec };
  if (!accounts.ok) return { ok: false, reason: "accounts", retryAfterSec: accounts.retryAfterSec };
  return { ok: true };
}

/** Count an invite code that didn't work (unknown, expired, used up, or revoked). */
export async function recordFailedInviteLookup(ip: string, opts: DbOpts = {}): Promise<void> {
  if (!isLocalIp(ip)) await recordRateLimitHit(keys.badInvite(ip), SIGN_UP_LIMITS.badInvites, opts);
}

/** Count an account created from this IP. */
export async function recordSignUpSuccess(ip: string, opts: DbOpts = {}): Promise<void> {
  if (!isLocalIp(ip)) await recordRateLimitHit(keys.account(ip), SIGN_UP_LIMITS.accounts, opts);
}
