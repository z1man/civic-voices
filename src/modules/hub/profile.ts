import "server-only";
import { eq } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { updateOwnProfile } from "@/lib/auth/accounts";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, SessionUser } from "@/lib/auth/types";
import { avatarSchema, displayNameSchema } from "@/lib/auth/validation";
import { award, REWARDS, setLeaderboardOptIn, type AwardResult } from "@/lib/economy";
import { checkText } from "@/lib/moderation/filter";
import { clubDayKey } from "@/lib/time";

/**
 * Hub write services (called by `actions.ts`, unit tested with PGlite). They validate their own
 * input, so they are safe to reuse from other server code.
 */

type DbOpts = { db?: Database };

/** Same wording as sign-up (`signUpWithInviteAction`) for names the filter rejects. */
export const UNFRIENDLY_NAME_MESSAGE = "Please choose a different display name — keep it friendly and free of personal info.";

/** A validation problem tied to one profile form field. */
export class ProfileInputError extends UserFacingError {
  constructor(
    readonly field: "displayName" | "avatar",
    message: string,
  ) {
    super(message);
    this.name = "ProfileInputError";
  }
}

export type SaveProfileResult = {
  displayName: string;
  avatar: AvatarConfig;
  changed: { displayName: boolean; avatar: boolean };
};

/**
 * Update the signed-in member's display name and generated avatar on their Better Auth `user` row.
 * Display names follow the sign-up rules (format + word/personal-info filter). Display-name changes
 * are audited (names are visible to every member); avatar-only changes are not. No-op when nothing
 * changed.
 */
export async function saveProfile(
  actor: Pick<SessionUser, "id" | "banned">,
  input: { displayName: string; avatar: { emoji?: unknown; color?: unknown } },
  opts: DbOpts = {},
): Promise<SaveProfileResult> {
  if (actor.banned) throw new UserFacingError("Your account can't make changes right now.");

  const name = displayNameSchema.safeParse(input.displayName);
  if (!name.success) throw new ProfileInputError("displayName", name.error.issues[0]?.message ?? "Please check your display name.");
  if (!checkText(name.data).ok) throw new ProfileInputError("displayName", UNFRIENDLY_NAME_MESSAGE);
  const avatar = avatarSchema.safeParse(input.avatar);
  if (!avatar.success) throw new ProfileInputError("avatar", avatar.error.issues[0]?.message ?? "Please pick an avatar.");

  const database = opts.db ?? defaultDb;
  const [current] = await database
    .select({ name: user.name, avatar: user.avatar, username: user.username })
    .from(user)
    .where(eq(user.id, actor.id))
    .limit(1);
  if (!current) throw new UserFacingError("We couldn't find your account. Please sign in again.");

  const currentAvatar = toAvatar(current.avatar);
  const changed = {
    displayName: current.name !== name.data,
    avatar: currentAvatar.emoji !== avatar.data.emoji || currentAvatar.color !== avatar.data.color,
  };
  if (!changed.displayName && !changed.avatar) return { displayName: current.name, avatar: currentAvatar, changed };

  await database.transaction(async (tx) => {
    await updateOwnProfile(
      actor,
      {
        displayName: changed.displayName ? name.data : undefined,
        avatar: changed.avatar ? avatar.data : undefined,
      },
      { db: tx },
    );
    if (changed.displayName) {
      // Same action as the admin console's edits, so the audit page describes it ("Updated @x's profile").
      await audit(
        actor.id,
        "user.profile_updated",
        { targetType: "user", targetId: actor.id, meta: { self: true, username: current.username, name: name.data, previousName: current.name } },
        { db: tx },
      );
    }
  });

  return {
    displayName: changed.displayName ? name.data : current.name,
    avatar: changed.avatar ? avatar.data : currentAvatar,
    changed,
  };
}

/**
 * Opt in/out of members-only leaderboards (`user_stats.leaderboard_opt_in`, default off). Guests
 * never appear on leaderboards, so they can't opt in.
 */
export async function setLeaderboardPreference(
  actor: Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">,
  optIn: boolean,
  opts: DbOpts = {},
): Promise<{ optIn: boolean }> {
  if (!can(actor, "rewards.earn")) throw new UserFacingError("Leaderboards are for club members, so there's nothing to change here.");
  await setLeaderboardOptIn(actor.id, optIn, { db: opts.db });
  return { optIn };
}

/**
 * The once-per-club-day hub check-in (`REWARDS.daily_login`). Idempotent: `once` per club day plus
 * the daily cap, and `award()` serializes concurrent calls. Counts toward the weekly streak.
 * Guests get nothing.
 */
export async function claimDailyVisit(
  actor: Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">,
  opts: DbOpts & { now?: Date } = {},
): Promise<AwardResult> {
  if (!can(actor, "rewards.earn")) return { xp: 0, coins: 0, levelUp: false, newLevel: 1 };
  const now = opts.now ?? new Date();
  return award(actor.id, REWARDS.daily_login, "daily_login", {
    refType: "club_day",
    refId: clubDayKey(now),
    once: true,
    now,
    db: opts.db,
  });
}
