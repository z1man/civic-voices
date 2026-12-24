import "server-only";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { HubSection } from "@/modules/hub/components/hub-section";
import { runAnnouncementDispatch } from "../dispatch";
import { countUnreadAnnouncements, getHubAnnouncements } from "../queries";
import { NoticeList } from "./notice-list";

/**
 * Hub widget "Announcements": up to three posts that are unread, still need the member's confirmation, or are
 * pinned. Renders nothing when there are none. Also sends notifications that came due since the last visit.
 */
export async function AnnouncementsHubWidget({ user, now }: HubWidgetProps) {
  await runAnnouncementDispatch(now);
  const [notices, unread] = await Promise.all([getHubAnnouncements(user, now), countUnreadAnnouncements(user, now)]);
  if (notices.length === 0) return null;
  return (
    <HubSection id="announcements" title="Announcements" href="/announcements" linkLabel={unread > 0 ? `See all · ${unread} unread` : "See all"}>
      <NoticeList notices={notices} now={now} label="Announcements for you" />
    </HubSection>
  );
}
