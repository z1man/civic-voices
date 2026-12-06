import "server-only";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { LiveAccessError } from "@/modules/live/access";
import { getLiveSession } from "@/modules/live/queries";
import { sessionIdSchema } from "@/modules/live/validation";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" };

export async function GET(request: Request, context: RouteContext<"/api/live/[sessionId]">) {
  const viewer = await getCurrentUser();
  if (!viewer) return Response.json({ error: "Sign in again to reconnect to this room." }, { status: 401, headers });
  if (viewer.mustChangePassword) {
    return Response.json({
      error: "Change your temporary password before rejoining.",
      code: "password_change_required",
    }, { status: 403, headers });
  }
  if (!can(viewer, "learn.use")) {
    return Response.json({ error: "Live Quiz requires an active club account." }, { status: 403, headers });
  }
  const { sessionId } = await context.params;
  if (!sessionIdSchema.safeParse(sessionId).success) {
    return Response.json({ error: "This live room wasn't found." }, { status: 404, headers });
  }
  const limit = await rateLimit(`live:poll:${viewer.id}`, { limit: 240, windowSec: 60 });
  if (!limit.ok) {
    return Response.json({ error: "Too many refreshes. Reconnecting shortly." }, {
      status: 429,
      headers: { ...headers, "Retry-After": String(limit.retryAfterSec) },
    });
  }
  try {
    const view = await getLiveSession(viewer, sessionId, {
      projector: new URL(request.url).searchParams.get("projector") === "1",
    });
    return Response.json(view, { headers });
  } catch (error) {
    if (error instanceof LiveAccessError) return Response.json({ error: error.message }, { status: error.status, headers });
    throw error;
  }
}
