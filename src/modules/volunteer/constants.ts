/**
 * Volunteer module constants (client-safe): categories, log statuses, limits and labels.
 */
import type { BadgeId } from "@/lib/badges/catalog";
import type { EmojiName } from "@/lib/emoji";
import type { Tone } from "@/lib/tones";

export const OPPORTUNITY_CATEGORIES = ["environment", "community", "education", "civic", "arts", "health"] as const;
export type OpportunityCategory = (typeof OPPORTUNITY_CATEGORIES)[number];

export const CATEGORY_META: Record<OpportunityCategory, { label: string; emoji: EmojiName; tone: Tone; blurb: string }> = {
  environment: { label: "Environment", emoji: "seedling", tone: "leaf", blurb: "Parks, trails, streams and gardens" },
  community: { label: "Community", emoji: "handshake", tone: "coral", blurb: "Food, shelter, animals and neighbors" },
  education: { label: "Education", emoji: "books", tone: "sky", blurb: "Libraries, tutoring and hands-on learning" },
  civic: { label: "Civic", emoji: "classical-building", tone: "teal", blurb: "Councils, boards and how government works" },
  arts: { label: "Arts", emoji: "artist-palette", tone: "grape", blurb: "Theater, music and creative projects" },
  health: { label: "Health", emoji: "sparkling-heart", tone: "berry", blurb: "Hospitals and caring for others" },
};

export const OPPORTUNITY_SOURCES = ["content", "staff"] as const;
export type OpportunitySource = (typeof OPPORTUNITY_SOURCES)[number];

export const LOG_STATUSES = ["pending", "approved", "rejected"] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];

export const LOG_STATUS_META: Record<LogStatus, { label: string; tone: Tone; description: string }> = {
  pending: { label: "Waiting for review", tone: "sun", description: "The club advisor will review it soon." },
  approved: { label: "Approved", tone: "leaf", description: "Counted on your service record." },
  rejected: { label: "Not approved", tone: "coral", description: "Read the advisor's note, then log it again if you need to." },
};

export const REVIEW_DECISIONS = ["approve", "reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** Select value for "the organization isn't in our list". */
export const OTHER_ORGANIZATION = "other";

/** Ids that would collide with static routes under /volunteer. */
export const RESERVED_OPPORTUNITY_IDS: readonly string[] = ["hours", "summary", "new", "log", "admin"];

export const VOLUNTEER_LIMITS = {
  minHours: 0.25,
  maxHours: 12,
  /** Total pending + approved hours one member can log for a single day. */
  maxHoursPerDay: 12,
  /** How far back a member can log service (days). */
  maxLogAgeDays: 365,
  organization: 120,
  activityMin: 3,
  activity: 200,
  reflection: 1000,
  reviewNoteMin: 3,
  reviewNote: 500,
  listingOrg: 120,
  listingTitle: 120,
  listingDescription: 600,
  listingAge: 200,
  listingLocation: 200,
  listingUrl: 500,
  listingNotes: 1000,
} as const;

/** Ages a member can filter by (grades 6–11 are roughly ages 11–17). */
export const AGE_FILTERS = [11, 12, 13, 14, 15, 16, 17] as const;

/** Badges awarded by total approved hours (see `awardBadge`). */
export const HOUR_BADGES: readonly { hours: number; badgeId: BadgeId }[] = [
  { hours: 5, badgeId: "volunteer-5" },
  { hours: 20, badgeId: "volunteer-20" },
];

/** Members-facing name of the reviewer role (only admins hold `volunteer.approve`). */
export const REVIEWER_LABEL = "club advisor";
