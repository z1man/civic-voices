import type { HubWidgetProps } from "@/modules/hub/widgets";
import { HubSection } from "@/modules/hub/components/hub-section";
import { getRecentDiscussions } from "../queries";
import { ThreadList } from "./thread-list";

/**
 * Hub dashboard widget "Recent discussions": the latest published threads the member can see
 * (never pending or hidden ones). Renders nothing when the forum is empty.
 */
export async function ForumHubWidget({ user }: HubWidgetProps) {
  const threads = await getRecentDiscussions(user, 4);
  if (threads.length === 0) return null;
  return (
    <HubSection
      id="forum-recent"
      eyebrow="Forum"
      emoji="speech-balloon"
      tone="teal"
      title="Recent discussions"
      href="/forum"
      linkLabel="Open the forum"
    >
      <ThreadList threads={threads} label="Recent forum discussions" showCategory />
    </HubSection>
  );
}
