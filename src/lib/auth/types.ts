/** Shared auth/user types. Client-safe (no server imports). */

export const ROLES = ["admin", "leader", "member", "alumni", "guest"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Advisor / Admin",
  leader: "Student Leader",
  member: "Member",
  alumni: "Alumni",
  guest: "Guest",
};

/** Self-reported at sign-up. Under-13 accounts need advisor-confirmed parental consent before posting. */
export type AgeBand = "under13" | "teen" | "adult";
export type ConsentStatus = "not_required" | "pending" | "granted";

export const AVATAR_COLORS = ["teal", "coral", "sun", "leaf", "sky", "grape", "berry", "ink"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

/** Generated avatar — students never upload photos. `emoji` is a key of EMOJI in `@/lib/emoji`. */
export type AvatarConfig = {
  emoji: string;
  color: AvatarColor;
};

export const DEFAULT_AVATAR: AvatarConfig = { emoji: "fox", color: "teal" };

/** The narrow user shape exposed to app code (never includes email or secrets). */
export type SessionUser = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  grade: number | null;
  ageBand: AgeBand;
  consentStatus: ConsentStatus;
  avatar: AvatarConfig;
  mustChangePassword: boolean;
  banned: boolean;
};

export const PERMISSIONS = [
  "content.post",
  "content.moderate",
  "blog.write",
  "blog.publish",
  "meetings.manage",
  "live.host",
  "courses.manage",
  "quizzes.manage",
  "volunteer.approve",
  "users.manage",
  "invites.manage",
  "settings.manage",
  "audit.view",
  "games.play",
  "learn.use",
  "rewards.earn",
  "feedback.submit",
  "feedback.manage",
  "classes.manage",
  "classes.manage_all",
  "events.manage",
  "announcements.publish",
  "announcements.publish_public",
  "resources.manage",
  "insights.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];
