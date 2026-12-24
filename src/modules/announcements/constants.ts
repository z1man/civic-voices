/** Announcement vocabulary shared by the server, the editor and the public news pages. Client-safe. */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { Tone } from "@/lib/tones";

export const ANNOUNCEMENT_CATEGORIES = ["news", "reminder", "deadline", "celebration", "safety"] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export type CategoryMeta = {
  label: string;
  /** Filter chip and list heading. */
  plural: string;
  emoji: EmojiName;
  tone: Tone;
  /** When to pick it (editor). */
  hint: string;
};

export const CATEGORY_META: Record<AnnouncementCategory, CategoryMeta> = {
  news: { label: "News", plural: "News", emoji: "megaphone", tone: "teal", hint: "Plans, changes, and what's new in the club" },
  reminder: { label: "Reminder", plural: "Reminders", emoji: "bell", tone: "sky", hint: "Something that's coming up soon" },
  deadline: { label: "Deadline", plural: "Deadlines", emoji: "alarm-clock", tone: "sun", hint: "A date people need to act by" },
  celebration: { label: "Celebration", plural: "Celebrations", emoji: "party-popper", tone: "berry", hint: "Milestones, results, and thank-yous" },
  safety: { label: "Safety", plural: "Safety", emoji: "shield", tone: "coral", hint: "Closures, rules, and anything about staying safe" },
};

/** Who can read a post, from widest to narrowest. The rules live in `access.ts` and `visibility.ts`. */
export const ANNOUNCEMENT_AUDIENCES = ["public", "members", "leaders"] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const AUDIENCE_META: Record<AnnouncementAudience, { label: string; who: string; visible: string; hint: string }> = {
  public: {
    label: "Public",
    who: "Everyone on the internet",
    visible: "Visible to everyone on the internet",
    hint: "On the public news page and its RSS feed, and on every member's notice board.",
  },
  members: {
    label: "Members",
    who: "Everyone who signs in",
    visible: "Visible to everyone who signs in",
    hint: "Members, leaders, alumni, guests, and the advisor. Never on the public site.",
  },
  leaders: {
    label: "Leaders",
    who: "Student leaders and the advisor",
    visible: "Visible to student leaders and the advisor only",
    hint: "For planning and staff notes. Members never see it.",
  },
};

/** What is stored. `publish_at` and `expires_at` decide the rest (see `phaseOf`). */
export const ANNOUNCEMENT_STATUSES = ["draft", "published", "archived"] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

/** Where a post is in its life at a given moment. */
export type AnnouncementPhase = "draft" | "scheduled" | "live" | "expired" | "archived";

export const PHASE_META: Record<AnnouncementPhase, { label: string; description: string }> = {
  draft: { label: "Draft", description: "Only leaders and the advisor can see it, here in the console." },
  scheduled: { label: "Scheduled", description: "It goes live by itself. Until then only leaders and the advisor can see it." },
  live: { label: "Published", description: "Its audience can read it right now." },
  expired: { label: "Expired", description: "Its end date has passed, so nobody outside the console can see it." },
  archived: { label: "Archived", description: "It was taken down. Nobody outside the console can see it." },
};

/** Tabs on /admin/announcements. "Archived" also lists expired posts: both are off the notice board. */
export const STAFF_VIEWS = ["published", "scheduled", "drafts", "archived"] as const;
export type StaffView = (typeof STAFF_VIEWS)[number];

export const ANNOUNCEMENT_LIMITS = {
  titleMin: 3,
  title: 120,
  summary: 240,
  body: 10_000,
  linkUrl: 500,
  linkLabel: 40,
  /** How far ahead a post can be scheduled or set to expire. */
  daysAhead: 366,
} as const;

/** Prefilled wall-clock times (club time) when someone picks a date. */
export const DEFAULT_PUBLISH_TIME = "08:00";
export const DEFAULT_EXPIRY_TIME = "23:59";

export const MEMBER_PAGE_SIZE = 15;
export const NEWS_PAGE_SIZE = 9;
export const STAFF_PAGE_SIZE = 20;

/** Refusing a save that started from an older version (another person's, or another tab's). */
export const CONFLICT =
  "This announcement was changed after you opened it. Nothing was saved. Open the latest version, then add your changes again.";

/** `notifications.type` of the one-time notice each announcement sends. */
export const NOTIFICATION_TYPE = "announcement";
