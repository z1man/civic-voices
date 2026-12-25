import { APIError } from "better-auth/api";
import { like } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rateLimits } from "@/db/schema";
import { changePasswordAction, signInAction, signUpWithInviteAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";
import { SIGN_IN_LIMITS, SIGN_UP_LIMITS, recordFailedInviteLookup, recordSignInFailure } from "@/lib/auth/throttle";
import { setupTestDb } from "@/test/db";
import { createTestInvite, createTestUser } from "@/test/factories";

// The actions run against the test DB; the request (client IP) and Better Auth's sign-in are faked.
const request = vi.hoisted(() => ({ ip: "" }));
const signInUsername = vi.hoisted(() => vi.fn());
const changePassword = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": request.ip }),
  cookies: async () => ({ get: () => undefined, getAll: () => [] }),
}));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: async () => null, requireUser: vi.fn() }));
vi.mock("@/lib/auth/auth", () => ({ getAuth: () => ({ api: { signInUsername, changePassword } }) }));

const t = setupTestDb();

const SCHOOL = "203.0.113.5";
const HOME = "198.51.100.7";
const CODE = "CIVIC-7KQ2-M9XP";

beforeEach(() => {
  request.ip = SCHOOL;
  signInUsername.mockReset();
});

function form(fields: Record<string, string | undefined>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) data.set(key, value);
  return data;
}

const signUpForm = (overrides: Record<string, string | undefined> = {}) =>
  form({
    inviteCode: CODE,
    displayName: "Jamie L.",
    username: "jamie_l",
    password: "correct horse 1",
    grade: "9",
    ageBand: "teen",
    agreeGuidelines: "on",
    ...overrides,
  });

const wrongPassword = () =>
  APIError.from("UNAUTHORIZED", { code: "INVALID_USERNAME_OR_PASSWORD", message: "Invalid username or password" });

/** Rate-limit counters whose key starts with `prefix`. */
async function counters(prefix: string): Promise<Record<string, number>> {
  const rows = await t.db.select().from(rateLimits).where(like(rateLimits.key, `${prefix}%`));
  return Object.fromEntries(rows.map((row) => [row.key, row.count]));
}

/** Where a Server Action redirected to (`redirect()` throws). */
async function redirectedTo(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest !== "string" || !digest.startsWith("NEXT_REDIRECT;")) throw error ?? new Error("Expected a redirect");
  return digest.split(";")[2];
}

describe("changePasswordAction", () => {
  it("goes to the hub, which confirms the change, also when nobody asked for a new password", async () => {
    vi.mocked(requireUser).mockResolvedValue(await createTestUser(t.db));
    const change = form({ currentPassword: "old enough 1", newPassword: "three small words", confirmPassword: "three small words" });
    changePassword.mockRejectedValueOnce(APIError.from("BAD_REQUEST", { code: "INVALID_PASSWORD", message: "Invalid password" }));
    expect(await changePasswordAction(null, change)).toMatchObject({ ok: false, fieldErrors: { currentPassword: ["That isn't your current password."] } });
    expect(await redirectedTo(changePasswordAction(null, change))).toBe("/hub?passwordChanged=1");
  });
});

describe("signInAction throttling", () => {
  it("counts only failed sign-ins, and a success clears that username + network", async () => {
    signInUsername.mockRejectedValueOnce(wrongPassword());
    expect(await signInAction(null, form({ username: "Jamie", password: "not-it" }))).toMatchObject({ ok: false, error: expect.stringContaining("don't match") });
    expect(await counters("signin:")).toEqual({
      [`signin:fail:pair:jamie@${SCHOOL}`]: 1,
      [`signin:fail:ip:${SCHOOL}`]: 1,
      "signin:fail:user:jamie": 1,
    });

    // Validation errors aren't attempts.
    expect((await signInAction(null, form({ username: "jamie", password: "" })))?.ok).toBe(false);

    signInUsername.mockResolvedValueOnce({ user: { mustChangePassword: false } });
    expect(await redirectedTo(signInAction(null, form({ username: "jamie", password: "right-one", next: "/forum" })))).toBe("/forum");
    expect(await counters("signin:")).toEqual({ [`signin:fail:ip:${SCHOOL}`]: 1, "signin:fail:user:jamie": 1 });
    expect(signInUsername).toHaveBeenCalledTimes(2);
  });

  it("blocks a username only on the network that keeps failing", async () => {
    for (let i = 0; i < SIGN_IN_LIMITS.userAndIp.limit; i++) await recordSignInFailure({ username: "admin", ip: SCHOOL });

    const blocked = await signInAction(null, form({ username: "admin", password: "right-one" }));
    expect(blocked).toMatchObject({ ok: false, error: expect.stringContaining("Too many failed sign-in attempts") });
    expect(signInUsername).not.toHaveBeenCalled();

    request.ip = HOME;
    signInUsername.mockResolvedValueOnce({ user: {} });
    expect(await redirectedTo(signInAction(null, form({ username: "admin", password: "right-one" })))).toBe("/hub");
  });
});

describe("signUpWithInviteAction throttling", () => {
  it("doesn't count validation errors or taken usernames against the network", async () => {
    await createTestInvite(t.db, { code: CODE, maxUses: 10 });
    await createTestUser(t.db, { username: "taken_name" });
    const attempts = [
      signUpForm({ username: "admin" }),
      signUpForm({ username: "taken_name" }),
      signUpForm({ displayName: "Call 555 123 4567" }),
      signUpForm({ agreeGuidelines: undefined }),
    ];
    for (const attempt of attempts) expect((await signUpWithInviteAction(null, attempt))?.ok).toBe(false);
    expect(await counters("signup:")).toEqual({});
  });

  it("counts failed invite codes and created accounts — a whole club can join from one network", async () => {
    await createTestInvite(t.db, { code: CODE, maxUses: 30 });
    signInUsername.mockResolvedValue({ user: {} });

    const bad = await signUpWithInviteAction(null, signUpForm({ inviteCode: "CIVIC-AAAA-BBBB" }));
    expect(bad).toMatchObject({ ok: false, fieldErrors: { inviteCode: [expect.any(String)] } });
    for (const [username, displayName] of [["jamie_l", "Jamie L."], ["riley_k", "Riley K."]]) {
      expect(await redirectedTo(signUpWithInviteAction(null, signUpForm({ username, displayName })))).toBe("/hub?welcome=1");
    }
    expect(await counters("signup:")).toEqual({ [`signup:badinvite:ip:${SCHOOL}`]: 1, [`signup:account:ip:${SCHOOL}`]: 2 });

    // Too many bad codes pause sign-ups from that network only.
    for (let i = 1; i < SIGN_UP_LIMITS.badInvites.limit; i++) await recordFailedInviteLookup(SCHOOL);
    const paused = await signUpWithInviteAction(null, signUpForm({ username: "sam_p", displayName: "Sam P." }));
    expect(paused).toMatchObject({ ok: false, error: expect.stringContaining("invite codes didn't work") });
    request.ip = HOME;
    expect(await redirectedTo(signUpWithInviteAction(null, signUpForm({ username: "sam_p", displayName: "Sam P." })))).toBe("/hub?welcome=1");
  });
});
