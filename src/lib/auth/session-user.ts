/**
 * Map Better Auth user records to the narrow `SessionUser`. Pure (no server imports) so tests and
 * factories can use it without loading the auth instance.
 */
import { EMOJI } from "@/lib/emoji-manifest";
import { AVATAR_COLORS, DEFAULT_AVATAR, ROLES, type AgeBand, type AvatarConfig, type ConsentStatus, type Role, type SessionUser } from "./types";

export type AuthUserRecord = {
  id: string;
  name: string;
  username?: string | null;
  role?: string | null;
  banned?: boolean | null;
  banExpires?: Date | string | null;
  grade?: number | null;
  ageBand?: string | null;
  consentStatus?: string | null;
  avatar?: unknown;
  mustChangePassword?: boolean | null;
};

function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** A valid avatar config, falling back to the default for unknown emoji/colors. */
export function toAvatar(value: unknown): AvatarConfig {
  if (value && typeof value === "object") {
    const { emoji, color } = value as Record<string, unknown>;
    if (
      typeof emoji === "string" &&
      Object.prototype.hasOwnProperty.call(EMOJI, emoji) &&
      typeof color === "string" &&
      (AVATAR_COLORS as readonly string[]).includes(color)
    ) {
      return { emoji, color: color as AvatarConfig["color"] };
    }
  }
  return DEFAULT_AVATAR;
}

/** True if the account is banned right now (expired temporary bans don't count). */
export function isBannedNow(record: Pick<AuthUserRecord, "banned" | "banExpires">, now = Date.now()): boolean {
  if (!record.banned) return false;
  if (!record.banExpires) return true;
  return new Date(record.banExpires).getTime() > now;
}

/** Map a user record to the narrow `SessionUser` (never includes email or secrets). */
export function toSessionUser(record: AuthUserRecord): SessionUser {
  const ageBand: AgeBand = record.ageBand === "under13" || record.ageBand === "adult" ? record.ageBand : "teen";
  const consentStatus: ConsentStatus =
    record.consentStatus === "pending" || record.consentStatus === "granted" ? record.consentStatus : "not_required";
  return {
    id: record.id,
    username: record.username ?? "",
    displayName: record.name,
    // Unknown roles get the least privilege.
    role: isRole(record.role) ? record.role : "guest",
    grade: typeof record.grade === "number" ? record.grade : null,
    ageBand,
    consentStatus,
    avatar: toAvatar(record.avatar),
    mustChangePassword: record.mustChangePassword === true,
    banned: isBannedNow(record),
  };
}
