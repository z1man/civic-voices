import "server-only";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { csvResponse } from "@/lib/csv";
import { rateLimit } from "@/lib/rate-limit";
import { exportGradebook } from "@/modules/classes/staff/mutations";
import { isId } from "@/modules/classes/staff/page-data";

export const dynamic = "force-dynamic";

function text(body: string, status: number, headers: Record<string, string> = {}) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}

/** Returned scores of one class as CSV, for its teachers: names and usernames, never emails. Audited. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/classes/[classId]/gradebook.csv">) {
  const viewer = await getCurrentUser();
  if (!viewer) return text("Sign in to download the gradebook.", 401);
  if (viewer.mustChangePassword) return text("Change your temporary password first.", 403);
  if (!can(viewer, "classes.manage")) return text("Only a class's teachers can download its gradebook.", 403);
  const { classId } = await params;
  if (!isId(classId)) return text("That class isn't available.", 404);

  const limit = await rateLimit(`classes:export:${viewer.id}`, { limit: 30, windowSec: 10 * 60 });
  if (!limit.ok) return text("Too many downloads. Try again in a few minutes.", 429, { "Retry-After": String(limit.retryAfterSec) });
  try {
    const { csv, filename } = await exportGradebook(viewer, classId);
    return csvResponse(csv, filename);
  } catch (error) {
    // The same answer for a class that doesn't exist and one that someone else teaches.
    if (error instanceof UserFacingError) return text(error.message, 404);
    throw error;
  }
}
