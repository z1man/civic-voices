import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { formatSpan } from "@/lib/dates";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { EVENT_KIND_META } from "./constants";
import { eventsEvents } from "./schema";
import { memberHref } from "./service";

/** Published events, past ones included, by title, text, place or recap (all open to every signed-in member). */
const events: SearchSource = {
  type: "event",
  label: "Events",
  tone: "sun",
  async search(_viewer, query, limit) {
    const rows = await db
      .select({
        id: eventsEvents.id,
        slug: eventsEvents.slug,
        title: eventsEvents.title,
        summary: eventsEvents.summary,
        description: eventsEvents.description,
        recap: eventsEvents.recap,
        kind: eventsEvents.kind,
        emoji: eventsEvents.emoji,
        startsAt: eventsEvents.startsAt,
        endsAt: eventsEvents.endsAt,
      })
      .from(eventsEvents)
      .where(
        and(
          eq(eventsEvents.status, "published"),
          matchesAll(query, [eventsEvents.title, eventsEvents.summary, eventsEvents.description, eventsEvents.location, eventsEvents.recap]),
        ),
      )
      .orderBy(titleRank(eventsEvents.title, query), desc(eventsEvents.startsAt))
      .limit(limit);
    return rows.map((event) => ({
      id: event.id,
      title: event.title,
      excerpt: matchExcerpt([event.summary, event.description, event.recap].filter(Boolean).join("\n\n"), query),
      href: memberHref(event.slug),
      meta: `${EVENT_KIND_META[event.kind].label} · ${formatSpan(event.startsAt, event.endsAt)}`,
      emoji: event.emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [events];
