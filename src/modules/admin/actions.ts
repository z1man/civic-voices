"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import {
  banUser,
  createInvite,
  deleteUser,
  resetPasswordToTemporary,
  revokeInvite,
  setConsentStatus,
  setUserRole,
  unbanUser,
  updateUserProfile,
} from "@/lib/auth/admin";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { ROLE_LABELS, ROLES, type Permission, type SessionUser } from "@/lib/auth/types";
import { displayNameSchema, gradeSchema } from "@/lib/auth/validation";
import { resolveReport, setContentStatus } from "@/lib/moderation/queue";
import { CONTENT_STATUSES, type ContentStatus } from "@/lib/moderation/types";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { SETTING_SCHEMAS, setSetting } from "@/lib/settings";
import { hiddenBannerNote } from "@/modules/announcements/dispatch";
import { getSiteOrigin, getUserBasics } from "./queries";
import { CONSENT_STATUSES, INVITE_ROLE_OPTIONS, signupUrl, type CreatedInvite } from "./service";

/*
 * Admin console Server Actions. Every action: zod validation → signed-in user + `can()` →
 * rate limit → F1 service (which re-checks permissions and writes the audit entry) →
 * revalidatePath → ActionResult. Temporary passwords and invite codes are returned to the
 * caller only — never logged, never put in a URL (except the invite's own sign-up link).
 */

const id = z.string({ error: "Missing id." }).trim().min(1, { error: "Missing id." }).max(100);

async function authorize(permission: Permission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new UserFacingError("Your session has ended. Please sign in again.");
  if (user.mustChangePassword) throw new UserFacingError("Please change your password before making changes.");
  if (!can(user, permission)) throw new UserFacingError("You don't have permission to do that.");
  return user;
}

async function limit(user: SessionUser, bucket: string, max: number, windowSec: number): Promise<void> {
  const result = await rateLimit(`admin:${bucket}:${user.id}`, { limit: max, windowSec });
  if (!result.ok) throw new UserFacingError(`That's a lot of changes at once — please wait ${result.retryAfterSec}s and try again.`);
}

async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

async function loadMember(actor: SessionUser, userId: string) {
  const target = await getUserBasics(actor, userId);
  if (!target) throw new UserFacingError("That member no longer exists.");
  return target;
}

function refreshConsole(): void {
  revalidatePath("/admin", "layout");
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

const roleSchema = z.object({ userId: id, role: z.enum(ROLES, { error: "Choose a role." }) });

export async function changeRoleAction(input: z.input<typeof roleSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(roleSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "members", 60, 60);
    const target = await loadMember(actor, parsed.data.userId);
    await setUserRole(actor, target.id, parsed.data.role);
    refreshConsole();
    return ok(undefined, `${target.displayName} is now ${ROLE_LABELS[parsed.data.role]}.`);
  });
}

const consentSchema = z.object({ userId: id, status: z.enum(CONSENT_STATUSES, { error: "Choose a consent status." }) });

export async function setConsentAction(input: z.input<typeof consentSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(consentSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "members", 60, 60);
    const target = await loadMember(actor, parsed.data.userId);
    await setConsentStatus(actor, target.id, parsed.data.status);
    refreshConsole();
    const message =
      parsed.data.status === "granted"
        ? `Parent consent confirmed — ${target.displayName} can post now.`
        : parsed.data.status === "pending"
          ? `${target.displayName} is waiting for parent consent again (posting is paused).`
          : `Parent consent marked as not needed for ${target.displayName}.`;
    return ok(undefined, message);
  });
}

const memberSchema = z.object({ userId: id });

/** Returns the temporary password ONCE. The caller shows it to the advisor and then forgets it. */
export async function resetPasswordAction(
  input: z.input<typeof memberSchema>,
): Promise<ActionResult<{ tempPassword: string; displayName: string; username: string }>> {
  const parsed = parseForm(memberSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "password-reset", 15, 10 * 60);
    const target = await loadMember(actor, parsed.data.userId);
    const { tempPassword } = await resetPasswordToTemporary(actor, target.id);
    refreshConsole();
    return ok({ tempPassword, displayName: target.displayName, username: target.username });
  });
}

const pauseSchema = z.object({
  userId: id,
  reason: z.string().trim().max(300, { error: "Keep the reason under 300 characters." }).optional(),
  days: z.coerce.number().int().min(0).max(365).default(0),
});

export async function pauseAccountAction(input: z.input<typeof pauseSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(pauseSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "members", 60, 60);
    const target = await loadMember(actor, parsed.data.userId);
    await banUser(actor, target.id, { reason: parsed.data.reason, expiresInDays: parsed.data.days || undefined });
    refreshConsole();
    const until = parsed.data.days ? ` for ${parsed.data.days} day${parsed.data.days === 1 ? "" : "s"}` : "";
    return ok(undefined, `${target.displayName}'s account is paused${until}. They've been signed out.`);
  });
}

export async function unpauseAccountAction(input: z.input<typeof memberSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(memberSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "members", 60, 60);
    const target = await loadMember(actor, parsed.data.userId);
    await unbanUser(actor, target.id);
    refreshConsole();
    return ok(undefined, `${target.displayName} can sign in again.`);
  });
}

const deleteSchema = z.object({
  userId: id,
  confirm: z.string({ error: "Type the username to confirm." }).trim().min(1, { error: "Type the username to confirm." }).max(64),
});

export async function deleteAccountAction(input: z.input<typeof deleteSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(deleteSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "delete", 10, 10 * 60);
    const target = await loadMember(actor, parsed.data.userId);
    const typed = parsed.data.confirm.replace(/^@/, "").toLowerCase();
    if (typed !== target.username) {
      return fail(`Type ${target.username} exactly to confirm.`, { confirm: [`Type ${target.username} exactly to confirm.`] });
    }
    await deleteUser(actor, target.id);
    refreshConsole();
    return ok(undefined, `${target.displayName}'s account and everything it owned were deleted.`);
  });
}

const profileSchema = z.object({ userId: id, displayName: displayNameSchema, grade: gradeSchema });

export async function updateProfileAction(input: z.input<typeof profileSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(profileSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("users.manage");
    await limit(actor, "members", 60, 60);
    const target = await loadMember(actor, parsed.data.userId);
    await updateUserProfile(actor, target.id, { displayName: parsed.data.displayName, grade: parsed.data.grade });
    refreshConsole();
    return ok(undefined, `Saved ${parsed.data.displayName}'s profile.`);
  });
}

// ---------------------------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------------------------

const inviteSchema = z.object({
  role: z.enum(INVITE_ROLE_OPTIONS, { error: "Choose who the invite is for." }).default("member"),
  maxUses: z.coerce
    .number({ error: "Enter how many people can use it." })
    .int({ error: "Use a whole number." })
    .min(1, { error: "At least 1 person." })
    .max(500, { error: "At most 500 people." }),
  expires: z.union([z.literal("never"), z.coerce.number().int().min(1).max(365)], { error: "Choose when it expires." }),
  note: z.string().trim().max(200, { error: "Keep the note under 200 characters." }).optional(),
});

export async function createInviteAction(_prev: ActionResult<CreatedInvite> | null, formData: FormData): Promise<ActionResult<CreatedInvite>> {
  const parsed = parseForm(inviteSchema, formData);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("invites.manage");
    await limit(actor, "invites", 40, 10 * 60);
    const { role, maxUses, expires, note } = parsed.data;
    const invite = await createInvite(actor, { role, maxUses, expiresInDays: expires === "never" ? null : expires, note: note || undefined });
    const url = signupUrl(await getSiteOrigin(), invite.code);
    refreshConsole();
    return ok(
      { id: invite.id, code: invite.code, url, role, maxUses: invite.maxUses, expiresAt: invite.expiresAt?.toISOString() ?? null },
      "Invite created.",
    );
  });
}

const revokeSchema = z.object({ inviteId: id });

export async function revokeInviteAction(input: z.input<typeof revokeSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(revokeSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("invites.manage");
    await limit(actor, "invites", 40, 10 * 60);
    await revokeInvite(actor, parsed.data.inviteId);
    refreshConsole();
    return ok(undefined, "Invite revoked. Accounts already created with it stay active.");
  });
}

// ---------------------------------------------------------------------------------------------
// Moderation & reports
// ---------------------------------------------------------------------------------------------

const sourceType = z.string().trim().regex(/^[a-z][a-z0-9_]{1,39}$/, { error: "Unknown content type." });
const note = z.string().trim().max(500, { error: "Keep the note under 500 characters." }).optional();

const moderateSchema = z.object({ type: sourceType, id, status: z.enum(CONTENT_STATUSES), note, version: z.string().max(100).optional() });

const MODERATION_MESSAGES: Record<ContentStatus, string> = {
  published: "Approved. The author was told.",
  hidden: "Hidden from members.",
  rejected: "Not approved — the author was gently told.",
  pending: "Moved back to the queue.",
};

export async function moderateContentAction(input: z.input<typeof moderateSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(moderateSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("content.moderate");
    await limit(actor, "moderate", 120, 60);
    // A missing version counts as "didn't see the current text" for sources that have one.
    await setContentStatus(actor, parsed.data.type, parsed.data.id, parsed.data.status, parsed.data.note, { expectedVersion: parsed.data.version ?? "" });
    refreshConsole();
    return ok(undefined, MODERATION_MESSAGES[parsed.data.status]);
  });
}

const resolveSchema = z.object({
  reportId: id,
  outcome: z.enum(["resolved", "dismissed"]),
  note,
  contentStatus: z.enum(["hidden", "rejected"]).optional(),
});

export async function resolveReportAction(input: z.input<typeof resolveSchema>): Promise<ActionResult<undefined>> {
  const parsed = parseForm(resolveSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("content.moderate");
    await limit(actor, "moderate", 120, 60);
    const { reportId, outcome, contentStatus } = parsed.data;
    await resolveReport(actor, reportId, { outcome, note: parsed.data.note, contentStatus });
    refreshConsole();
    const message =
      contentStatus === "hidden"
        ? "Content hidden and the report closed."
        : contentStatus === "rejected"
          ? "Content rejected and the report closed."
          : outcome === "dismissed"
            ? "Report dismissed — the content stays up."
            : "Report marked as resolved.";
    return ok(undefined, message);
  });
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

const announcementSchema = z.object({
  text: z.string({ error: "Write a message." }).trim().min(1, { error: "Write a message." }).max(280, { error: "Keep it under 280 characters." }),
  href: z
    .string()
    .trim()
    .max(300, { error: "That link is too long." })
    .refine((value) => value === "" || (value.startsWith("/") && !value.startsWith("//")), {
      error: "Use a link inside the site, like /meetings.",
    })
    .optional(),
  tone: z.enum(["info", "celebrate", "warning"], { error: "Choose a style." }),
});

function refreshEverywhere(): void {
  revalidatePath("/", "layout");
}

export async function saveAnnouncementAction(_prev: ActionResult<undefined> | null, formData: FormData): Promise<ActionResult<undefined>> {
  const parsed = parseForm(announcementSchema, formData);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("settings.manage");
    await limit(actor, "settings", 30, 60);
    const value = SETTING_SCHEMAS.announcement.parse({
      text: parsed.data.text,
      href: parsed.data.href || undefined,
      tone: parsed.data.tone,
    });
    const hidden = await hiddenBannerNote(value);
    if (hidden && !hidden.waiting) return fail(hidden.text, { href: [hidden.text] });
    await setSetting("announcement", value, actor.id);
    refreshEverywhere();
    return ok(undefined, hidden ? `Saved, but not showing yet. ${hidden.text}` : "The banner is up. Members see it at the top of every page.");
  });
}

export async function clearAnnouncementAction(): Promise<ActionResult<undefined>> {
  return run(async () => {
    const actor = await authorize("settings.manage");
    await limit(actor, "settings", 30, 60);
    await setSetting("announcement", null, actor.id);
    refreshEverywhere();
    return ok(undefined, "The banner is down.");
  });
}

const SWITCH_KEYS = ["premoderation", "leaderboardsEnabled", "registrationOpen"] as const;
const switchSchema = z.object({ key: z.enum(SWITCH_KEYS), value: z.boolean() });

const SWITCH_MESSAGES: Record<(typeof SWITCH_KEYS)[number], { on: string; off: string }> = {
  premoderation: { on: "Pre-moderation is on — new member posts wait for approval.", off: "Pre-moderation is off — clean posts go live right away." },
  leaderboardsEnabled: { on: "Leaderboards are on for members who opt in.", off: "Leaderboards are hidden for everyone." },
  registrationOpen: { on: "Sign-ups are open — invite codes work again.", off: "Sign-ups are paused — invite codes can't be used right now." },
};

export async function updateSwitchAction(input: z.input<typeof switchSchema>): Promise<ActionResult<{ value: boolean }>> {
  const parsed = parseForm(switchSchema, input);
  if (!parsed.success) return parsed.result;
  return run(async () => {
    const actor = await authorize("settings.manage");
    await limit(actor, "settings", 30, 60);
    const value = await setSetting(parsed.data.key, parsed.data.value, actor.id);
    refreshEverywhere();
    const messages = SWITCH_MESSAGES[parsed.data.key];
    return ok({ value }, value ? messages.on : messages.off);
  });
}
