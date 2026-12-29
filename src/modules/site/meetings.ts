import "server-only";
import { CLUB } from "@/config/club";
import type { Database } from "@/db";
import { clubDayKey } from "@/lib/time";
import { DEFAULT_MEETING_TITLE } from "@/modules/meetings/constants";
import { listCalendarMeetings } from "@/modules/meetings/queries";
import { plannedMeetings, type PublicMeeting } from "./schedule";

/**
 * The meetings for the public website, with the changes the club made: cancellations, new times and extra meetings. Like the
 * calendar feed, it never says why a meeting is cancelled, and only names the club's usual place. Days that were never
 * planned (`CLUB.schedule.excludedDates`) aren't cancelled meetings; the schedule page lists them as days off. The pages
 * have to work without the database, too; then they show the term as it was planned.
 */
export async function listPublicMeetings(now: Date = new Date(), opts: { db?: Database } = {}): Promise<PublicMeeting[]> {
  const { firstDate, lastDate, excludedDates, location } = CLUB.schedule;
  const today = clubDayKey(now);
  try {
    const rows = await listCalendarMeetings(opts);
    if (rows.length === 0) return plannedMeetings();
    return rows
      .filter(({ date }) => (date >= firstDate && date <= lastDate) || date >= today)
      .filter(({ date, status }) => status !== "cancelled" || !excludedDates.includes(date))
      .map((row) => ({
        date: row.date,
        start: row.startsAt,
        end: row.endsAt,
        title: row.title === DEFAULT_MEETING_TITLE ? null : row.title,
        special: row.kind === "special",
        cancelled: row.status === "cancelled",
        place: row.location.trim() === location ? location : null,
      }));
  } catch (error) {
    console.error("[site] The schedule shows the planned dates (database unavailable)", error);
    return plannedMeetings();
  }
}
