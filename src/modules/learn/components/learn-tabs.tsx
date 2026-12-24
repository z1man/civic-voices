import { TabNav } from "@/components/shared/tab-nav";

/** The learning area's three pages. Goes right under a `PageHeader` without its rule. */
export function LearnTabs() {
  return (
    <TabNav label="Learning" items={[
      { label: "Courses", href: "/learn" },
      { label: "My learning", href: "/learn/progress" },
      { label: "Notes", href: "/learn/notes" },
    ]} />
  );
}
