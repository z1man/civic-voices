import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db as defaultDb, type Database } from "@/db";
import { rateLimits } from "@/db/schema";

export type RateLimitResult = {
  ok: boolean;
  /** Seconds until the window resets (0 when ok). */
  retryAfterSec: number;
  /** Requests left in the current window. */
  remaining: number;
};

/**
 * DB-backed fixed-window rate limit (works across replicas). Counts this call, then reports whether
 * it is within `limit` for the current `windowSec` window.
 *
 * Use namespaced keys, e.g. `forum:post:${user.id}` or `signup:ip:${await clientIp()}`.
 *
 * ```ts
 * const rl = await rateLimit(`forum:post:${user.id}`, { limit: 5, windowSec: 60 });
 * if (!rl.ok) return fail(`You're posting fast — try again in ${rl.retryAfterSec}s.`);
 * ```
 */
export async function rateLimit(
  key: string,
  opts: { limit: number; windowSec: number },
  dbOpts: { db?: Database } = {},
): Promise<RateLimitResult> {
  const database = dbOpts.db ?? defaultDb;
  const windowSec = Math.max(1, Math.floor(opts.windowSec));
  const expired = sql`${rateLimits.windowStart} <= now() - make_interval(secs => ${windowSec})`;
  const [row] = await database
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: sql`now()` })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning({
      count: rateLimits.count,
      retryAfter: sql<number>`greatest(0, ceil(extract(epoch from (${rateLimits.windowStart} + make_interval(secs => ${windowSec}) - now()))))::int`,
    });

  // Opportunistic cleanup of stale counters (~1% of calls).
  if (Math.random() < 0.01) {
    database
      .delete(rateLimits)
      .where(sql`${rateLimits.windowStart} < now() - interval '2 days'`)
      .catch(() => {});
  }

  const ok = row.count <= opts.limit;
  return { ok, retryAfterSec: ok ? 0 : Math.max(1, Number(row.retryAfter)), remaining: Math.max(0, opts.limit - row.count) };
}

/** Clear a counter (e.g. after a successful sign-in). */
export async function resetRateLimit(key: string, dbOpts: { db?: Database } = {}): Promise<void> {
  const database = dbOpts.db ?? defaultDb;
  await database.delete(rateLimits).where(sql`${rateLimits.key} = ${key}`);
}

/**
 * Read-only check: would another event fit? Unlike `rateLimit`, this does NOT count anything — pair
 * it with `recordRateLimitHit` to count only certain outcomes (e.g. failed sign-ins).
 * `ok` is false once `limit` events were recorded in the current window.
 */
export async function checkRateLimit(
  key: string,
  opts: { limit: number; windowSec: number },
  dbOpts: { db?: Database } = {},
): Promise<RateLimitResult & { count: number }> {
  const database = dbOpts.db ?? defaultDb;
  const windowSec = Math.max(1, Math.floor(opts.windowSec));
  const [row] = await database
    .select({
      count: rateLimits.count,
      active: sql<boolean>`${rateLimits.windowStart} > now() - make_interval(secs => ${windowSec})`,
      retryAfter: sql<number>`greatest(0, ceil(extract(epoch from (${rateLimits.windowStart} + make_interval(secs => ${windowSec}) - now()))))::int`,
    })
    .from(rateLimits)
    .where(sql`${rateLimits.key} = ${key}`)
    .limit(1);
  const count = row?.active ? row.count : 0;
  const ok = count < opts.limit;
  return { ok, count, retryAfterSec: ok ? 0 : Math.max(1, Number(row?.retryAfter ?? 1)), remaining: Math.max(0, opts.limit - count) };
}

/**
 * Count one event (e.g. a failed attempt) and return the updated status — same counter as
 * `rateLimit`, named for the "check first, count only failures" pattern:
 *
 * ```ts
 * if (!(await checkRateLimit(key, opts)).ok) return fail("Too many tries…");
 * const succeeded = await attempt();
 * if (!succeeded) await recordRateLimitHit(key, opts);
 * ```
 */
export async function recordRateLimitHit(
  key: string,
  opts: { limit: number; windowSec: number },
  dbOpts: { db?: Database } = {},
): Promise<RateLimitResult> {
  return rateLimit(key, opts, dbOpts);
}

/**
 * Best-effort client IP from proxy headers. Uses the right-most `x-forwarded-for` entry (the one
 * added by our own ingress, which clients cannot spoof), then `x-real-ip`. Returns "unknown" when
 * absent (e.g. local dev without a proxy).
 */
export function clientIpFrom(h: Headers): string {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return h.get("x-real-ip")?.trim() || "unknown";
}

/** Client IP for the current request (Server Components / Actions / Route Handlers). */
export async function clientIp(): Promise<string> {
  return clientIpFrom(await headers());
}

/**
 * True for loopback or unknown addresses (local development, where every agent/tab shares one IP).
 * IP-based limits should be skipped for these; per-user limits still apply.
 */
export function isLocalIp(ip: string): boolean {
  return ip === "unknown" || ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1" || ip === "localhost";
}

/**
 * Rate-limit by client IP (skipped for local/unknown IPs — see `isLocalIp`).
 * `scope` namespaces the key, e.g. `rateLimitIp("signup", { limit: 10, windowSec: 3600 })`.
 */
export async function rateLimitIp(scope: string, opts: { limit: number; windowSec: number }, dbOpts: { db?: Database } = {}): Promise<RateLimitResult> {
  const ip = await clientIp();
  if (isLocalIp(ip)) return { ok: true, retryAfterSec: 0, remaining: opts.limit };
  return rateLimit(`${scope}:ip:${ip}`, opts, dbOpts);
}
