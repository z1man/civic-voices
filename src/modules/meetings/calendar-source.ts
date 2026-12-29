import "server-only";
import { and, asc, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import type { CalendarItem, CalendarSource } from "@/lib/calendar/types";
import { DEFAULT_MEETING_TITLE, RSVP_META } from "./constants";
import { placeForMembers } from "./place";
import { meetingsAttendance, meetingsMeetings, meetingsRsvps } from "./schema";

/** Every club meeting, with the viewer's own RSVP or attendance. */
export const calendarSource: CalendarSource = {
  id: "meetings",
  async list(viewer, { from, to }) {
    const rows = await db
      .select({
        date: meetingsMeetings.date,
        kind: meetingsMeetings.kind,
        title: meetingsMeetings.title,
        status: meetingsMeetings.status,
        startsAt: meetingsMeetings.startsAt,
        endsAt: meetingsMeetings.endsAt,
        location: meetingsMeetings.location,
        rsvp: meetingsRsvps.response,
        attendanceId: meetingsAttendance.id,
      })
      .from(meetingsMeetings)
      .leftJoin(meetingsRsvps, and(eq(meetingsRsvps.meetingId, meetingsMeetings.id), eq(meetingsRsvps.userId, viewer.id)))
      .leftJoin(
        meetingsAttendance,
        and(eq(meetingsAttendance.meetingId, meetingsMeetings.id), eq(meetingsAttendance.userId, viewer.id)),
      )
      .where(and(gt(meetingsMeetings.endsAt, from), lt(meetingsMeetings.startsAt, to)))
      .orderBy(asc(meetingsMeetings.startsAt));
    return rows.map(
      (row): CalendarItem => ({
        key: `meeting:${row.date}`,
        kind: "meeting",
        title: row.title === DEFAULT_MEETING_TITLE ? "Weekly club meeting" : row.kind === "special" ? row.title : `${row.title} (club meeting)`,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        href: `/meetings/${row.date}`,
        detail: placeForMembers(row.location),
        status: row.status === "cancelled" ? "cancelled" : "scheduled",
        badge: row.status === "cancelled" ? null : row.attendanceId ? "Attended" : row.rsvp ? RSVP_META[row.rsvp].label : null,
      }),
    );
  },
};
