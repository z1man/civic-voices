import type { Permission, Role, SessionUser } from "./types";

/** Which roles hold each permission. Single source of truth — see docs/ARCHITECTURE.md. */
const MATRIX: Record<Permission, readonly Role[]> = {
  "content.post": ["admin", "leader", "member", "alumni"],
  "content.moderate": ["admin", "leader"],
  "blog.write": ["admin", "leader", "member", "alumni"],
  "blog.publish": ["admin", "leader"],
  "meetings.manage": ["admin", "leader"],
  "live.host": ["admin", "leader"],
  "courses.manage": ["admin", "leader"],
  "quizzes.manage": ["admin", "leader"],
  "volunteer.approve": ["admin"],
  "users.manage": ["admin"],
  "invites.manage": ["admin"],
  "settings.manage": ["admin"],
  "audit.view": ["admin"],
  "games.play": ["admin", "leader", "member", "alumni", "guest"],
  "learn.use": ["admin", "leader", "member", "alumni", "guest"],
  "rewards.earn": ["admin", "leader", "member", "alumni"],
  "feedback.submit": ["admin", "leader", "member", "alumni", "guest"],
  "feedback.manage": ["admin"],
};

type MaybeUser = Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined;

export function hasRole(user: MaybeUser, ...roles: Role[]): boolean {
  return !!user && !user.banned && roles.includes(user.role);
}

/** Client-safe permission check. Server code must still call it inside every action. */
export function can(user: MaybeUser, permission: Permission): boolean {
  if (!user || user.banned) return false;
  if (permission === "content.post" && user.consentStatus === "pending") return false;
  if (permission === "blog.write" && user.consentStatus === "pending") return false;
  if (permission === "feedback.submit" && user.consentStatus === "pending") return false;
  return MATRIX[permission].includes(user.role);
}

export function rolesWith(permission: Permission): readonly Role[] {
  return MATRIX[permission];
}
