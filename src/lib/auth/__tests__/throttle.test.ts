import { describe, expect, it } from "vitest";
import {
  SIGN_IN_LIMITS,
  SIGN_UP_LIMITS,
  checkSignIn,
  checkSignUp,
  recordFailedInviteLookup,
  recordSignInFailure,
  recordSignInSuccess,
  recordSignUpSuccess,
  signInDelayMs,
} from "@/lib/auth/throttle";
import { checkRateLimit, recordRateLimitHit } from "@/lib/rate-limit";
import { setupTestDb } from "@/test/db";

const t = setupTestDb();

const SCHOOL = "203.0.113.5";
const HOME = "198.51.100.7";

async function failSignIn(username: string, ip: string, times: number) {
  for (let i = 0; i < times; i++) await recordSignInFailure({ username, ip }, { db: t.db });
}

async function repeat(times: number, fn: (i: number) => Promise<unknown>) {
  for (let i = 0; i < times; i++) await fn(i);
}

describe("checkRateLimit / recordRateLimitHit", () => {
  it("checks without counting, and blocks once `limit` events are recorded", async () => {
    const opts = { limit: 3, windowSec: 60 };
    await repeat(5, () => checkRateLimit("test:key", opts, { db: t.db }));
    expect(await checkRateLimit("test:key", opts, { db: t.db })).toMatchObject({ ok: true, count: 0, remaining: 3 });

    await repeat(2, () => recordRateLimitHit("test:key", opts, { db: t.db }));
    expect(await checkRateLimit("test:key", opts, { db: t.db })).toMatchObject({ ok: true, count: 2, remaining: 1 });

    await recordRateLimitHit("test:key", opts, { db: t.db });
    const blocked = await checkRateLimit("test:key", opts, { db: t.db });
    expect(blocked).toMatchObject({ ok: false, count: 3, remaining: 0 });
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});

describe("sign-in throttling", () => {
  const { userAndIp, ip: perIp, userDelay } = SIGN_IN_LIMITS;

  it("locks a username only on the network that keeps failing — never everywhere", async () => {
    await failSignIn("admin", SCHOOL, userAndIp.limit - 1);
    expect((await checkSignIn({ username: "admin", ip: SCHOOL }, { db: t.db })).ok).toBe(true);

    await failSignIn("admin", SCHOOL, 1);
    expect(await checkSignIn({ username: "admin", ip: SCHOOL }, { db: t.db })).toMatchObject({ ok: false });
    // The real advisor at home can still sign in; others at school are unaffected.
    expect((await checkSignIn({ username: "admin", ip: HOME }, { db: t.db })).ok).toBe(true);
    expect((await checkSignIn({ username: "member_demo", ip: SCHOOL }, { db: t.db })).ok).toBe(true);
  });

  it("only slows a username down (capped) when failures come from many networks", async () => {
    for (let i = 0; i < 40; i++) await failSignIn("admin", `192.0.2.${i + 1}`, 1);
    const gate = await checkSignIn({ username: "admin", ip: HOME }, { db: t.db });
    expect(gate).toEqual({ ok: true, delayMs: userDelay.maxDelayMs });
    expect(userDelay.maxDelayMs).toBeLessThanOrEqual(3000);

    expect(signInDelayMs(userDelay.freeFailures)).toBe(0);
    expect(signInDelayMs(userDelay.freeFailures + 1)).toBe(userDelay.stepMs);
    expect(signInDelayMs(10_000)).toBe(userDelay.maxDelayMs);
  });

  it("blocks a network that guesses across many usernames", async () => {
    for (let i = 0; i < perIp.limit; i++) await failSignIn(`student_${i}`, SCHOOL, 1);
    expect(await checkSignIn({ username: "brand_new", ip: SCHOOL }, { db: t.db })).toMatchObject({ ok: false });
    expect((await checkSignIn({ username: "brand_new", ip: HOME }, { db: t.db })).ok).toBe(true);
  });

  it("never spends budget on successful sign-ins, and a success clears that username + network", async () => {
    // A whole club signs in from the school network.
    for (let i = 0; i < 120; i++) {
      const attempt = { username: `student_${i}`, ip: SCHOOL };
      expect((await checkSignIn(attempt, { db: t.db })).ok).toBe(true);
      await recordSignInSuccess(attempt, { db: t.db });
    }

    await failSignIn("jamie", SCHOOL, userAndIp.limit - 1);
    await recordSignInSuccess({ username: "jamie", ip: SCHOOL }, { db: t.db });
    await failSignIn("jamie", SCHOOL, userAndIp.limit - 1);
    expect((await checkSignIn({ username: "jamie", ip: SCHOOL }, { db: t.db })).ok).toBe(true);
  });

  it("skips the network blocks for local/unknown addresses (development)", async () => {
    await failSignIn("admin", "127.0.0.1", userAndIp.limit + 5);
    await failSignIn("admin", "unknown", userAndIp.limit + 5);
    expect((await checkSignIn({ username: "admin", ip: "127.0.0.1" }, { db: t.db })).ok).toBe(true);
    expect((await checkSignIn({ username: "admin", ip: "unknown" }, { db: t.db })).ok).toBe(true);
  });
});

describe("sign-up throttling", () => {
  it("counts only failed invite lookups per network", async () => {
    await repeat(10, () => checkSignUp(SCHOOL, { db: t.db }));
    await repeat(SIGN_UP_LIMITS.badInvites.limit - 1, () => recordFailedInviteLookup(SCHOOL, { db: t.db }));
    expect(await checkSignUp(SCHOOL, { db: t.db })).toEqual({ ok: true });

    await recordFailedInviteLookup(SCHOOL, { db: t.db });
    expect(await checkSignUp(SCHOOL, { db: t.db })).toMatchObject({ ok: false, reason: "bad_invites" });
    expect(await checkSignUp(HOME, { db: t.db })).toEqual({ ok: true });
  });

  it("lets a whole club join from one network, with a generous cap on new accounts", async () => {
    await repeat(SIGN_UP_LIMITS.accounts.limit - 1, () => recordSignUpSuccess(SCHOOL, { db: t.db }));
    expect(await checkSignUp(SCHOOL, { db: t.db })).toEqual({ ok: true });

    await recordSignUpSuccess(SCHOOL, { db: t.db });
    expect(await checkSignUp(SCHOOL, { db: t.db })).toMatchObject({ ok: false, reason: "accounts" });
  });

  it("skips network limits for local/unknown addresses", async () => {
    await repeat(SIGN_UP_LIMITS.badInvites.limit + 5, () => recordFailedInviteLookup("unknown", { db: t.db }));
    expect(await checkSignUp("unknown", { db: t.db })).toEqual({ ok: true });
  });
});
