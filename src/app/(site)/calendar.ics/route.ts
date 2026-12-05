import { createEvents, type EventAttributes } from "ics";
import { CLUB } from "@/config/club";
import { getMeetingSchedule } from "@/modules/site/schedule";

/**
 * Public iCalendar feed of the club's scheduled meetings (no member-only details such as online links).
 * Interim implementation from `CLUB.schedule`; the meetings module (M3) extends it with DB meetings.
 */
export function GET(): Response {
  const site = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const { meetings } = getMeetingSchedule(new Date(0));

  const events: EventAttributes[] = meetings.map((meeting) => ({
    uid: `civic-voices-meeting-${meeting.date}@civicvoices`,
    start: meeting.start.getTime(),
    startInputType: "utc",
    startOutputType: "utc",
    end: meeting.end.getTime(),
    endInputType: "utc",
    endOutputType: "utc",
    title: `${CLUB.name} club meeting`,
    description: `${CLUB.name} weekly meeting (${CLUB.grades.label}) — writing, public speaking, and community engagement.`,
    location: CLUB.schedule.location,
    ...(site ? { url: `${site}/schedule` } : {}),
    status: "CONFIRMED",
    busyStatus: "BUSY",
  }));

  const { error, value } = createEvents(events, {
    productId: "civic-voices/meetings",
    method: "PUBLISH",
    calName: `${CLUB.name} meetings`,
  });
  if (error || !value) {
    return new Response("Calendar unavailable", { status: 500 });
  }

  return new Response(value, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="civic-voices-meetings.ics"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
