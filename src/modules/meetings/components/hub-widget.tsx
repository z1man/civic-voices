import "server-only";
import { can } from "@/lib/auth/permissions";
import { HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { getAttendanceSummary } from "../queries";
import { AttendanceSummaryCard } from "./attendance-summary";

/**
 * Hub rail widget (`area: "rail"`): the member's private attendance totals. Renders nothing for guests or
 * before the member has anything to show (no meetings held yet).
 */
export async function MeetingsHubWidget({ user, now }: HubWidgetProps) {
  if (!can(user, "rewards.earn")) return null;
  const summary = await getAttendanceSummary(user.id, { now });
  if (summary.held === 0 && summary.attended === 0) return null;
  return (
    <HubSection id="meetings-attendance" eyebrow="Meetings" emoji="calendar" tone="coral" title="Your attendance" href="/meetings" linkLabel="All meetings">
      <AttendanceSummaryCard summary={summary} compact />
    </HubSection>
  );
}
