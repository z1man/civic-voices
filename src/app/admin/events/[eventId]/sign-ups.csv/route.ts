import "server-only";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { csvResponse } from "@/lib/csv";
import { rateLimit } from "@/lib/rate-limit";
import { STAFF_ONLY } from "@/modules/events/access";
import { exportSignUps } from "@/modules/events/staff-mutations";

export const dynamic = "force-dynamic";

const refuse = (message: string, status: number, headers: Record<string, string> = {}) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", ...headers } });

/** Sign-ups, helper roles and attendance of one event, for organizers. No emails; every download is audited. */
export async function GET(_request: Request, context: RouteContext<"/admin/events/[eventId]/sign-ups.csv">): Promise<Response> {
  const viewer = await getCurrentUser();
  if (!viewer) return refuse("Sign in to download sign-ups.", 401);
  if (viewer.mustChangePassword) return refuse("Change your temporary password first.", 403);
  if (!can(viewer, "events.manage")) return refuse(STAFF_ONLY, 403);
  const limit = await rateLimit(`events:export:${viewer.id}`, { limit: 30, windowSec: 10 * 60 });
  if (!limit.ok) return refuse("That's a lot of downloads. Please try again in a few minutes.", 429, { "Retry-After": String(limit.retryAfterSec) });

  const { eventId } = await context.params;
  try {
    const file = await exportSignUps(viewer, eventId);
    return file ? csvResponse(file.csv, file.filename) : refuse("That event could not be found.", 404);
  } catch (error) {
    if (error instanceof UserFacingError) return refuse(error.message, 403);
    throw error;
  }
}
