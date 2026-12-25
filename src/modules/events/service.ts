/**
 * Pure events logic (client-safe, unit tested): phases, sign-up state and spots, check-in and online-room
 * windows in club time, readable dates and places, slugs, form values and URL params. No database or
 * request access here: see `queries.ts`, `public.ts` and `staff-queries.ts` (reads) and `*mutations.ts` (writes).
 */
import { addDays, clubTimeOfDay, daysBetween, formatDay, formatTimeRange, startsLabel } from "@/lib/dates";
import { normalizeShortCode, SHORT_CODE_PATTERN } from "@/lib/codes";
import { plural, slugify } from "@/lib/text";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import {
  CHECK_IN_CODE_LENGTH,
  EVENT_KINDS,
  EVENT_LIMITS,
  IDEA_FILTERS,
  RESERVED_SLUGS,
  ROOM_OPENS_MINUTES,
  STAFF_IDEA_FILTERS,
  STAFF_VIEWS,
  type EventKind,
  type EventStatus,
  type IdeaFilter,
  type StaffIdeaFilter,
  type StaffView,
} from "./constants";

// ---------------------------------------------------------------------------------------------
// Phases
// ---------------------------------------------------------------------------------------------

/** `draft` · `cancelled` · `upcoming` (a later day) · `today` (later today) · `live` (in progress) · `ended`. */
export type EventPhase = "draft" | "cancelled" | "upcoming" | "today" | "live" | "ended";

export type EventTimes = { startsAt: Date; endsAt: Date };
type Timed = EventTimes & { status: EventStatus };

export function eventPhase(event: Timed, now: Date = new Date()): EventPhase {
  if (event.status !== "published") return event.status;
  const ms = now.getTime();
  if (ms >= event.endsAt.getTime()) return "ended";
  if (ms >= event.startsAt.getTime()) return "live";
  return clubDayKey(now) === clubDayKey(event.startsAt) ? "today" : "upcoming";
}

export function hasStarted(event: Pick<EventTimes, "startsAt">, now: Date = new Date()): boolean {
  return now.getTime() >= event.startsAt.getTime();
}

export function hasEnded(event: Pick<EventTimes, "endsAt">, now: Date = new Date()): boolean {
  return now.getTime() >= event.endsAt.getTime();
}

/** "Draft" · "Cancelled" · "Happening now" · "Today at 4:20 PM" · "In 6 days" · "Ended" */
export function phaseLabel(event: Timed, now: Date = new Date()): string {
  if (event.status === "draft") return "Draft";
  if (event.status === "cancelled") return "Cancelled";
  return startsLabel(event.startsAt, event.endsAt, now);
}

/**
 * The members' page shows the next event large and lists the others under "Coming up", where they can be filtered
 * by kind. The counts cover that list only: not the event above it, and not past events, which have their own
 * section. A chosen kind stays in `kinds` even when nothing of it is left, so it can be switched off again.
 */
export function splitUpcoming<T extends { kind: EventKind; status: EventStatus }>(
  upcoming: readonly T[],
  kind: EventKind | null,
): { next: T | null; others: T[]; shown: T[]; kinds: { kind: EventKind; count: number }[] } {
  const next = upcoming.find((event) => event.status === "published") ?? null;
  const others = upcoming.filter((event) => event !== next);
  const ofKind = (option: EventKind) => others.filter((event) => event.kind === option);
  return {
    next,
    others,
    shown: kind ? ofKind(kind) : others,
    kinds: EVENT_KINDS.map((option) => ({ kind: option, count: ofKind(option).length })).filter((row) => row.count > 0 || row.kind === kind),
  };
}

// ---------------------------------------------------------------------------------------------
// Sign-ups
// ---------------------------------------------------------------------------------------------

export type SignUpRules = Timed & { registrationClosesAt: Date | null; capacity: number | null; waitlist: boolean };

/** Sign-ups close at the time staff picked, or when the event starts. */
export function signUpsCloseAt(event: Pick<SignUpRules, "startsAt" | "registrationClosesAt">): Date {
  return event.registrationClosesAt ?? event.startsAt;
}

/**
 * What a new sign-up would get right now: `open` (a spot), `waitlist` (full, but there's a line), `full` (no
 * waitlist), or why sign-ups are off.
 */
export type SignUpState = "draft" | "cancelled" | "ended" | "started" | "closed" | "open" | "waitlist" | "full";

export function signUpState(event: SignUpRules, registered: number, now: Date = new Date()): SignUpState {
  if (event.status !== "published") return event.status;
  if (hasEnded(event, now)) return "ended";
  if (hasStarted(event, now)) return "started";
  if (now.getTime() >= signUpsCloseAt(event).getTime()) return "closed";
  if (event.capacity === null || registered < event.capacity) return "open";
  return event.waitlist ? "waitlist" : "full";
}

/** Spots nobody holds yet (null when there is no limit). */
export function spotsLeft(capacity: number | null, registered: number): number | null {
  return capacity === null ? null : Math.max(0, capacity - registered);
}

/** For organizers: "7 of 12 spots taken" · "7 people signed up" */
export function takenLabel(capacity: number | null, registered: number): string {
  return capacity === null ? `${plural(registered, "person", "people")} signed up` : `${registered} of ${plural(capacity, "spot")} taken`;
}

/** "5 of 12 spots left" · "Full" · "Room for everyone" */
export function spotsLabel(capacity: number | null, left: number | null): string {
  if (capacity === null || left === null) return "Room for everyone";
  if (left === 0) return "Full";
  return `${left} of ${capacity} ${capacity === 1 ? "spot" : "spots"} left`;
}

// ---------------------------------------------------------------------------------------------
// Check-in and the online room
// ---------------------------------------------------------------------------------------------

type CheckInWindow = { status: EventStatus; checkInOpenedAt: Date | null; checkInClosesAt: Date | null };

/** True while staff have check-in open for a published event. */
export function isCheckInOpen(event: CheckInWindow, now: Date = new Date()): boolean {
  if (event.status !== "published" || !event.checkInOpenedAt || !event.checkInClosesAt) return false;
  const ms = now.getTime();
  return ms >= event.checkInOpenedAt.getTime() && ms < event.checkInClosesAt.getTime();
}

/** Staff may open check-in only on the event's own club day (any of its days when it runs longer). */
export function canOpenCheckIn(event: Timed, now: Date = new Date()): boolean {
  const today = clubDayKey(now);
  return event.status === "published" && today >= clubDayKey(event.startsAt) && today <= clubDayKey(event.endsAt);
}

/** Attendance can be recorded from the event's (first) club day on, never for drafts or cancelled events. */
export function canRecordAttendance(event: Timed, now: Date = new Date()): boolean {
  return event.status === "published" && clubDayKey(now) >= clubDayKey(event.startsAt);
}

export function roomOpensAt(event: Pick<EventTimes, "startsAt">): Date {
  return new Date(event.startsAt.getTime() - ROOM_OPENS_MINUTES * 60_000);
}

/** The online room may be shown (to people with a spot) from 15 minutes before the start until the end. */
export function isRoomOpen(event: Timed, now: Date = new Date()): boolean {
  return event.status === "published" && now.getTime() >= roomOpensAt(event).getTime() && !hasEnded(event, now);
}

/** A safe `?code=` prefill: a full code from the projector's QR link, or "". */
export function codeFromParam(value: string | string[] | undefined): string {
  const code = normalizeShortCode(value).slice(0, CHECK_IN_CODE_LENGTH);
  return SHORT_CODE_PATTERN.test(code) ? code : "";
}

// ---------------------------------------------------------------------------------------------
// Dates, times and places
// ---------------------------------------------------------------------------------------------

export function isOneDay(event: EventTimes): boolean {
  return clubDayKey(event.startsAt) === clubDayKey(event.endsAt);
}

/** "Saturday, January 23", or "Fri, Jan 22 – Sun, Jan 24" when it runs over several days. */
export function eventDay(event: EventTimes, style: "short" | "long" | "full" = "long"): string {
  if (isOneDay(event)) return formatDay(event.startsAt, style);
  return `${formatDay(event.startsAt)} – ${formatDay(event.endsAt)}`;
}

/** "10:00 AM–12:00 PM", or "Starts Fri 9:00 AM, ends Sun 3:00 PM". */
export function eventHours(event: EventTimes): string {
  if (isOneDay(event)) return formatTimeRange(event.startsAt, event.endsAt);
  return `Starts ${formatClub(event.startsAt, "EEE h:mm a")}, ends ${formatClub(event.endsAt, "EEE h:mm a")}`;
}

/** Day and hours on one line: "Saturday, January 23, 10:00 AM–12:00 PM", or "Fri, Jan 22 – Sun, Jan 24 (starts Fri 9:00 AM, ends Sun 3:00 PM)". */
export function eventWhen(event: EventTimes, style: "short" | "long" = "long"): string {
  const hours = eventHours(event);
  return isOneDay(event) ? `${eventDay(event, style)}, ${hours}` : `${eventDay(event)} (${hours.charAt(0).toLowerCase()}${hours.slice(1)})`;
}

/** "Fri, Jan 22 at 8:00 PM" */
export function momentLabel(date: Date): string {
  return `${formatDay(date)} at ${formatClub(date, "h:mm a")}`;
}

/** In person, online, or both (`null` until staff add a place or a room). */
export type EventFormat = "in_person" | "online" | "hybrid";

/** Some organizers write "Online" into the box for the place. */
const isOnlineOnly = (location: string) => /^online\.?$/i.test(location.trim());

export function eventFormat(event: { location: string; hasRoom: boolean }): EventFormat | null {
  if (isOnlineOnly(event.location)) return "online";
  if (event.location) return event.hasRoom ? "hybrid" : "in_person";
  return event.hasRoom ? "online" : null;
}

/** "School library" · "School library, and online" · "Online" · "Place to be announced" */
export function placeLabel(event: { location: string; hasRoom: boolean }): string {
  if (isOnlineOnly(event.location)) return "Online";
  if (event.location) return event.hasRoom ? `${event.location}, and online` : event.location;
  return event.hasRoom ? "Online" : "Place to be announced";
}

// ---------------------------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------------------------

export type ScheduleFields = {
  date: string;
  startTime: string;
  /** Last day; the same as `date` for a one-day event. */
  endDate: string;
  endTime: string;
  /** Both empty when sign-ups stay open until the start. */
  closesDate: string;
  closesTime: string;
};

/** Form values → instants. */
export function scheduleInstants(fields: ScheduleFields): { startsAt: Date; endsAt: Date; registrationClosesAt: Date | null } {
  return {
    startsAt: clubDateTime(fields.date, fields.startTime),
    endsAt: clubDateTime(fields.endDate, fields.endTime),
    registrationClosesAt: fields.closesDate && fields.closesTime ? clubDateTime(fields.closesDate, fields.closesTime) : null,
  };
}

/** Instants → form values (club time). */
export function scheduleFields(event: EventTimes & { registrationClosesAt: Date | null }): ScheduleFields {
  return {
    date: clubDayKey(event.startsAt),
    startTime: clubTimeOfDay(event.startsAt),
    endDate: clubDayKey(event.endsAt),
    endTime: clubTimeOfDay(event.endsAt),
    closesDate: event.registrationClosesAt ? clubDayKey(event.registrationClosesAt) : "",
    closesTime: event.registrationClosesAt ? clubTimeOfDay(event.registrationClosesAt) : "",
  };
}

/**
 * Dates for a copy of an event: the same weekday and times, on the first such day after today that is at
 * least a week after the original.
 */
export function nextOccurrence(event: EventTimes & { registrationClosesAt: Date | null }, now: Date = new Date()) {
  const daysAgo = daysBetween(clubDayKey(event.startsAt), clubDayKey(now));
  const shift = daysAgo < 7 ? 7 : (Math.floor(daysAgo / 7) + 1) * 7;
  const move = (date: Date) => clubDateTime(addDays(clubDayKey(date), shift), clubTimeOfDay(date));
  return {
    startsAt: move(event.startsAt),
    endsAt: move(event.endsAt),
    registrationClosesAt: event.registrationClosesAt ? move(event.registrationClosesAt) : null,
  };
}

/** What still has to be filled in before a draft can go live (empty when it's ready). */
export function publishProblems(event: { summary: string; location: string; hasRoom: boolean }): string[] {
  const problems: string[] = [];
  if (event.summary.trim().length < EVENT_LIMITS.summaryMin) problems.push("Write a one-sentence summary.");
  if (!event.location.trim() && !event.hasRoom) problems.push("Add a place or an online room.");
  return problems;
}

// ---------------------------------------------------------------------------------------------
// Slugs & links
// ---------------------------------------------------------------------------------------------

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isEventSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && SLUG.test(value);
}

/** "Debate Night!" → "debate-night"; never the path of a page next to the event pages. */
export function slugBase(title: string): string {
  const base = slugify(title, "event");
  return RESERVED_SLUGS.includes(base) ? `${base}-event` : base;
}

/** The first of "debate-night", "debate-night-2", "debate-night-3"… that isn't taken. */
export function freeSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export const memberHref = (slug: string) => `/hub/events/${slug}`;
/** A helper role on the event's page. */
export const roleHref = (slug: string, roleId: string) => `${memberHref(slug)}#role-${roleId}`;
export const publicHref = (slug: string) => `/events/${slug}`;
export const staffHref = (eventId: string, tab = "") => `/admin/events/${eventId}${tab ? `/${tab}` : ""}`;
export const ideaHref = (ideaId: string) => `/hub/events/ideas?idea=${ideaId}#idea-${ideaId}`;
export const staffIdeasHref = (filter: StaffIdeaFilter = "open", page = 1) => {
  const query = new URLSearchParams({ ...(filter === "open" ? {} : { show: filter }), ...(page > 1 ? { page: String(page) } : {}) });
  return `/admin/events/ideas${query.size > 0 ? `?${query}` : ""}`;
};

// ---------------------------------------------------------------------------------------------
// URL params
// ---------------------------------------------------------------------------------------------

type Param = string | string[] | undefined;

function oneOf<T extends string>(options: readonly T[], value: Param): T | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return options.find((option) => option === raw) ?? null;
}

export const parseKind = (value: Param): EventKind | null => oneOf(EVENT_KINDS, value);
export const parseStaffView = (value: Param): StaffView => oneOf(STAFF_VIEWS, value) ?? "upcoming";
export const parseIdeaFilter = (value: Param): IdeaFilter => oneOf(IDEA_FILTERS, value) ?? "open";
export const parseStaffIdeaFilter = (value: Param): StaffIdeaFilter => oneOf(STAFF_IDEA_FILTERS, value) ?? "open";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}
