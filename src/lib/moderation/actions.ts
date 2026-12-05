"use server";

import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/actions";
import { rolesWith } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { notifyRoles } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { getModerationSource } from "@/modules/moderation-sources";
import { createReport } from "./index";
import { REPORT_REASONS, type ReportReason } from "./types";

const reportSchema = z.object({
  targetType: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]{1,39}$/, { error: "Unknown content type." }),
  targetId: z.string().trim().min(1).max(100),
  reason: z.enum(REPORT_REASONS.map((r) => r.id) as [ReportReason, ...ReportReason[]], { error: "Choose a reason." }),
  details: z.string().trim().max(1000, { error: "Please keep details under 1000 characters." }).optional(),
});

/**
 * Creates a confidential report for moderators (signed-in members only, rate-limited) and notifies
 * moderators. Used by the shared `<ReportButton>`. `targetType` is a ModerationSource type (e.g.
 * "forum_post") or "user"; unregistered types are still stored so no report is ever lost.
 */
export async function createReportAction(input: {
  targetType: string;
  targetId: string;
  reason: ReportReason;
  details?: string;
}): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in to report something.");

  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    return fail(flat.formErrors[0] ?? "Please check the report details.", flat.fieldErrors as Record<string, string[] | undefined>);
  }
  const { targetType, targetId, reason, details } = parsed.data;
  // Never drop a safety report: unknown types are still stored (and shown raw to moderators).
  if (targetType !== "user" && !getModerationSource(targetType)) {
    console.warn(`[moderation] report for unregistered content type "${targetType}" — add it to src/modules/moderation-sources.ts`);
  }

  const limit = await rateLimit(`report:user:${user.id}`, { limit: 10, windowSec: 60 * 60 });
  if (!limit.ok) return fail("You've sent a lot of reports recently. A moderator will look at them soon — please try again later.");

  const report = await createReport({ reporterId: user.id, targetType, targetId, reason, details });
  if (!report.duplicate) {
    const label = REPORT_REASONS.find((r) => r.id === reason)?.label ?? reason;
    await notifyRoles(
      rolesWith("content.moderate"),
      { type: "report", title: "New report to review", body: label, href: "/admin/reports", emoji: "triangular-flag" },
      { exceptUserId: user.id },
    );
  }
  return ok({ id: report.id }, "Thanks for letting us know. A moderator will take a look — your report is private.");
}
