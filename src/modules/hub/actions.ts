"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { AvatarConfig } from "@/lib/auth/types";
import { displayNameSchema } from "@/lib/auth/validation";
import { rateLimit } from "@/lib/rate-limit";
import { claimDailyVisit, ProfileInputError, saveProfile, setLeaderboardPreference } from "./profile";

/**
 * Hub Server Actions: zod validation → requireUser → rateLimit → service → revalidatePath →
 * ActionResult. Notification read/unread actions live in `@/lib/notifications-actions`.
 */

export type ProfileFormState = ActionResult<{ displayName: string; avatar: AvatarConfig }> | null;

const profileFormSchema = z.object({
  displayName: displayNameSchema,
  avatarEmoji: z.string({ error: "Pick one of the avatars." }).trim().max(64),
  avatarColor: z.string({ error: "Pick one of the colors." }).trim().max(32),
});

/** Save display name + avatar from the settings form (fields: displayName, avatarEmoji, avatarColor). */
export async function updateProfileAction(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const parsed = parseForm(profileFormSchema, formData);
  if (!parsed.success) return parsed.result;

  const user = await requireUser();
  const limit = await rateLimit(`hub:profile:${user.id}`, { limit: 10, windowSec: 10 * 60 });
  if (!limit.ok) return fail(`You've saved a lot of changes in a row — try again in ${limit.retryAfterSec}s.`);

  try {
    const saved = await saveProfile(user, {
      displayName: parsed.data.displayName,
      avatar: { emoji: parsed.data.avatarEmoji, color: parsed.data.avatarColor },
    });
    const changed = saved.changed.displayName || saved.changed.avatar;
    // Name and avatar show up across the whole members area (topbar, sidebar, bylines, profiles).
    if (changed) revalidatePath("/", "layout");
    return ok({ displayName: saved.displayName, avatar: saved.avatar }, changed ? "Your profile is saved." : "Everything is already up to date.");
  } catch (error) {
    if (error instanceof ProfileInputError) return fail("Please check the highlighted fields.", { [error.field]: [error.message] });
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

/** Turn "show me on club leaderboards" on or off. */
export async function setLeaderboardOptInAction(optIn: boolean): Promise<ActionResult<{ optIn: boolean }>> {
  const parsed = z.boolean().safeParse(optIn);
  if (!parsed.success) return fail("Something went wrong — please try again.");

  const user = await requireUser();
  const limit = await rateLimit(`hub:leaderboard:${user.id}`, { limit: 20, windowSec: 10 * 60 });
  if (!limit.ok) return fail(`That's a lot of switching! Try again in ${limit.retryAfterSec}s.`);

  try {
    const result = await setLeaderboardPreference(user, parsed.data);
    revalidatePath("/", "layout");
    return ok(result, result.optIn ? "You'll appear on club leaderboards." : "You're hidden from club leaderboards.");
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export type DailyVisitResult = { xp: number; coins: number; levelUp: boolean; newLevel: number };

/** Claim today's hub check-in reward (called once by the dashboard when it's available). */
export async function claimDailyVisitAction(): Promise<ActionResult<DailyVisitResult>> {
  const user = await requireUser();
  const limit = await rateLimit(`hub:daily:${user.id}`, { limit: 20, windowSec: 60 * 60 });
  if (!limit.ok) return ok({ xp: 0, coins: 0, levelUp: false, newLevel: 1 });

  const result = await claimDailyVisit(user);
  if (result.xp > 0 || result.coins > 0) revalidatePath("/", "layout");
  return ok(result);
}
