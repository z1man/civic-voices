/**
 * Random, human-friendly codes. Client-safe (uses Web Crypto via nanoid).
 *
 * The alphabet leaves out look-alike characters (0/O, 1/I/L) so codes are easy to read aloud,
 * copy from a projector, or type on a phone.
 */
import { customAlphabet } from "nanoid";

/** Unambiguous uppercase alphabet: no 0, 1, I, L, O. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const group = customAlphabet(CODE_ALPHABET, 4);

/** Invite code like `"CIVIC-7KQ2-M9XP"` (~40 bits of randomness). */
export function inviteCode(): string {
  return `CIVIC-${group()}-${group()}`;
}

/** Matches a well-formed invite code after `normalizeInviteCode`. */
export const INVITE_CODE_PATTERN = /^CIVIC-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;

/**
 * Normalize what a person typed into the canonical invite-code form: trims, uppercases, removes
 * spaces, and re-inserts dashes (`"civic 7kq2m9xp"` → `"CIVIC-7KQ2-M9XP"`). Unknown shapes are
 * returned uppercased/trimmed so a lookup simply fails.
 */
export function normalizeInviteCode(input: string): string {
  const compact = input.toUpperCase().replace(/[\s\-_–—.]+/g, "");
  const match = /^CIVIC([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(compact);
  if (match) return `CIVIC-${match[1]}-${match[2]}`;
  return input.trim().toUpperCase();
}

/** Short code from the unambiguous alphabet (default 6 chars), e.g. for join codes. */
export function shortCode(length = 6): string {
  return customAlphabet(CODE_ALPHABET, length)();
}

/** Numeric PIN (default 6 digits, may start with 0), e.g. for live-quiz rooms. */
export function numericPin(length = 6): string {
  return customAlphabet("0123456789", length)();
}
