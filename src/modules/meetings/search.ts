import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { meetingsMeetings } from "./schema";
import { formatMeetingDate, formatTimeRange } from "./service";

/** Meetings by title, agenda or minutes (all visible to every signed-in member). */
const meetings: SearchSource = {
  type: "meeting",
  label: "Meetings",
  tone: "coral",
  async search(_viewer, query, limit) {
    const rows = await db
      .select({
        id: meetingsMeetings.id,
        date: meetingsMeetings.date,
        title: meetingsMeetings.title,
        startsAt: meetingsMeetings.startsAt,
        endsAt: meetingsMeetings.endsAt,
        agenda: meetingsMeetings.agenda,
        minutes: meetingsMeetings.minutes,
      })
      .from(meetingsMeetings)
      .where(
        and(
          eq(meetingsMeetings.status, "scheduled"),
          matchesAll(query, [meetingsMeetings.title, meetingsMeetings.agenda, meetingsMeetings.minutes]),
        ),
      )
      .orderBy(titleRank(meetingsMeetings.title, query), desc(meetingsMeetings.startsAt))
      .limit(limit);
    return rows.map((meeting) => ({
      id: meeting.id,
      title: `${meeting.title} — ${formatMeetingDate(meeting.startsAt, "long")}`,
      excerpt: matchExcerpt([meeting.minutes, meeting.agenda].filter(Boolean).join("\n\n"), query),
      href: `/meetings/${meeting.date}`,
      meta: formatTimeRange(meeting.startsAt, meeting.endsAt),
      emoji: "raising-hands",
    }));
  },
};

export const searchSources: SearchSource[] = [meetings];
