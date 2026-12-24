import "server-only";
import { eventCalendarResponse } from "@/modules/events/calendar";
import { getPublicCalendarEntry } from "@/modules/events/public";
import { feedOrigin } from "@/modules/meetings/calendar";

export const dynamic = "force-dynamic";

/** "Add to calendar" for a public event, with the public page's privacy: no hidden place, no online room, no people. */
export async function GET(_request: Request, context: RouteContext<"/events/[slug]/calendar.ics">): Promise<Response> {
  const { slug } = await context.params;
  const entry = await getPublicCalendarEntry(slug);
  if (!entry) return new Response("That event isn't available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  return eventCalendarResponse(entry, { site: feedOrigin(), cache: "public" });
}
