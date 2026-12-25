/**
 * Pure hub logic (client-safe, unit tested): greetings in club time, the next-meeting summary,
 * Explore tiles, badge status and progress, the level ladder, XP-history formatting and day grouping.
 * No database or request access here — see `queries.ts` (reads) and `profile.ts` (writes).
 */
import { listMeetingDates } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import type { ConsentStatus, Role, SessionUser } from "@/lib/auth/types";
import { USERNAME_MAX, USERNAME_MIN, USERNAME_PATTERN } from "@/lib/auth/validation";
import {
  BADGES,
  BADGE_CATEGORY_LABELS,
  LEVEL_BADGES,
  STREAK_BADGES,
  getBadge,
  type BadgeCategory,
  type BadgeDef,
} from "@/lib/badges/catalog";
import type { RewardReason } from "@/lib/economy";
import type { EmojiName } from "@/lib/emoji";
import { levelForXp, xpForLevel } from "@/lib/levels";
import { clubDateTime, clubDayKey, formatClub, nextMeetingFrom } from "@/lib/time";
import { APP_NAV, NAV_GROUPS, SHOW_COINS, type ModuleId, type NavGroupId, type NavItem } from "@/modules/registry";
import { BADGE_MODULES, BUILT_MODULES, isModuleBuilt } from "./config";

const nf = new Intl.NumberFormat("en-US");

/** "1,234" */
export function formatNumber(value: number): string {
  return nf.format(value);
}

/** "1 week" / "3 weeks" */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;
}

/** Days since the Unix epoch for a club day key ("2027-01-05"). */
function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Whole calendar days from one club day key to another (positive when `toKey` is later). */
export function daysBetween(fromKey: string, toKey: string): number {
  return dayNumber(toKey) - dayNumber(fromKey);
}

// ---------------------------------------------------------------------------------------------
// Greeting
// ---------------------------------------------------------------------------------------------

export type DayPart = "morning" | "afternoon" | "evening" | "night";

/** Part of the day in club time (America/Los_Angeles), whatever the server's time zone. */
export function dayPart(now: Date = new Date()): DayPart {
  const hour = Number(formatClub(now, "H"));
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

const SALUTATIONS: Record<DayPart, { text: string; emoji: EmojiName }> = {
  morning: { text: "Good morning", emoji: "sun" },
  afternoon: { text: "Good afternoon", emoji: "waving-hand" },
  evening: { text: "Good evening", emoji: "glowing-star" },
  night: { text: "Hello", emoji: "owl" },
};

const HONORIFIC = /^(mr|mrs|ms|mx|dr|prof|coach)\.?$/i;

/**
 * The name to greet: a student's first name ("Maya R." → "Maya"); adults keep their full display
 * name ("Ms. Liu", "Club Advisor").
 */
export function greetingName(displayName: string, role?: Role): string {
  const name = displayName.replace(/\s+/g, " ").trim();
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 0) return "friend";
  if (HONORIFIC.test(parts[0]) && parts.length > 1) return `${parts[0]} ${parts[1]}`;
  if (role === "admin" || role === "guest") return name;
  return parts[0];
}

export type Greeting = { salutation: string; name: string; emoji: EmojiName; part: DayPart };

export function greetingFor(user: Pick<SessionUser, "displayName" | "role">, now: Date = new Date()): Greeting {
  const part = dayPart(now);
  const { text, emoji } = SALUTATIONS[part];
  return { salutation: text, name: greetingName(user.displayName, user.role), emoji, part };
}

const ENCOURAGEMENTS = [
  "Every voice makes our club stronger.",
  "Small steps each week add up to big confidence.",
  "Curious questions make the best conversations.",
  "Your ideas can help shape our community.",
  "Practice, share, and cheer each other on.",
  "Speak up, listen well, and keep growing.",
] as const;

/** One friendly line under the greeting — meeting-day news first, otherwise a daily encouragement. */
export function hubTagline(now: Date, meeting: Pick<MeetingSummary, "status" | "start"> | null): string {
  if (meeting?.status === "live") return "Club is meeting right now — come on in!";
  if (meeting?.status === "today") return `Club meets today at ${formatClub(meeting.start, "h:mm a")} — see you there!`;
  if (dayPart(now) === "night") return "Up late? Get some rest — everything will still be here tomorrow.";
  return ENCOURAGEMENTS[dayNumber(clubDayKey(now)) % ENCOURAGEMENTS.length];
}

// ---------------------------------------------------------------------------------------------
// Next meeting from the CLUB schedule — the fallback until the meetings module's table has rows
// ---------------------------------------------------------------------------------------------

export type MeetingStatus = "live" | "today" | "upcoming";

export type MeetingSummary = {
  /** Club-local date, e.g. "2027-01-05". */
  date: string;
  start: Date;
  end: Date;
  status: MeetingStatus;
  /** Club days from today until the meeting (0 = today). */
  daysUntil: number;
  /** 1-based position in the term, and the number of meetings in the term. */
  number: number;
  total: number;
};

/** The meeting in progress or the next one, or null once the term's last meeting has ended. */
export function summarizeNextMeeting(now: Date = new Date(), dates: readonly string[] = listMeetingDates()): MeetingSummary | null {
  const slot = nextMeetingFrom(dates, now);
  if (!slot) return null;
  const sorted = [...dates].sort();
  const daysUntil = Math.max(0, daysBetween(clubDayKey(now), slot.date));
  const status: MeetingStatus = now.getTime() >= slot.start.getTime() ? "live" : daysUntil === 0 ? "today" : "upcoming";
  return { ...slot, status, daysUntil, number: sorted.indexOf(slot.date) + 1, total: sorted.length };
}

/** "Happening now" · "Today" · "Tomorrow" · "In 6 days" · "In about 5 weeks" */
export function meetingCountdown(meeting: Pick<MeetingSummary, "status" | "daysUntil">): string {
  if (meeting.status === "live") return "Happening now";
  if (meeting.status === "today") return "Today";
  if (meeting.daysUntil === 1) return "Tomorrow";
  if (meeting.daysUntil < 14) return `In ${meeting.daysUntil} days`;
  return `In about ${Math.round(meeting.daysUntil / 7)} weeks`;
}

// ---------------------------------------------------------------------------------------------
// Explore grid
// ---------------------------------------------------------------------------------------------

/** A serializable APP_NAV entry (no icon component). */
export type ExploreTile = Pick<NavItem, "module" | "label" | "href" | "description" | "tone" | "emoji">;
export type ExploreGroup = { id: NavGroupId; label: string; tiles: ExploreTile[] };

/**
 * Live APP_NAV modules the member may open (permission-filtered like the sidebar), grouped like the
 * sidebar without the "Home" group. Groups with nothing live are dropped.
 */
export function exploreGroups(
  user: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  built: readonly ModuleId[] = BUILT_MODULES,
): ExploreGroup[] {
  return NAV_GROUPS.filter((group) => group.id !== "home")
    .map((group) => ({
      id: group.id,
      label: group.label,
      tiles: APP_NAV.filter(
        (item) => item.group === group.id && isModuleBuilt(item.module, built) && (!item.permission || can(user, item.permission)),
      ).map((item) => ({
        module: item.module,
        label: item.label,
        href: item.href,
        description: item.description,
        tone: item.tone,
        emoji: item.emoji,
      })),
    }))
    .filter((group) => group.tiles.length > 0);
}

// ---------------------------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------------------------

export type BadgeProgress = { current: number; target: number; unit: "level" | "week" };

export type BadgeStatus = {
  badge: BadgeDef;
  earned: boolean;
  awardedAt: Date | null;
  /** The module that awards it (null = awarded automatically). */
  module: ModuleId | null;
  /** False while the awarding module hasn't opened yet. */
  available: boolean;
  /** Progress toward automatic level/streak badges that aren't earned yet. */
  progress: BadgeProgress | null;
};

export type ProgressStats = { level: number; weeklyStreak: number };

/** Progress toward a level or weekly-streak badge (null for badges earned elsewhere). */
export function badgeProgress(badgeId: string, stats: ProgressStats): BadgeProgress | null {
  const level = LEVEL_BADGES.find((b) => b.badgeId === badgeId);
  if (level) return { current: Math.min(stats.level, level.level), target: level.level, unit: "level" };
  const streak = STREAK_BADGES.find((b) => b.badgeId === badgeId);
  if (streak) return { current: Math.min(stats.weeklyStreak, streak.weeks), target: streak.weeks, unit: "week" };
  return null;
}

/** Every catalog badge with earned/locked state, availability and progress. Catalog order. */
export function badgeStatuses(
  earned: readonly { badge: Pick<BadgeDef, "id">; awardedAt: Date }[],
  stats: ProgressStats,
  built: readonly ModuleId[] = BUILT_MODULES,
): BadgeStatus[] {
  const earnedAt = new Map(earned.map((e) => [e.badge.id, e.awardedAt] as const));
  return BADGES.map((badge): BadgeStatus => {
    const owner = BADGE_MODULES[badge.id] ?? null;
    const awardedAt = earnedAt.get(badge.id) ?? null;
    return {
      badge,
      earned: awardedAt !== null,
      awardedAt,
      module: owner,
      available: owner === null || isModuleBuilt(owner, built),
      progress: awardedAt ? null : badgeProgress(badge.id, stats),
    };
  });
}

/** Category order on the achievements page — milestones first (they're earnable from day one). */
export const BADGE_CATEGORY_ORDER: readonly BadgeCategory[] = ["milestone", "learn", "community", "club", "play"];

export type BadgeGroup = { category: BadgeCategory; label: string; badges: BadgeStatus[]; earned: number };

export function groupBadges(statuses: readonly BadgeStatus[]): BadgeGroup[] {
  return BADGE_CATEGORY_ORDER.map((category) => {
    const badges = statuses.filter((s) => s.badge.category === category);
    return { category, label: BADGE_CATEGORY_LABELS[category], badges, earned: badges.filter((b) => b.earned).length };
  }).filter((group) => group.badges.length > 0);
}

/** The locked badge closest to being earned (level/streak progress), or null. */
export function nextBadgeGoal(statuses: readonly BadgeStatus[]): BadgeStatus | null {
  const remaining = (s: BadgeStatus) => (s.progress ? 1 - s.progress.current / s.progress.target : 1);
  const candidates = statuses.filter((s) => !s.earned && s.available && s.progress);
  return [...candidates].sort((a, b) => remaining(a) - remaining(b))[0] ?? null;
}

/** "2 of 4 weeks" · "Level 3 of 5" */
export function progressLabel(progress: BadgeProgress): string {
  return progress.unit === "week"
    ? `${progress.current} of ${plural(progress.target, "week")}`
    : `Level ${progress.current} of ${progress.target}`;
}

// ---------------------------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------------------------

export type LadderStep = {
  level: number;
  /** Total XP at which this level starts. */
  xp: number;
  state: "reached" | "current" | "upcoming";
  /** Milestone badge earned on reaching this level, if any. */
  badge: BadgeDef | null;
};

/** Levels 1…`through` (extended past the member's level so the next two are always visible). */
export function levelLadder(xp: number, through = 10): LadderStep[] {
  const current = levelForXp(xp).level;
  const last = Math.max(through, current + 2);
  const steps: LadderStep[] = [];
  for (let level = 1; level <= last; level++) {
    const milestone = LEVEL_BADGES.find((b) => b.level === level);
    steps.push({
      level,
      xp: xpForLevel(level),
      state: level < current ? "reached" : level === current ? "current" : "upcoming",
      badge: milestone ? (getBadge(milestone.badgeId) ?? null) : null,
    });
  }
  return steps;
}

type XpWay = { reason: RewardReason; module: ModuleId | null; label: string; emoji: EmojiName };

/** Every way to earn XP, shown on the achievements page with live amounts from `REWARDS`. */
export const XP_GUIDE: readonly { title: string; ways: readonly XpWay[] }[] = [
  {
    title: "Learning",
    ways: [
      { reason: "class_attend", module: "classes", label: "Come to a class session", emoji: "school" },
      { reason: "assignment_submitted", module: "classes", label: "Turn in an assignment", emoji: "bookmark-tabs" },
      { reason: "lesson_complete", module: "learn", label: "Finish a lesson", emoji: "open-book" },
      { reason: "course_complete", module: "learn", label: "Finish a whole course", emoji: "graduation-cap" },
      { reason: "quiz_complete", module: "practice", label: "Finish a practice quiz", emoji: "clipboard" },
      { reason: "quiz_perfect", module: "practice", label: "Get every answer right (extra)", emoji: "hundred" },
      { reason: "daily_challenge", module: "practice", label: "Finish the daily challenge (extra)", emoji: "bullseye" },
      { reason: "live_quiz", module: "live", label: "Play in a live quiz", emoji: "high-voltage" },
      { reason: "speech_logged", module: "speech", label: "Log a practice speech", emoji: "microphone" },
      { reason: "writing_submitted", module: "writing", label: "Share a piece in the Writing Lab", emoji: "memo" },
    ],
  },
  {
    title: "Club life",
    ways: [
      { reason: "daily_login", module: null, label: "Visit your hub (once a day)", emoji: "house" },
      { reason: "meeting_attend", module: "meetings", label: "Come to a club meeting", emoji: "calendar" },
      { reason: "meeting_rsvp", module: "meetings", label: "Say if you're coming to a meeting", emoji: "raising-hands" },
      { reason: "event_attend", module: "events", label: "Come to a club event", emoji: "confetti-ball" },
      { reason: "event_register", module: "events", label: "Sign up for an event", emoji: "ticket" },
      { reason: "volunteer_hours", module: "volunteer", label: "Volunteer (per approved hour)", emoji: "handshake" },
    ],
  },
  {
    title: "Sharing and helping",
    ways: [
      { reason: "blog_published", module: "blog", label: "Get a blog post published", emoji: "newspaper" },
      { reason: "resource_shared", module: "resources", label: "Share a resource that gets approved", emoji: "books" },
      { reason: "qa_answer_accepted", module: "qa", label: "Have your answer accepted", emoji: "light-bulb" },
      { reason: "qa_answer", module: "qa", label: "Answer a question", emoji: "light-bulb" },
      { reason: "qa_question", module: "qa", label: "Ask a question", emoji: "red-question-mark" },
      { reason: "forum_post", module: "forum", label: "Start a discussion", emoji: "speech-balloon" },
      { reason: "forum_reply", module: "forum", label: "Reply in a discussion", emoji: "speech-balloon" },
      { reason: "feedback_given", module: "speech", label: "Give feedback on a speech", emoji: "writing-hand" },
      { reason: "peer_review", module: "writing", label: "Give feedback on someone's writing", emoji: "writing-hand" },
    ],
  },
];

// ---------------------------------------------------------------------------------------------
// XP history (the ledger) and day grouping
// ---------------------------------------------------------------------------------------------

const REASONS: Record<string, { label: string; emoji: EmojiName }> = {
  lesson_complete: { label: "Finished a lesson", emoji: "open-book" },
  course_complete: { label: "Completed a course", emoji: "graduation-cap" },
  quiz_complete: { label: "Finished a quiz", emoji: "clipboard" },
  quiz_perfect: { label: "Perfect quiz bonus", emoji: "hundred" },
  daily_challenge: { label: "Daily challenge", emoji: "bullseye" },
  live_quiz: { label: "Played a live quiz", emoji: "high-voltage" },
  meeting_rsvp: { label: "RSVP'd to a meeting", emoji: "calendar" },
  meeting_attend: { label: "Checked in at a meeting", emoji: "calendar" },
  forum_post: { label: "Started a forum thread", emoji: "speech-balloon" },
  forum_reply: { label: "Replied in the forum", emoji: "speech-balloon" },
  qa_question: { label: "Asked a question", emoji: "red-question-mark" },
  qa_answer: { label: "Answered a question", emoji: "light-bulb" },
  qa_answer_accepted: { label: "Your answer was accepted", emoji: "light-bulb" },
  blog_published: { label: "Blog post published", emoji: "newspaper" },
  speech_logged: { label: "Logged a practice speech", emoji: "microphone" },
  feedback_given: { label: "Gave speech feedback", emoji: "writing-hand" },
  writing_submitted: { label: "Shared a piece of writing", emoji: "memo" },
  peer_review: { label: "Reviewed a classmate's draft", emoji: "writing-hand" },
  volunteer_hours: { label: "Volunteer hours approved", emoji: "handshake" },
  class_attend: { label: "Attended a class", emoji: "school" },
  assignment_submitted: { label: "Turned in an assignment", emoji: "bookmark-tabs" },
  event_register: { label: "Signed up for an event", emoji: "ticket" },
  event_attend: { label: "Attended an event", emoji: "confetti-ball" },
  resource_shared: { label: "Shared a resource", emoji: "books" },
  yearbook_signature: { label: "Signed a yearbook page", emoji: "fountain-pen" },
  game_played: { label: "Played an arcade game", emoji: "video-game" },
  farm_harvest: { label: "Harvested crops", emoji: "seedling" },
  farm_help: { label: "Helped water a classmate's farm", emoji: "droplet" },
  farm_sell: { label: "Sold crops", emoji: "basket" },
  kitchen_cook: { label: "Cooked a dish", emoji: "cooking" },
  kitchen_order: { label: "Filled a kitchen order", emoji: "fork-and-knife-with-plate" },
  daily_login: { label: "Checked in at your hub", emoji: "house" },
  badge: { label: "Badge bonus", emoji: "sports-medal" },
  admin_grant: { label: "A gift from the advisor", emoji: "sparkles" },
  shop_purchase: { label: "Shop purchase", emoji: "shopping-cart" },
};

/** Friendly label + emoji for a ledger reason (badge bonuses name the badge). */
export function describeReason(reason: string, refType: string | null, refId: string | null): { label: string; detail: string | null; emoji: EmojiName } {
  if (reason === "badge" && refType === "badge" && refId) {
    const badge = getBadge(refId);
    if (badge) return { label: "Badge bonus", detail: badge.name, emoji: badge.emoji };
  }
  const known = REASONS[reason] ?? { label: "Club activity", emoji: "sparkles" };
  return { ...known, detail: null };
}

export type LedgerLike = {
  currency: "xp" | "coins";
  amount: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  createdAt: Date;
};

export type XpEvent = {
  key: string;
  reason: string;
  label: string;
  detail: string | null;
  emoji: EmojiName;
  /** XP change (0 when the award was coins only). */
  xp: number;
  /** Coin change — negative for spending. */
  coins: number;
  createdAt: Date;
};

/**
 * Merge ledger rows (one per currency) into one event per award — `award()` writes its XP and coin
 * rows with the same timestamp and reference. Keeps the input order (newest first).
 */
export function ledgerEvents(entries: readonly LedgerLike[]): XpEvent[] {
  const events: XpEvent[] = [];
  const byKey = new Map<string, XpEvent>();
  for (const entry of entries) {
    const key = [entry.reason, entry.refType ?? "", entry.refId ?? "", entry.createdAt.getTime()].join("|");
    let event = byKey.get(key);
    if (!event) {
      const described = describeReason(entry.reason, entry.refType, entry.refId);
      event = { key, reason: entry.reason, ...described, xp: 0, coins: 0, createdAt: entry.createdAt };
      byKey.set(key, event);
      events.push(event);
    }
    if (entry.currency === "xp") event.xp += entry.amount;
    else event.coins += entry.amount;
  }
  return events;
}

/** Events worth listing: coin-only entries (badge bonuses, shop purchases) stay out while coins are hidden. */
export function listedEvents(events: readonly XpEvent[]): XpEvent[] {
  return events.filter((event) => event.xp !== 0 || (SHOW_COINS && event.coins !== 0));
}

/** "+20 XP", or "+20 XP · +10 coins" / "−12 coins" once coins are in use. */
export function formatDelta(event: Pick<XpEvent, "xp" | "coins">): string {
  const sign = (n: number) => (n > 0 ? `+${formatNumber(n)}` : `−${formatNumber(Math.abs(n))}`);
  const parts: string[] = [];
  if (event.xp !== 0) parts.push(`${sign(event.xp)} XP`);
  if (SHOW_COINS && event.coins !== 0) parts.push(`${sign(event.coins)} ${Math.abs(event.coins) === 1 ? "coin" : "coins"}`);
  return parts.join(" · ") || "—";
}

/** "Today" · "Yesterday" · "Monday, January 4" (+ the year when it isn't this year). */
export function dayLabel(dayKey: string, todayKey: string): string {
  const diff = daysBetween(dayKey, todayKey);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const date = clubDateTime(dayKey, "12:00");
  return dayKey.slice(0, 4) === todayKey.slice(0, 4) ? formatClub(date, "EEEE, MMMM d") : formatClub(date, "EEEE, MMMM d, yyyy");
}

export type DayGroup<T> = { key: string; label: string; items: T[] };

/** Group newest-first items by club day. */
export function groupByClubDay<T extends { createdAt: Date | string }>(items: readonly T[], now: Date = new Date()): DayGroup<T>[] {
  const today = clubDayKey(now);
  const groups: DayGroup<T>[] = [];
  for (const item of items) {
    const key = clubDayKey(item.createdAt);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: dayLabel(key, today), items: [item] });
  }
  return groups;
}

// ---------------------------------------------------------------------------------------------
// Account & profile display
// ---------------------------------------------------------------------------------------------

/** "Grade 8" for students, "Alumni" for alumni without a grade, otherwise null. */
export function gradeLabel(grade: number | null, role: Role): string | null {
  if (grade !== null) return `Grade ${grade}`;
  if (role === "alumni") return "Alumni";
  return null;
}

/** "Joined December 2026" (club time). */
export function joinedLabel(date: Date): string {
  return `Joined ${formatClub(date, "MMMM yyyy")}`;
}

export const CONSENT_LABELS: Record<ConsentStatus, { label: string; description: string }> = {
  not_required: { label: "Not needed", description: "You're 13 or older, so you can post without it." },
  pending: {
    label: "Waiting for a parent or guardian",
    description: "Ms. Liu confirms permission with your family before you can post. You can read and learn meanwhile.",
  },
  granted: { label: "Confirmed", description: "Your parent or guardian said yes — you can post in every club space." },
};

/** A `/u/[username]` param → a valid lowercase username (a leading "@" is allowed), or null. */
export function normalizeUsernameParam(raw: string): string | null {
  let value: string;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  value = value.trim().replace(/^@/, "").toLowerCase();
  if (value.length < USERNAME_MIN || value.length > USERNAME_MAX || !USERNAME_PATTERN.test(value)) return null;
  return value;
}

// ---------------------------------------------------------------------------------------------
// Query params
// ---------------------------------------------------------------------------------------------

type SearchParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** One-time flags set by the auth flows when they land on /hub (cleared from the URL after use). */
export function arrivalFlags(params: SearchParams): { welcome: boolean; denied: boolean; passwordChanged: boolean } {
  return {
    welcome: firstParam(params.welcome) === "1",
    denied: firstParam(params.denied) === "1",
    passwordChanged: firstParam(params.passwordChanged) === "1",
  };
}

export type NotificationFilter = "all" | "unread";

export function parseNotificationFilter(value: string | string[] | undefined): NotificationFilter {
  return firstParam(value) === "unread" ? "unread" : "all";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?before=<notification id>` cursor (a UUID) or null. */
export function parseCursor(value: string | string[] | undefined): string | null {
  const raw = firstParam(value)?.trim();
  return raw && UUID.test(raw) ? raw.toLowerCase() : null;
}
