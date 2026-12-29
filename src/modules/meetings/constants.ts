/**
 * Meetings constants and labels. Client-safe (types only from elsewhere), and imported by `schema.ts`,
 * so keep runtime imports out of this file.
 */
import type { EmojiName } from "@/lib/emoji";
import type { Tone } from "@/lib/tones";

export const MEETING_KINDS = ["regular", "special"] as const;
export type MeetingKind = (typeof MEETING_KINDS)[number];

export const MEETING_STATUSES = ["scheduled", "cancelled"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const RSVP_RESPONSES = ["going", "maybe", "not_going"] as const;
export type RsvpResponse = (typeof RSVP_RESPONSES)[number];

export const ATTENDANCE_METHODS = ["code", "staff"] as const;
export type AttendanceMethod = (typeof ATTENDANCE_METHODS)[number];

/** How long staff can keep check-in open (minutes). */
export const CHECK_IN_DURATIONS = [15, 30, 60] as const;
export type CheckInDuration = (typeof CHECK_IN_DURATIONS)[number];

export const CHECK_IN_CODE_LENGTH = 6;
/** Matches a normalized check-in code (the unambiguous alphabet of `shortCode()` in `@/lib/codes`). */
export const CHECK_IN_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{6}$/;
/** Code attempts per member (spec: 10 per 10 minutes). */
export const CHECK_IN_ATTEMPTS = { limit: 10, windowSec: 10 * 60 } as const;

/** A month needs at least this many held meetings before "Perfect Attendance" can be earned. */
export const PERFECT_MONTH_MIN_MEETINGS = 2;

/** Title of a meeting without a plan (see `src/config/term-plan.ts`). */
export const DEFAULT_MEETING_TITLE = "Club meeting";

/** Reason the seed uses when a date disappears from `CLUB.schedule` (e.g. a new school holiday). */
export const SCHEDULE_CANCEL_REASON = "No club meeting this week (school calendar).";

export const MEETING_LIMITS = {
  titleMin: 3,
  title: 100,
  locationMin: 2,
  location: 120,
  agenda: 8000,
  minutes: 12000,
  reasonMin: 3,
  reason: 300,
  /** Longest meeting staff can schedule (hours). */
  maxHours: 6,
  /** Special meetings can be added this many days back (to record a session that already happened). */
  pastDays: 30,
  /** …and up to this many days ahead. */
  futureDays: 400,
} as const;

export const RSVP_META: Record<RsvpResponse, { label: string; mine: string; emoji: EmojiName; tone: Tone }> = {
  going: { label: "Going", mine: "You're going", emoji: "check-mark", tone: "leaf" },
  maybe: { label: "Maybe", mine: "You said maybe", emoji: "thinking-face", tone: "sun" },
  not_going: { label: "Can't make it", mine: "You can't make it", emoji: "cross-mark", tone: "ink" },
};

export const ATTENDANCE_METHOD_LABELS: Record<AttendanceMethod, string> = {
  code: "Checked in with the code",
  staff: "Marked present by a leader",
};

/** Views on the staff term overview (`/admin/meetings?view=`). */
export const ADMIN_VIEWS = ["upcoming", "past", "all"] as const;
export type AdminView = (typeof ADMIN_VIEWS)[number];
