import "server-only";
import { createEvents, type EventAttributes } from "ics";
import { CLUB, listMeetingDates } from "@/config/club";
import { plannedSession } from "@/config/term-plan";
import { clubDateTime, formatClub } from "@/lib/time";
import { DEFAULT_MEETING_TITLE } from "./constants";
import { listCalendarMeetings, type CalendarMeeting } from "./queries";
import { isDateKey } from "./service";

/**
 * Public iCalendar feed (`/calendar.ics`) built from the meetings table: titles, special meetings and
 * `STATUS:CANCELLED` for cancellations. It never includes agendas, minutes, cancellation reasons, codes or
 * people, and only shows the club's regular location (other venues and the room stay members-only). UIDs stay
 * `civic-voices-meeting-<date>@civicvoices` so calendar apps update existing events.
 */

export type CalendarFeed =
  | { ok: true; body: string; filename: string; source: "database" | "schedule" }
  | { ok: false; status: 404 | 500; message: string };

const SEQUENCE_EPOCH = Date.UTC(2026, 0, 1);

/** Meetings from `CLUB.schedule` — the fallback when the database is unavailable or not seeded yet. */
export function scheduleMeetings(): CalendarMeeting[] {
  return listMeetingDates().map((date) => ({
    date,
    kind: "regular",
    status: "scheduled",
    title: plannedSession(date)?.title ?? DEFAULT_MEETING_TITLE,
    startsAt: clubDateTime(date, CLUB.schedule.startTime),
    endsAt: clubDateTime(date, CLUB.schedule.endTime),
    location: CLUB.schedule.location,
    updatedAt: new Date(SEQUENCE_EPOCH),
  }));
}

function eventTitle(meeting: CalendarMeeting): string {
  const base =
    meeting.title === DEFAULT_MEETING_TITLE
      ? `${CLUB.name} club meeting`
      : meeting.kind === "special"
        ? `${CLUB.name}: ${meeting.title}`
        : `${CLUB.name} club meeting: ${meeting.title}`;
  return meeting.status === "cancelled" ? `Cancelled: ${base}` : base;
}

/** Public-safe calendar events for meetings (pure apart from `site`, the absolute origin for links). */
export function calendarEvents(meetings: readonly CalendarMeeting[], site: string): EventAttributes[] {
  return meetings.map((meeting) => {
    const cancelled = meeting.status === "cancelled";
    const defaultPlace = meeting.location.trim() === CLUB.schedule.location;
    const details = site ? `Members: agenda and details at ${site}/meetings/${meeting.date}` : "Members: agenda and details are in the members hub.";
    const description = cancelled
      ? `This ${CLUB.name} meeting on ${formatClub(meeting.startsAt, "EEEE, MMMM d")} is cancelled.`
      : [
          meeting.kind === "special"
            ? `A special ${CLUB.name} session (${CLUB.grades.label}).`
            : `${CLUB.name} weekly meeting (${CLUB.grades.label}) — ${CLUB.focus}.`,
          defaultPlace ? null : "Location shared with members.",
          details,
        ]
          .filter(Boolean)
          .join(" ");
    return {
      uid: `civic-voices-meeting-${meeting.date}@civicvoices`,
      start: meeting.startsAt.getTime(),
      startInputType: "utc",
      startOutputType: "utc",
      end: meeting.endsAt.getTime(),
      endInputType: "utc",
      endOutputType: "utc",
      title: eventTitle(meeting),
      description,
      ...(defaultPlace ? { location: CLUB.schedule.location } : {}),
      ...(site ? { url: `${site}/meetings/${meeting.date}` } : {}),
      status: cancelled ? "CANCELLED" : "CONFIRMED",
      busyStatus: cancelled ? "FREE" : "BUSY",
      transp: cancelled ? "TRANSPARENT" : "OPAQUE",
      // Calendar apps apply an update only when the sequence grows; minutes since 2026 always do.
      sequence: Math.max(0, Math.floor((meeting.updatedAt.getTime() - SEQUENCE_EPOCH) / 60_000)),
    } satisfies EventAttributes;
  });
}

function render(events: EventAttributes[], calName: string): string | null {
  const { error, value } = createEvents(events, { productId: "civic-voices/meetings", method: "PUBLISH", calName });
  return error || !value ? null : value;
}

/** The absolute site origin for links in the feed (empty when unknown). */
export function feedOrigin(): string {
  const configured = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  if (!configured) return "";
  try {
    return new URL(configured).origin;
  } catch {
    return "";
  }
}

/**
 * The whole feed (meetings plus `extra`, the public events), or one meeting when `date` is given ("Add to
 * calendar" for a single meeting). Falls back to the configured schedule when the database can't be read or has
 * no meetings yet.
 */
export async function buildCalendarFeed(opts: { date?: string | null; site?: string; extra?: readonly EventAttributes[] } = {}): Promise<CalendarFeed> {
  const site = opts.site ?? feedOrigin();
  const date = opts.date ?? null;
  if (date !== null && !isDateKey(date)) return { ok: false, status: 404, message: "No meeting on that date." };

  let meetings: CalendarMeeting[];
  let source: "database" | "schedule" = "database";
  try {
    meetings = await listCalendarMeetings();
    if (meetings.length === 0) {
      meetings = scheduleMeetings();
      source = "schedule";
    }
  } catch (error) {
    console.error("[meetings] calendar feed is using the club schedule (database unavailable)", error);
    meetings = scheduleMeetings();
    source = "schedule";
  }
  if (date) meetings = meetings.filter((meeting) => meeting.date === date);

  if (date && meetings.length === 0) return { ok: false, status: 404, message: "No meeting on that date." };
  const events = calendarEvents(meetings, site);
  const body = date ? render(events, `${CLUB.name} meetings`) : render([...events, ...(opts.extra ?? [])], `${CLUB.name} calendar`);
  if (!body) return { ok: false, status: 500, message: "Calendar unavailable." };
  return { ok: true, body, source, filename: date ? `civic-voices-meeting-${date}.ics` : "civic-voices-calendar.ics" };
}
