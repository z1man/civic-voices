import "server-only";
import { can } from "@/lib/auth/permissions";
import { HubSection } from "@/modules/hub/components/hub-section";
import type { ProfileWidgetProps } from "@/modules/hub/widgets";
import { getAttendanceSummary } from "../queries";
import { AttendanceSummaryCard } from "./attendance-summary";

/**
 * Profile widget: meeting attendance, shown only when the viewer may see private data (the member
 * themselves or the advisor). Other members never see someone's attendance.
 */
export async function MeetingsProfileWidget({ profile, canSeePrivate, isSelf }: ProfileWidgetProps) {
  if (!canSeePrivate || !can({ role: profile.role, banned: false, consentStatus: "not_required" }, "rewards.earn")) return null;
  const summary = await getAttendanceSummary(profile.id);
  if (summary.held === 0 && summary.attended === 0) return null;
  return (
    <HubSection
      id="profile-meetings"
      eyebrow={isSelf ? "Only you and the club team can see this" : "Advisor view"}
      emoji="calendar"
      tone="coral"
      title="Meeting attendance"
    >
      <AttendanceSummaryCard summary={summary} compact />
    </HubSection>
  );
}
