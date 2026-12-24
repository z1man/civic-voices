import "server-only";
import { eq } from "drizzle-orm";
import { createEvents, type EventAttributes } from "ics";
import { CLUB } from "@/config/club";
import { db } from "@/db";
import { formatClub } from "@/lib/time";
import { eventUid, type EventCalendarEntry } from "./public";
import { eventsEvents } from "./schema";
import { isEventSlug, memberHref } from "./service";

/**
 * iCalendar files for events. The public ones (and the club feed, see `listEventCalendarEntries`) follow the
 * public page's privacy; the members' download adds the place. Neither ever contains the online room: people
 * with a spot find it on the event page when it opens.
 */

const SEQUENCE_EPOCH = Date.UTC(2026, 0, 1);

/** One event for a signed-in member, with its place. Null for drafts and unknown slugs. */
export async function getMemberCalendarEntry(slug: string): Promise<EventCalendarEntry | null> {
  if (!isEventSlug(slug)) return null;
  const [event] = await db.select().from(eventsEvents).where(eq(eventsEvents.slug, slug)).limit(1);
  if (!event || event.status === "draft") return null;
  return {
    uid: eventUid(event.id),
    title: event.title,
    summary: event.summary,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location || null,
    online: !!event.onlineUrl,
    cancelled: event.status === "cancelled",
    path: memberHref(event.slug),
    updatedAt: event.updatedAt,
  };
}

/** Entries → `ics` events, ready to merge into another feed. `site` is the absolute origin for links ("" for none). */
export function eventAttributes(entries: readonly EventCalendarEntry[], site: string): EventAttributes[] {
  return entries.map((entry) => {
    const name = `${CLUB.name}: ${entry.title}`;
    const url = site ? `${site}${entry.path}` : null;
    const description = entry.cancelled
      ? `This event on ${formatClub(entry.startsAt, "EEEE, MMMM d")} is cancelled.`
      : [
          entry.summary,
          entry.online ? "Members find the online room on the event page shortly before the start." : null,
          !entry.location && !entry.online ? "Location shared with members." : null,
          url ? `Details: ${url}` : null,
        ]
          .filter(Boolean)
          .join(" ");
    return {
      uid: entry.uid,
      start: entry.startsAt.getTime(),
      startInputType: "utc",
      startOutputType: "utc",
      end: entry.endsAt.getTime(),
      endInputType: "utc",
      endOutputType: "utc",
      title: entry.cancelled ? `Cancelled: ${name}` : name,
      description,
      ...(entry.location ? { location: entry.location } : {}),
      ...(url ? { url } : {}),
      status: entry.cancelled ? "CANCELLED" : "CONFIRMED",
      busyStatus: entry.cancelled ? "FREE" : "BUSY",
      transp: entry.cancelled ? "TRANSPARENT" : "OPAQUE",
      // Calendar apps apply an update only when the sequence grows; minutes since 2026 always do.
      sequence: Math.max(0, Math.floor((entry.updatedAt.getTime() - SEQUENCE_EPOCH) / 60_000)),
    } satisfies EventAttributes;
  });
}

/** A one-event download ("Add to calendar"). */
export function eventCalendarResponse(entry: EventCalendarEntry, opts: { site: string; cache: "public" | "private" }): Response {
  const { error, value } = createEvents(eventAttributes([entry], opts.site), {
    productId: "civic-voices/events",
    method: "PUBLISH",
    calName: `${CLUB.name} events`,
  });
  if (error || !value) {
    console.error("[events] Could not build the calendar file", error);
    return new Response("Calendar unavailable.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  const file = entry.path.split("/").at(-1) ?? "event";
  return new Response(value, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="civic-voices-${file}.ics"`,
      "Cache-Control": opts.cache === "public" ? "public, max-age=300" : "private, no-store",
    },
  });
}
