/**
 * Shared auth/profile validation (zod). Client-safe: imported by the auth forms for hints and by the
 * server actions for the authoritative check.
 */
import { z } from "zod";
import { EMOJI_GROUPS } from "@/lib/emoji-manifest";
import { AVATAR_COLORS, type AgeBand, type AvatarConfig } from "./types";

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_PATTERN = /^[a-z0-9_]+$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 100;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 40;
export const GRADES = [6, 7, 8, 9, 10, 11, 12] as const;

/** Usernames nobody can sign up with (the seeded admin account is created by the seed script). */
export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "advisor",
  "civicvoices",
  "civic_voices",
  "help",
  "leader",
  "me",
  "mod",
  "moderator",
  "null",
  "root",
  "staff",
  "support",
  "system",
  "undefined",
]);

/** Avatar emoji keys a member can choose (animals). */
export const AVATAR_EMOJIS: readonly string[] = EMOJI_GROUPS.avatars;

const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const URL_LIKE = /(?:https?:\/\/|www\.)|\b[a-z0-9-]+\.(?:com|net|org|io|gg|me|tv|app|co|us|ly|xyz)\b/i;
const PHONE_LIKE = /(?:\d[\s().-]*){7,}/;

export const usernameSchema = z
  .string({ error: "Choose a username." })
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN, { error: `Use at least ${USERNAME_MIN} characters.` })
  .max(USERNAME_MAX, { error: `Use at most ${USERNAME_MAX} characters.` })
  .regex(USERNAME_PATTERN, { error: "Use only lowercase letters, numbers, and underscores." });

export const displayNameSchema = z
  .string({ error: "Enter a display name." })
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(DISPLAY_NAME_MIN, { error: `Use at least ${DISPLAY_NAME_MIN} characters.` })
      .max(DISPLAY_NAME_MAX, { error: `Use at most ${DISPLAY_NAME_MAX} characters.` })
      .refine((value) => /\p{L}/u.test(value), { error: "Include at least one letter." })
      .refine((value) => !EMAIL_LIKE.test(value), { error: "Please don't include an email address." })
      .refine((value) => !PHONE_LIKE.test(value), { error: "Please don't include a phone number." })
      .refine((value) => !URL_LIKE.test(value), { error: "Please don't include a link." }),
  );

export const passwordSchema = z
  .string({ error: "Enter a password." })
  .min(PASSWORD_MIN, { error: `Use at least ${PASSWORD_MIN} characters.` })
  .max(PASSWORD_MAX, { error: `Use at most ${PASSWORD_MAX} characters.` });

/** Form value "" (adult / alumni) → null; "6".."12" → number. */
export const gradeSchema = z
  .union([z.literal(""), z.coerce.number().int()], { error: "Choose your grade." })
  .transform((value) => (value === "" ? null : value))
  .refine((value) => value === null || (GRADES as readonly number[]).includes(value), {
    error: "Choose a grade from 6 to 12, or Adult / alumni.",
  });

export const avatarSchema = z.object({
  emoji: z.string().refine((value) => AVATAR_EMOJIS.includes(value), { error: "Pick one of the avatars." }),
  color: z.enum(AVATAR_COLORS, { error: "Pick one of the colors." }),
}) satisfies z.ZodType<AvatarConfig>;

/**
 * Sign-up form (server-side authoritative schema). `grade` "" means Adult / alumni, which also makes
 * `ageBand` "adult"; students answer "Are you 13 or older?" (`ageBand` "teen" or "under13").
 */
export const signUpSchema = z
  .object({
    inviteCode: z.string({ error: "Enter your invite code." }).trim().min(1, { error: "Enter your invite code." }).max(40),
    displayName: displayNameSchema,
    username: usernameSchema,
    password: passwordSchema,
    grade: gradeSchema,
    ageBand: z.string().optional(),
    // An unchecked checkbox sends nothing at all, so this must be required (not optional + refine).
    agreeGuidelines: z.enum(["on", "true"], { error: "Please agree to the community guidelines." }),
    avatarEmoji: z.string().optional(),
    avatarColor: z.string().optional(),
  })
  .refine((value) => value.grade === null || value.ageBand === "teen" || value.ageBand === "under13", {
    path: ["ageBand"],
    error: "Let us know if you're 13 or older.",
    // Together with the problems of the other fields, as soon as there is a grade.
    when: ({ value }) => typeof (value as { grade?: unknown }).grade === "number",
  })
  .transform((value) => ({
    ...value,
    ageBand: (value.grade === null ? "adult" : value.ageBand) as AgeBand,
  }));

export const signInSchema = z.object({
  username: z.string({ error: "Enter your username." }).trim().toLowerCase().min(1, { error: "Enter your username." }).max(64),
  password: z.string({ error: "Enter your password." }).min(1, { error: "Enter your password." }).max(PASSWORD_MAX * 2),
  next: z.string().max(512).optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: "Enter your current password." }).min(1, { error: "Enter your current password." }),
    newPassword: passwordSchema,
    confirmPassword: z.string({ error: "Type the new password again." }),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword !== value.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "The two new passwords don't match." });
    }
    if (value.newPassword === value.currentPassword) {
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "Choose a password you haven't used here before." });
    }
  });

/**
 * A safe, same-site relative redirect target, or `null`. Rejects absolute URLs, protocol-relative
 * `//host` paths, backslashes and auth pages (to avoid loops).
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const next = value.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.length > 512) return null;
  for (let i = 0; i < next.length; i++) {
    if (next.charCodeAt(i) < 0x20) return null;
  }
  const path = next.split(/[?#]/)[0];
  if (["/login", "/signup", "/change-password"].includes(path)) return null;
  return next;
}
