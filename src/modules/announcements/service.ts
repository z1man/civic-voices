/**
 * Pure announcement logic: phases, dates, links, the site banner, and the "what happens when I publish" plan
 * the editor shows. Client-safe and unit tested (no database, no request APIs).
 */
import { CLUB } from "@/config/club";
import type { Role } from "@/lib/auth/types";
import { daysBetween, isDateKey, isTimeOfDay, relativeDay } from "@/lib/dates";
import type { Announcement as SiteBanner } from "@/lib/settings";
import { excerpt, plural, safeAppPath, safeHttpsUrl, truncate, urlHost } from "@/lib/text";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import { AUDIENCE_META, type AnnouncementAudience, type AnnouncementCategory, type AnnouncementPhase, type AnnouncementStatus } from "./constants";

// ---------------------------------------------------------------------------------------------
// Phases
// ---------------------------------------------------------------------------------------------

export type Timing = { status: AnnouncementStatus; publishAt: Date | null; expiresAt: Date | null };

/** Draft, scheduled, live, expired or archived at `now`. `liveWhere` in visibility.ts is the SQL twin of "live". */
export function phaseOf(post: Timing, now: Date): AnnouncementPhase {
  if (post.status === "archived") return "archived";
  if (post.status !== "published" || !post.publishAt) return "draft";
  if (post.publishAt.getTime() > now.getTime()) return "scheduled";
  return post.expiresAt && post.expiresAt.getTime() <= now.getTime() ? "expired" : "live";
}

/** True once readers may have seen it: from then on the link never changes and nobody is notified again. */
export function hasBeenLive(post: Timing & { notifiedAt: Date | null }, now: Date): boolean {
  return !!post.notifiedAt || ["live", "expired", "archived"].includes(phaseOf(post, now));
}

/** Restoring an archived post puts it back as it was, or in Drafts when its end date has passed. */
export function restoredPhase(post: { expiresAt: Date | null }, now: Date): "live" | "draft" {
  return post.expiresAt && post.expiresAt.getTime() <= now.getTime() ? "draft" : "live";
}

/**
 * Names the text a reader has on screen: it changes when the post goes live, when its words change after that, and when
 * everyone is asked to confirm again. "I've read this" sends it along, so it never counts for a text they didn't see.
 */
export function textMark(post: { publishAt: Date | null; editedAt: Date | null; confirmSince: Date | null }): string {
  return [post.publishAt, post.editedAt, post.confirmSince].map((date) => date?.getTime() ?? 0).join("-");
}

// ---------------------------------------------------------------------------------------------
// Dates (club time)
// ---------------------------------------------------------------------------------------------

/** The instant for a date input and a time input, both read as club time. Null while either is incomplete. */
export function clubInstant(date: string, time: string): Date | null {
  return isDateKey(date) && isTimeOfDay(time) ? clubDateTime(date, time) : null;
}

const sameClubYear = (a: Date, b: Date) => formatClub(a, "yyyy") === formatClub(b, "yyyy");

/** "Tue, Jan 5 at 8:00 AM" in club time, with the year when it isn't this one. */
export function momentLabel(date: Date, now: Date): string {
  return formatClub(date, sameClubYear(date, now) ? "EEE, MMM d 'at' h:mm a" : "EEE, MMM d, yyyy 'at' h:mm a");
}

/** "Today" · "Yesterday" · "Tue, Jan 5" · "Tue, Jan 5, 2027" (club days). */
export function dayLabel(date: Date, now: Date): string {
  const day = relativeDay(date, now);
  return /\d/.test(day) && !sameClubYear(date, now) ? `${day}, ${formatClub(date, "yyyy")}` : day;
}

/** "today" · "tomorrow" · "in 12 days", counted in club days. */
export function untilLabel(date: Date, now: Date): string {
  const away = daysBetween(clubDayKey(now), clubDayKey(date));
  if (away <= 0) return "today";
  return away === 1 ? "tomorrow" : `in ${away} days`;
}

// ---------------------------------------------------------------------------------------------
// Text & links
// ---------------------------------------------------------------------------------------------

/** The writer's summary, or the opening lines when they left it blank. */
export function summaryOf(post: { summary: string; body: string }, max = 200): string {
  return post.summary.trim() || excerpt(post.body, max);
}

/** The notice board page (members). */
export function announcementPath(slug: string): string {
  return `/announcements/${encodeURIComponent(slug)}`;
}

/** The public news page. */
export function newsPath(slug: string): string {
  return `/news/${encodeURIComponent(slug)}`;
}

/** A link someone typed → a safe `https:` address or in-app path, or null. */
export function safeLink(value: string): string | null {
  const text = value.trim();
  return text.startsWith("/") ? safeAppPath(text) : safeHttpsUrl(text);
}

/** Button text for the link: the writer's label, or a plain default. */
export function linkText(url: string, label: string | null | undefined): string {
  return label?.trim() || (url.startsWith("/") ? "Open the page" : `Open ${urlHost(url) || "the link"}`);
}

const ADVISOR_MAILTO = `mailto:${CLUB.advisor.email}`.toLowerCase();
const CODE = /```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`/g;
const LINK_PATTERNS = [
  /\]\(\s*<?([^\s<>)]+)/g, // [text](target)
  /^[ \t]{0,3}\[[^\]\n]+\]:[ \t]*<?([^\s<>]+)/gm, // [label]: target
  /<([a-z][a-z\d+.-]*:[^\s<>]+)>/gi, // <scheme:target>
  /(?<![\w@/.])((?:https?:\/\/|www\.)[^\s<>()[\]]+)/gi, // a bare address, which Markdown turns into a link
];

/** Links in a Markdown body that aren't `https:`, an in-app path or the advisor's published address. */
export function unsafeLinks(markdown: string): string[] {
  const text = markdown.replace(CODE, " ");
  const targets = new Set<string>();
  for (const pattern of LINK_PATTERNS) {
    for (const match of text.matchAll(pattern)) targets.add(match[1].replace(/[.,;:!?'"*_~]+$/, ""));
  }
  return [...targets].filter((target) => !safeLink(target) && target.toLowerCase().split("?")[0] !== ADVISOR_MAILTO);
}

// ---------------------------------------------------------------------------------------------
// Site banner
// ---------------------------------------------------------------------------------------------

const BANNER_TONES: Record<AnnouncementCategory, SiteBanner["tone"]> = {
  news: "info",
  reminder: "info",
  deadline: "warning",
  safety: "warning",
  celebration: "celebrate",
};

/** The members-area banner for a post: its title, linking to the notice board. */
export function bannerFor(post: { slug: string; title: string; category: AnnouncementCategory }): SiteBanner {
  return { text: truncate(post.title, 280), href: announcementPath(post.slug), tone: BANNER_TONES[post.category] };
}

/** Is `banner` the one this post put up? (Its link is the post's own page.) */
export function isBannerOf(banner: SiteBanner | null | undefined, slug: string): boolean {
  return banner?.href === announcementPath(slug);
}

/** Leaders' posts can't be the banner: every signed-in person sees it. */
export function canBeBanner(audience: AnnouncementAudience): boolean {
  return audience !== "leaders";
}

/**
 * What a banner that links to this post does now. It is `up` while members can open the post, `waiting` (hidden, but
 * kept) before the post is out, and `over` once they can't open it anymore.
 */
export function bannerState(post: Timing & { audience: AnnouncementAudience }, now: Date): "up" | "waiting" | "over" {
  if (!canBeBanner(post.audience)) return "over";
  const phase = phaseOf(post, now);
  if (phase === "live") return "up";
  return phase === "draft" || phase === "scheduled" ? "waiting" : "over";
}

// ---------------------------------------------------------------------------------------------
// The plan: what publishing does, in plain words
// ---------------------------------------------------------------------------------------------

/** Accounts a post would notify (never the person who publishes or schedules it), in total and by role. */
export type Reach = { total: number; byRole: Partial<Record<Role, number>> };

const ROLE_COUNTS: [Role, string, string][] = [
  ["member", "member", "members"],
  ["leader", "student leader", "student leaders"],
  ["admin", "advisor", "advisors"],
  ["alumni", "alum", "alumni"],
  ["guest", "guest", "guests"],
];

/** "30 members, 4 student leaders, 1 advisor" */
export function reachBreakdown(byRole: Reach["byRole"]): string {
  return ROLE_COUNTS.filter(([role]) => byRole[role])
    .map(([role, one, many]) => plural(byRole[role] ?? 0, one, many))
    .join(", ");
}

export type PlanLine = { kind: "audience" | "time" | "notify" | "expiry" | "pin" | "ack"; text: string; detail?: string };

export type PlanInput = {
  audience: AnnouncementAudience;
  /** Already out: saving changes it in place. */
  live: boolean;
  /** Its end date has passed, so nobody outside the console can see it until it gets a later one. */
  ended: boolean;
  /** Null means "the moment you publish"; "unset" means a later time that hasn't been picked yet. */
  publishAt: Date | null | "unset";
  /** Null means it stays up; "unset" means an end that hasn't been picked yet. */
  expiresAt: Date | null | "unset";
  pinned: boolean;
  needsAck: boolean;
  /** How many people have confirmed it, and whether they are asked again. */
  confirmed: number;
  confirmAgain: boolean;
  reach: Reach;
  notifiedAt: Date | null;
};

function notifyLine({ live, ended, reach, notifiedAt }: PlanInput, now: Date): PlanLine {
  if (notifiedAt) {
    const sent = `The one for this post went out ${momentLabel(notifiedAt, now)}.`;
    return { kind: "notify", text: "Nobody gets another notification", detail: live && !ended ? `${sent} Its text changes with your edits.` : sent };
  }
  if (reach.total === 0) return { kind: "notify", text: "Nobody else is in this audience yet, so no notification goes out" };
  return {
    kind: "notify",
    text: `${reach.total === 1 ? "1 person" : `${reach.total.toLocaleString("en-US")} people`} will get a notification`,
    detail: `${reachBreakdown(reach.byRole)}. It goes out once${live ? "" : ", when the post goes live"}, and never again for edits.`,
  };
}

function startText({ live, ended, publishAt }: PlanInput, now: Date): string {
  if (ended) return "It's back up as soon as you save";
  if (live) return "Your changes appear as soon as you save";
  if (publishAt === "unset") return "Pick the day and time it should go live";
  return publishAt ? `Goes live ${momentLabel(publishAt, now)}, Pacific time` : "Goes live as soon as you publish";
}

function endText({ expiresAt }: PlanInput, now: Date): string {
  if (expiresAt === "unset") return "Pick the day and time it should come down";
  return expiresAt ? `Comes down ${momentLabel(expiresAt, now)}, Pacific time` : "Stays up until someone takes it down";
}

function ackLine({ confirmed, confirmAgain }: PlanInput): PlanLine {
  if (confirmed === 0) return { kind: "ack", text: "Readers are asked to confirm they read it", detail: "You'll see who hasn't confirmed yet." };
  const people = plural(confirmed, "person", "people");
  if (!confirmAgain) {
    return { kind: "ack", text: `${people} ${confirmed === 1 ? "stays" : "stay"} confirmed`, detail: "If the change matters to them, ask everyone to confirm again." };
  }
  return {
    kind: "ack",
    text: "Everyone is asked to confirm again",
    detail: `${people} had confirmed. It shows as unread again, without another notification.`,
  };
}

/** Everything that happens on publish (or on saving a live post), for the editor and its confirmation. */
export function publishPlan(input: PlanInput, now: Date): PlanLine[] {
  const { audience, ended, expiresAt, pinned, needsAck } = input;
  if (ended && expiresAt && (expiresAt === "unset" || expiresAt.getTime() <= now.getTime())) {
    return [
      { kind: "time", text: "It has ended, so readers can't see your changes", detail: "Choose a later end date to bring it back." },
      { kind: "notify", text: "Nobody gets a notification" },
    ];
  }
  const lines: PlanLine[] = [
    { kind: "audience", text: AUDIENCE_META[audience].visible },
    { kind: "time", text: startText(input, now) },
    notifyLine(input, now),
    { kind: "expiry", text: endText(input, now) },
  ];
  if (pinned) lines.push({ kind: "pin", text: "Stays at the top of the notice board" });
  if (needsAck) lines.push(ackLine(input));
  return lines;
}

// ---------------------------------------------------------------------------------------------
// After saving
// ---------------------------------------------------------------------------------------------

function notifiedNote(notified: number | null): string {
  if (notified === null) return "Nobody was notified again.";
  if (notified === 0) return "There was nobody else to notify.";
  return `${plural(notified, "person", "people")} ${notified === 1 ? "was" : "were"} notified.`;
}

/** What the person who saved is told. `published` means they chose Publish now, not just Save changes. */
export function savedMessage(
  { phase, publishAt, notified, askedAgain }: { phase: AnnouncementPhase; publishAt: Date | null; notified: number | null; askedAgain: boolean },
  published: boolean,
  now: Date,
): string {
  if (phase === "draft") return "Draft saved.";
  if (phase === "scheduled" && publishAt) return `Scheduled for ${momentLabel(publishAt, now)}, Pacific time.`;
  if (phase === "expired") return "Saved. It has ended, so readers can't see it until you change the end date.";
  const told = published || notified !== null ? ` ${notifiedNote(notified)}` : "";
  return `${published ? "Published." : "Changes are live."}${told}${askedAgain ? " Everyone is asked to confirm again." : ""}`;
}
