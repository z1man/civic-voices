"use server";

import { isAPIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { user as userTable } from "@/db/schema";
import { fail, ok, parseForm, type ActionResult } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { awardBadge } from "@/lib/badges";
import { checkText } from "@/lib/moderation/filter";
import { notifyRoles } from "@/lib/notifications";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSetting } from "@/lib/settings";
import { consentFor, createAccount, hashUserPassword, isUsernameTaken } from "./accounts";
import { getAuth } from "./auth";
import { INVITE_PROBLEM_MESSAGES, redeemInvite, type InviteProblem } from "./invites";
import { rolesWith } from "./permissions";
import { getCurrentUser, requireUser } from "./session";
import { checkSignIn, checkSignUp, recordFailedInviteLookup, recordSignInFailure, recordSignInSuccess, recordSignUpSuccess } from "./throttle";
import { DEFAULT_AVATAR, ROLE_LABELS, type Role } from "./types";
import { RESERVED_USERNAMES, avatarSchema, changePasswordSchema, safeNextPath, signInSchema, signUpSchema } from "./validation";

/** `useActionState`-friendly state for the auth forms (`null` before the first submit). */
export type AuthFormState = ActionResult<undefined> | null;

class InviteRejected extends Error {
  constructor(readonly problem: InviteProblem) {
    super(problem);
  }
}

class UsernameTaken extends Error {}

const usernameTakenErrors = { username: ["That username is taken. Try adding a number or an underscore."] };

function minutes(seconds: number): string {
  const m = Math.max(1, Math.ceil(seconds / 60));
  return `${m} minute${m === 1 ? "" : "s"}`;
}

/**
 * Create an account from an invite code, sign the new member in, and go to `/hub?welcome=1`.
 * Form fields: inviteCode, displayName, username, password, grade ("" = adult/alumni), ageBand,
 * agreeGuidelines ("on"), avatarEmoji?, avatarColor?.
 */
export async function signUpWithInviteAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (await getCurrentUser()) return fail("You're already signed in. Sign out first to create a different account.");
  const parsed = parseForm(signUpSchema, formData);
  if (!parsed.success) return parsed.result;
  const input = parsed.data;

  if (!(await getSetting("registrationOpen"))) {
    return fail("New sign-ups are paused right now. Please check back soon!");
  }

  // Only failed invite lookups and created accounts count (see ./throttle) — never validation errors.
  const ip = await clientIp();
  const gate = await checkSignUp(ip);
  if (!gate.ok) {
    return fail(
      gate.reason === "bad_invites"
        ? `Too many invite codes didn't work from this network. Double-check your code with a club leader and try again in ${minutes(gate.retryAfterSec)}.`
        : `Lots of new accounts were created from this network recently. Please try again in ${minutes(gate.retryAfterSec)}.`,
    );
  }

  const fieldErrors: Record<string, string[]> = {};
  if (RESERVED_USERNAMES.has(input.username)) fieldErrors.username = ["That username is reserved. Try another one."];
  else if (!checkText(input.username.replace(/_/g, " ")).ok) fieldErrors.username = ["Please choose a friendlier username."];
  if (!checkText(input.displayName).ok) {
    fieldErrors.displayName = ["Please choose a different display name — keep it friendly and free of personal info."];
  }
  if (Object.keys(fieldErrors).length) return fail("Please check the highlighted fields.", fieldErrors);

  const avatar = avatarSchema.safeParse({ emoji: input.avatarEmoji, color: input.avatarColor });
  const passwordHash = await hashUserPassword(input.password);

  let created: { id: string; role: Role; consentPending: boolean };
  try {
    created = await db.transaction(async (tx) => {
      const redeemed = await redeemInvite(tx, input.inviteCode);
      if (!redeemed.ok) throw new InviteRejected(redeemed.problem);
      if (await isUsernameTaken(input.username, { db: tx })) throw new UsernameTaken();
      // Invites never grant admin (admins are promoted in the console).
      const role: Role = redeemed.invite.role === "admin" ? "member" : redeemed.invite.role;
      const consentStatus = consentFor(input.ageBand);
      const account = await createAccount(
        {
          username: input.username,
          displayName: input.displayName,
          password: input.password,
          role,
          grade: input.grade,
          ageBand: input.ageBand,
          consentStatus,
          avatar: avatar.success ? avatar.data : DEFAULT_AVATAR,
        },
        { db: tx, passwordHash },
      );
      await audit(
        account.id,
        "auth.signed_up",
        { targetType: "user", targetId: account.id, meta: { inviteId: redeemed.invite.id, role, ageBand: input.ageBand, consentStatus } },
        { db: tx },
      );
      return { id: account.id, role, consentPending: consentStatus === "pending" };
    });
  } catch (error) {
    if (error instanceof InviteRejected) {
      await recordFailedInviteLookup(ip);
      const message = INVITE_PROBLEM_MESSAGES[error.problem];
      return fail(message, { inviteCode: [message] });
    }
    if (error instanceof UsernameTaken || isUniqueViolation(error, "username")) {
      return fail("Please check the highlighted fields.", usernameTakenErrors);
    }
    throw error;
  }

  // Bookkeeping and welcome extras are best-effort: never block the new member on them.
  try {
    await recordSignUpSuccess(ip);
    await awardBadge(created.id, "welcome");
    await notifyRoles(rolesWith("users.manage"), {
      type: created.consentPending ? "consent_needed" : "new_member",
      title: `${input.displayName} joined Civic Voices`,
      body: created.consentPending
        ? "They're under 13 — confirm parent/guardian consent in Members before they can post."
        : `Joined as ${ROLE_LABELS[created.role]} with an invite code.`,
      href: "/admin/users",
      emoji: "waving-hand",
    });
  } catch (error) {
    console.error("[auth] post-sign-up extras failed", error);
  }

  let signedIn = true;
  try {
    await getAuth().api.signInUsername({
      body: { username: input.username, password: input.password, rememberMe: true },
      headers: await headers(),
    });
  } catch (error) {
    signedIn = false;
    console.error("[auth] automatic sign-in after sign-up failed", error);
  }
  redirect(signedIn ? "/hub?welcome=1" : "/login?created=1");
}

/** Sign in with username + password, then redirect to a safe `next` path (default /hub). */
export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = parseForm(signInSchema, formData);
  if (!parsed.success) return parsed.result;
  const { username, password, next } = parsed.data;

  // Only failed attempts count; blocks are per username+IP and per IP, never per username alone.
  const ip = await clientIp();
  const gate = await checkSignIn({ username, ip });
  if (!gate.ok) return fail(`Too many failed sign-in attempts. Please wait ${minutes(gate.retryAfterSec)} and try again.`);
  if (gate.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, gate.delayMs));

  let mustChangePassword = false;
  try {
    const result = await getAuth().api.signInUsername({
      body: { username, password, rememberMe: true },
      headers: await headers(),
    });
    mustChangePassword = (result.user as { mustChangePassword?: boolean }).mustChangePassword === true;
  } catch (error) {
    if (isAPIError(error)) {
      // A banned account had the right password — not a guessing failure.
      if (error.body?.code === "BANNED_USER") return fail("This account is paused. Please talk to the club advisor.");
      if (error.status === "UNAUTHORIZED" || error.status === "UNPROCESSABLE_ENTITY" || error.status === "BAD_REQUEST") {
        await recordSignInFailure({ username, ip });
        return fail("That username and password don't match. Check for typos and try again.");
      }
    }
    console.error("[auth] sign-in failed", error);
    return fail("Something went wrong signing in. Please try again.");
  }

  // Best-effort: the session already exists, so a bookkeeping hiccup mustn't fail the sign-in.
  await recordSignInSuccess({ username, ip }).catch((error) => console.error("[auth] clearing sign-in failures failed", error));
  redirect(mustChangePassword ? "/change-password" : (safeNextPath(next) ?? "/hub"));
}

/** Sign the current user out (Better Auth) and go to the home page. */
export async function signOutAction(): Promise<void> {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch (error) {
    console.error("[auth] sign-out failed", error);
  }
  redirect("/");
}

/**
 * Change the signed-in user's password (also used after an advisor reset, which sets
 * `mustChangePassword`). Other sessions are signed out. Redirects to /hub after a forced change.
 */
export async function changePasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const current = await requireUser({ allowPasswordChange: true });
  const parsed = parseForm(changePasswordSchema, formData);
  if (!parsed.success) return parsed.result;

  const limit = await rateLimit(`password:user:${current.id}`, { limit: 10, windowSec: 15 * 60 });
  if (!limit.ok) return fail(`Too many attempts. Please wait ${minutes(limit.retryAfterSec)} and try again.`);

  try {
    await getAuth().api.changePassword({
      body: { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error) && error.body?.code === "INVALID_PASSWORD") {
      return fail("Please check the highlighted fields.", { currentPassword: ["That isn't your current password."] });
    }
    console.error("[auth] change password failed", error);
    return fail("Something went wrong. Please try again.");
  }

  await db.update(userTable).set({ mustChangePassword: false }).where(eq(userTable.id, current.id));
  await audit(current.id, "auth.password_changed", { targetType: "user", targetId: current.id });
  if (current.mustChangePassword) redirect("/hub?passwordChanged=1");
  return ok(undefined, "Your password has been updated.");
}
