import { TabNav } from "@/components/shared/tab-nav";

/** Tabs between the member pages: what's on, and what members would like next. */
export function EventsTabs({ openIdeas }: { openIdeas: number }) {
  return (
    <TabNav
      label="Events sections"
      items={[
        { label: "What's on", href: "/hub/events" },
        { label: "Ideas", href: "/hub/events/ideas", count: openIdeas },
      ]}
    />
  );
}
