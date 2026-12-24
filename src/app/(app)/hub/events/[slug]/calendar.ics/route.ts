import "server-only";
import { getCurrentUser } from "@/lib/auth/session";
import { eventCalendarResponse, getMemberCalendarEntry } from "@/modules/events/calendar";
import { feedOrigin } from "@/modules/meetings/calendar";

export const dynamic = "force-dynamic";

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" } });

/**
 * "Add to calendar" for members: title, time and place of one event, never the online room. The proxy skips
 * paths with a file extension, so the sign-in check happens here.
 */
export async function GET(_request: Request, context: RouteContext<"/hub/events/[slug]/calendar.ics">): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return text("Sign in to download this event.", 401);
  if (user.mustChangePassword) return text("Change your temporary password first.", 403);
  const { slug } = await context.params;
  const entry = await getMemberCalendarEntry(slug);
  if (!entry) return text("That event isn't available.", 404);
  return eventCalendarResponse(entry, { site: feedOrigin(), cache: "private" });
}
