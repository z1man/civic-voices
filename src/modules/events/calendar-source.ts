import "server-only";
import { and, asc, eq, gt, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { can } from "@/lib/auth/permissions";
import type { CalendarItem, CalendarSource } from "@/lib/calendar/types";
import { eventsAttendance, eventsEvents, eventsRegistrations } from "./schema";
import { memberHref, placeLabel } from "./service";

const BADGE = { registered: "Signed up", waitlisted: "Waitlist", cancelled: null } as const;

/** Every published event (and called-off ones, marked as cancelled), with the viewer's own sign-up. */
export const calendarSource: CalendarSource = {
  id: "events",
  async list(viewer, { from, to }) {
    const rows = await db
      .select({
        id: eventsEvents.id,
        slug: eventsEvents.slug,
        title: eventsEvents.title,
        status: eventsEvents.status,
        startsAt: eventsEvents.startsAt,
        endsAt: eventsEvents.endsAt,
        location: eventsEvents.location,
        hasRoom: sql<boolean>`(${eventsEvents.onlineUrl} is not null)`.mapWith(Boolean),
        signUp: eventsRegistrations.status,
        attendanceId: eventsAttendance.id,
      })
      .from(eventsEvents)
      .leftJoin(eventsRegistrations, and(eq(eventsRegistrations.eventId, eventsEvents.id), eq(eventsRegistrations.userId, viewer.id)))
      .leftJoin(eventsAttendance, and(eq(eventsAttendance.eventId, eventsEvents.id), eq(eventsAttendance.userId, viewer.id)))
      .where(and(ne(eventsEvents.status, "draft"), gt(eventsEvents.endsAt, from), lt(eventsEvents.startsAt, to)))
      .orderBy(asc(eventsEvents.startsAt));
    // A sign-up left over from before an account became a guest isn't a spot.
    const takesPart = can(viewer, "rewards.earn");
    return rows.map((row): CalendarItem => {
      const cancelled = row.status === "cancelled";
      return {
        key: `event:${row.id}`,
        kind: "event",
        title: row.title,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        href: memberHref(row.slug),
        detail: placeLabel(row),
        status: cancelled ? "cancelled" : "scheduled",
        badge: cancelled ? null : row.attendanceId ? "Attended" : row.signUp && takesPart ? BADGE[row.signUp] : null,
      };
    });
  },
};
