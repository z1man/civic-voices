import "server-only";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { csvResponse, toCsv } from "@/lib/csv";
import { rateLimit } from "@/lib/rate-limit";
import { clubDayKey } from "@/lib/time";
import { getMemberReport } from "@/modules/insights/queries";

export const dynamic = "force-dynamic";

/** Member report for the advisor: private, never cached, rate-limited and audited. */
export async function GET() {
  const viewer = await getCurrentUser();
  if (!viewer || viewer.mustChangePassword) return new Response("Sign in again to download the report.", { status: 401 });
  if (!can(viewer, "insights.view")) return new Response("Only the advisor can download the member report.", { status: 403 });
  const limit = await rateLimit(`insights:report:${viewer.id}`, { limit: 10, windowSec: 600 });
  if (!limit.ok) return new Response("Too many downloads. Try again in a few minutes.", { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  const rows = await getMemberReport(viewer);
  await audit(viewer.id, "insights.report_exported", { targetType: "report", meta: { rows: rows.length - 1 } });
  return csvResponse(toCsv(rows), `civic-voices-members-${clubDayKey()}.csv`);
}
