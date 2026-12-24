import "server-only";
import { and, asc, desc, eq, gt, inArray, lte, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import type { Tone } from "@/lib/tones";
import type { EventKind } from "./constants";
import { signUpCounts, toneOf } from "./queries";
import { eventsEvents } from "./schema";
import { eventFormat, isEventSlug, publicHref, signUpState, spotsLeft, type EventFormat } from "./service";

/**
 * What anyone on the internet may read about events: the public website, the sitemap and `/calendar.ics`.
 * Only events the advisor made public. Never who signed up (just the spots left), helper names, check-in codes,
 * cancellation reasons, recaps or the online room, and the place only when staff chose to show it. The columns
 * below don't even select those, so nothing private can slip through a page.
 */

export type PublicSignUps = "open" | "waitlist" | "full" | "closed";

export type PublicEventSummary = {
  slug: string;
  title: string;
  summary: string;
  kind: EventKind;
  emoji: string;
  tone: Tone;
  startsAt: Date;
  endsAt: Date;
  /** The exact place, or null when it's shared with members only (or the event is online). */
  location: string | null;
  /** In person, online or both; never the online room itself. */
  format: EventFormat | null;
  status: "scheduled" | "cancelled";
  signUps: PublicSignUps;
  /** Null when there's no limit. */
  spotsLeft: number | null;
};

export type PublicEvent = PublicEventSummary & {
  description: string;
  familyNote: string;
  /** Sign-ups close then (or at the start). */
  registrationClosesAt: Date | null;
  updatedAt: Date;
};

const publicColumns = {
  id: eventsEvents.id,
  slug: eventsEvents.slug,
  title: eventsEvents.title,
  summary: eventsEvents.summary,
  kind: eventsEvents.kind,
  emoji: eventsEvents.emoji,
  tone: eventsEvents.tone,
  status: eventsEvents.status,
  startsAt: eventsEvents.startsAt,
  endsAt: eventsEvents.endsAt,
  location: sql<string | null>`case when ${eventsEvents.locationPublic} then nullif(${eventsEvents.location}, '') end`,
  hasPlace: sql<boolean>`(${eventsEvents.location} <> '')`.mapWith(Boolean),
  hasRoom: sql<boolean>`(${eventsEvents.onlineUrl} is not null)`.mapWith(Boolean),
  capacity: eventsEvents.capacity,
  waitlist: eventsEvents.waitlist,
  registrationClosesAt: eventsEvents.registrationClosesAt,
};

type PublicRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: EventKind;
  emoji: string;
  tone: string;
  status: "draft" | "published" | "cancelled";
  startsAt: Date;
  endsAt: Date;
  location: string | null;
  hasPlace: boolean;
  hasRoom: boolean;
  capacity: number | null;
  waitlist: boolean;
  registrationClosesAt: Date | null;
};

const isPublic = eq(eventsEvents.audience, "public");
/** Live on the website. */
const publishedPublicly = and(isPublic, eq(eventsEvents.status, "published"))!;
/**
 * Public events that were called off keep their page and calendar entry, clearly marked, so a family with the
 * link isn't left guessing. Drafts are never public.
 */
const everPublic = and(isPublic, inArray(eventsEvents.status, ["published", "cancelled"]))!;

async function toSummaries(rows: PublicRow[], now: Date): Promise<PublicEventSummary[]> {
  const counts = await signUpCounts(rows.map((row) => row.id));
  return rows.map((row) => {
    const registered = counts.get(row.id)?.registered ?? 0;
    const state = signUpState(row, registered, now);
    return {
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      kind: row.kind,
      emoji: row.emoji,
      tone: toneOf(row.tone),
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      location: row.location,
      format: eventFormat({ location: row.hasPlace ? "yes" : "", hasRoom: row.hasRoom }),
      status: row.status === "cancelled" ? "cancelled" : "scheduled",
      signUps: state === "open" || state === "waitlist" || state === "full" ? state : "closed",
      spotsLeft: spotsLeft(row.capacity, registered),
    };
  });
}

const clampLimit = (limit: number | undefined, max: number) =>
  limit === undefined || !Number.isFinite(limit) ? max : Math.min(Math.max(Math.floor(limit), 1), max);

/** Published public events that aren't over yet, soonest first (home page, public lists). */
export async function listPublicEvents(opts: { limit?: number; now?: Date } = {}): Promise<PublicEventSummary[]> {
  const now = opts.now ?? new Date();
  const rows = await db
    .select(publicColumns)
    .from(eventsEvents)
    .where(and(publishedPublicly, gt(eventsEvents.endsAt, now)))
    .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id))
    .limit(clampLimit(opts.limit, 100));
  return toSummaries(rows, now);
}

/** The /events page: what's ahead (cancelled events stay visible until their day has passed) and what already happened. */
export async function getPublicEventsPage(now: Date = new Date()): Promise<{ upcoming: PublicEventSummary[]; past: PublicEventSummary[] }> {
  const [upcoming, past] = await Promise.all([
    db
      .select(publicColumns)
      .from(eventsEvents)
      .where(and(everPublic, gt(eventsEvents.endsAt, now)))
      .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id))
      .limit(60),
    db
      .select(publicColumns)
      .from(eventsEvents)
      .where(and(publishedPublicly, lte(eventsEvents.endsAt, now)))
      .orderBy(desc(eventsEvents.startsAt), desc(eventsEvents.id))
      .limit(6),
  ]);
  const summaries = await toSummaries([...upcoming, ...past], now);
  return { upcoming: summaries.slice(0, upcoming.length), past: summaries.slice(upcoming.length) };
}

/** One public event by slug, or null (drafts and members-only events don't exist here). Deduplicated per request. */
export const getPublicEvent = cache(async (slug: string): Promise<PublicEvent | null> => {
  if (!isEventSlug(slug)) return null;
  const [row] = await db
    .select({
      ...publicColumns,
      description: eventsEvents.description,
      familyNote: eventsEvents.familyNote,
      updatedAt: eventsEvents.updatedAt,
    })
    .from(eventsEvents)
    .where(and(everPublic, eq(eventsEvents.slug, slug)))
    .limit(1);
  if (!row) return null;
  const [summary] = await toSummaries([row], new Date());
  return {
    ...summary,
    description: row.description,
    familyNote: row.familyNote,
    registrationClosesAt: row.registrationClosesAt,
    updatedAt: row.updatedAt,
  };
});

/** Paths of every published public event, past ones included (sitemap). */
export async function listPublicEventPaths(): Promise<{ path: string; updatedAt: Date }[]> {
  const rows = await db
    .select({ slug: eventsEvents.slug, updatedAt: eventsEvents.updatedAt })
    .from(eventsEvents)
    .where(publishedPublicly)
    .orderBy(desc(eventsEvents.startsAt))
    .limit(500);
  return rows.map((row) => ({ path: publicHref(row.slug), updatedAt: row.updatedAt }));
}

export type EventCalendarEntry = {
  /** Stable iCalendar UID, the same in every download, so calendar apps update instead of duplicating. */
  uid: string;
  title: string;
  /** Plain text. */
  summary: string;
  startsAt: Date;
  endsAt: Date;
  /** Null when the place isn't public. */
  location: string | null;
  /** Say that there's an online part, never where. */
  online: boolean;
  cancelled: boolean;
  /** The page with the details. */
  path: string;
  updatedAt: Date;
};

export const eventUid = (eventId: string) => `civic-voices-event-${eventId}@civicvoices`;

/** Public events for `/calendar.ics`, with the same privacy as the public pages (cancelled ones as cancellations). */
export async function listEventCalendarEntries(): Promise<EventCalendarEntry[]> {
  return calendarEntries(everPublic);
}

/** One public event for "Add to calendar", or null. */
export async function getPublicCalendarEntry(slug: string): Promise<EventCalendarEntry | null> {
  if (!isEventSlug(slug)) return null;
  const [entry] = await calendarEntries(and(everPublic, eq(eventsEvents.slug, slug))!);
  return entry ?? null;
}

async function calendarEntries(where: SQL): Promise<EventCalendarEntry[]> {
  const rows = await db
    .select({ ...publicColumns, updatedAt: eventsEvents.updatedAt })
    .from(eventsEvents)
    .where(where)
    .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id))
    .limit(500);
  return rows.map((row) => ({
    uid: eventUid(row.id),
    title: row.title,
    summary: row.summary,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    location: row.location,
    online: row.hasRoom,
    cancelled: row.status === "cancelled",
    path: publicHref(row.slug),
    updatedAt: row.updatedAt,
  }));
}
