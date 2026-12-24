/** Search-engine and link-preview data for public events (client-safe). Built only from `PublicEvent`, so it can't leak more. */
import { CLUB } from "@/config/club";
import { absoluteUrl } from "@/modules/site/seo";
import type { PublicEvent } from "./public";
import { publicHref } from "./service";

const ATTENDANCE_MODE = { in_person: "OfflineEventAttendanceMode", online: "OnlineEventAttendanceMode", hybrid: "MixedEventAttendanceMode" } as const;

/** schema.org Event. No people, no online room; the place only when it's public. */
export function eventJsonLd(event: PublicEvent): Record<string, unknown> {
  const url = absoluteUrl(publicHref(event.slug));
  const places = [
    event.location ? { "@type": "Place", name: event.location, address: event.location } : null,
    event.format === "online" || event.format === "hybrid" ? { "@type": "VirtualLocation", url } : null,
  ].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.summary,
    url,
    startDate: event.startsAt.toISOString(),
    endDate: event.endsAt.toISOString(),
    eventStatus: `https://schema.org/${event.status === "cancelled" ? "EventCancelled" : "EventScheduled"}`,
    ...(event.format ? { eventAttendanceMode: `https://schema.org/${ATTENDANCE_MODE[event.format]}` } : {}),
    ...(places.length > 0 ? { location: places.length === 1 ? places[0] : places } : {}),
    image: absoluteUrl("/opengraph-image"),
    organizer: { "@type": "Organization", name: CLUB.name, url: absoluteUrl("/") },
  };
}
