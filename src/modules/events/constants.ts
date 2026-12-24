/**
 * Events constants, labels and limits. Client-safe, and imported by `schema.ts` (which drizzle-kit loads
 * outside Next.js), so keep runtime imports out of this file.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { ContentStatus } from "@/lib/moderation/types";
import type { Tone } from "@/lib/tones";

export const EVENT_KINDS = ["workshop", "talk", "competition", "service", "social", "field_trip", "showcase", "other"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** Labels plus the look a new event of this kind starts with. */
export const EVENT_KIND_META: Record<EventKind, { label: string; plural: string; emoji: EmojiName; tone: Tone }> = {
  workshop: { label: "Workshop", plural: "Workshops", emoji: "writing-hand", tone: "berry" },
  talk: { label: "Talk", plural: "Talks", emoji: "microphone", tone: "coral" },
  competition: { label: "Competition", plural: "Competitions", emoji: "trophy", tone: "sun" },
  service: { label: "Service project", plural: "Service projects", emoji: "handshake", tone: "leaf" },
  social: { label: "Social", plural: "Socials", emoji: "party-popper", tone: "sky" },
  field_trip: { label: "Field trip", plural: "Field trips", emoji: "compass", tone: "teal" },
  showcase: { label: "Showcase", plural: "Showcases", emoji: "clapping-hands", tone: "grape" },
  other: { label: "Event", plural: "Other events", emoji: "calendar", tone: "teal" },
};

export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_AUDIENCES = ["members", "public"] as const;
export type EventAudience = (typeof EVENT_AUDIENCES)[number];

export const EVENT_AUDIENCE_META: Record<EventAudience, { label: string; hint: string }> = {
  members: { label: "Members only", hint: "Shown in the hub to people who are signed in." },
  public: { label: "Public", hint: "Also on the public website, where families and visitors can read about it. Only members sign up." },
};

export const REGISTRATION_STATUSES = ["registered", "waitlisted", "cancelled"] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const ATTENDANCE_METHODS = ["code", "staff"] as const;
export type AttendanceMethod = (typeof ATTENDANCE_METHODS)[number];

export const IDEA_OUTCOMES = ["open", "planned", "declined"] as const;
export type IdeaOutcome = (typeof IDEA_OUTCOMES)[number];

export const IDEA_OUTCOME_META: Record<IdeaOutcome, { label: string; tone: Tone }> = {
  open: { label: "Open for votes", tone: "sky" },
  planned: { label: "Planned", tone: "leaf" },
  declined: { label: "Not this time", tone: "ink" },
};

/** Moderation source type (also the report `targetType`). */
export const EVENT_IDEA_TYPE = "event_idea";

/** The online room is shown to people who are signed up from this long before the start until the end. */
export const ROOM_OPENS_MINUTES = 15;

/** How long staff can keep check-in open (minutes). */
export const CHECK_IN_DURATIONS = [15, 30, 60] as const;
export type CheckInDuration = (typeof CHECK_IN_DURATIONS)[number];

export const CHECK_IN_CODE_LENGTH = 6;
/** Code attempts per member: 10 per 10 minutes, like club meetings. */
export const CHECK_IN_ATTEMPTS = { limit: 10, windowSec: 10 * 60 } as const;

/** Rounds of notices to everyone signed up for an event: a new time or place, cancelled, back on. */
export const NOTICE_ROUNDS = { limit: 6, windowSec: 60 * 60 } as const;

/** Attending this many events earns the "Always There" badge. */
export const REGULAR_EVENTS = 5;

export const EVENT_LIMITS = {
  titleMin: 3,
  title: 100,
  summaryMin: 10,
  summary: 200,
  description: 8000,
  location: 120,
  url: 500,
  familyNote: 800,
  capacity: 500,
  reasonMin: 3,
  reason: 300,
  recap: 12_000,
  roleTitleMin: 2,
  roleTitle: 60,
  roleDescription: 200,
  roleSlots: 50,
  /** Helper roles per event. */
  roles: 12,
  ideaTitleMin: 5,
  ideaTitle: 100,
  ideaDetails: 1500,
  ideaNoteMin: 3,
  ideaNote: 300,
  /** Longest event staff can add (calendar days from the first to the last day). */
  maxDays: 7,
  /** Events can be added this many days back (to record something that already happened)… */
  pastDays: 90,
  /** …and this many days ahead. */
  futureDays: 400,
} as const;

/** Curated Fluent emoji for event pages (keys from `@/lib/emoji`). */
export const EVENT_EMOJIS = [
  "confetti-ball",
  "party-popper",
  "microphone",
  "megaphone",
  "speech-balloon",
  "writing-hand",
  "open-book",
  "newspaper",
  "light-bulb",
  "puzzle-piece",
  "trophy",
  "star",
  "clapping-hands",
  "handshake",
  "people-hugging",
  "seedling",
  "classical-building",
  "ballot-box",
  "globe",
  "map",
  "compass",
  "artist-palette",
  "pizza",
  "calendar",
] as const satisfies readonly EmojiName[];

export const EVENT_TONES = ["teal", "coral", "sun", "leaf", "sky", "grape", "berry"] as const satisfies readonly Tone[];

/** Slugs that are pages next to `/hub/events/[slug]`; an event never gets one of them. */
export const RESERVED_SLUGS: readonly string[] = ["check-in", "ideas", "new"];

/** Views on the staff list (`/admin/events?view=`); ideas have their own page. */
export const STAFF_VIEWS = ["upcoming", "drafts", "past"] as const;
export type StaffView = (typeof STAFF_VIEWS)[number];

/** Filters on the idea board (`/hub/events/ideas?show=`). */
export const IDEA_FILTERS = ["open", "planned", "declined", "mine"] as const;
export type IdeaFilter = (typeof IDEA_FILTERS)[number];

/** Taken off the board by a moderator, or never approved: only the author and moderators still see these ideas. */
export const OFF_BOARD_STATUSES: readonly ContentStatus[] = ["hidden", "rejected"];

/** Filters on the organizers' idea board (`/admin/events/ideas?show=`): the answers, and what is off the board. */
export const STAFF_IDEA_FILTERS = [...IDEA_OUTCOMES, "hidden"] as const;
export type StaffIdeaFilter = (typeof STAFF_IDEA_FILTERS)[number];

export const IDEAS_PER_PAGE = 20;
/** Past events shown before "Show all past events". */
export const PAST_PREVIEW = 6;
