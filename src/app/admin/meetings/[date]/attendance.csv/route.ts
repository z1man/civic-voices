import "server-only";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { exportAttendance } from "@/modules/meetings/mutations";
import { isDateKey } from "@/modules/meetings/service";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

function text(body: string, status: number, extra: Record<string, string> = {}) {
  return new Response(body, { status, headers: { ...PRIVATE, "Content-Type": "text/plain; charset=utf-8", ...extra } });
}

/**
 * Attendance CSV for one meeting (display name, @username, role, RSVP, attended, method, time). Staff only
 * (`meetings.manage`), never includes emails, and every export is audited.
 */
export async function GET(_request: Request, context: { params: Promise<{ date: string }> }) {
  const viewer = await getCurrentUser();
  if (!viewer) return text("Sign in to export attendance.", 401);
  if (viewer.mustChangePassword) return text("Change your temporary password first.", 403);
  if (!can(viewer, "meetings.manage")) return text("Only club leaders and the advisor can export attendance.", 403);

  const { date } = await context.params;
  if (!isDateKey(date)) return text("No meeting on that date.", 404);

  const limit = await rateLimit(`meetings:export:${viewer.id}`, { limit: 30, windowSec: 10 * 60 });
  if (!limit.ok) return text("Too many downloads — try again in a few minutes.", 429, { "Retry-After": String(limit.retryAfterSec) });

  try {
    const file = await exportAttendance(viewer, date);
    if (!file) return text("No meeting on that date.", 404);
    // The BOM makes spreadsheet apps read names with accents correctly.
    return new Response(`\uFEFF${file.csv}`, {
      headers: {
        ...PRIVATE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof UserFacingError) return text(error.message, 403);
    throw error;
  }
}
