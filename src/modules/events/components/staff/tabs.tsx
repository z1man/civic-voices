import { TabNav } from "@/components/shared/tab-nav";

/** Between the events and what members would like next. Ideas waiting for approval are highlighted. */
export function StaffEventsTabs({ ideas }: { ideas: { open: number; pending: number } }) {
  return (
    <TabNav
      label="Events sections"
      className="mb-6"
      items={[
        { label: "Events", href: "/admin/events" },
        { label: "Ideas", href: "/admin/events/ideas", count: ideas.open + ideas.pending, attention: ideas.pending > 0 },
      ]}
    />
  );
}
