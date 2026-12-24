import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { StaffEventList, TodayPanel } from "@/modules/events/components/staff/event-list";
import { EventsFlash } from "@/modules/events/components/staff/flash";
import { StaffEventsTabs } from "@/modules/events/components/staff/tabs";
import { STAFF_VIEWS, type StaffView } from "@/modules/events/constants";
import { countIdeas } from "@/modules/events/queries";
import { parseStaffView } from "@/modules/events/service";
import { listStaffEvents } from "@/modules/events/staff-queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Events" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/events")!;

const NewEvent = () => (
  <Button asChild size="lg">
    <Link href="/admin/events/new">
      <Plus aria-hidden data-icon="inline-start" />
      New event
    </Link>
  </Button>
);

const VIEWS: Record<StaffView, { label: string; empty: { title: string; description: string } }> = {
  upcoming: { label: "Upcoming", empty: { title: "Nothing is coming up", description: "Publish a draft, plan something new, or see what members suggested under Ideas." } },
  drafts: { label: "Drafts", empty: { title: "No drafts", description: "A new event starts as a draft that only organizers can see." } },
  past: { label: "Past", empty: { title: "No past events yet", description: "After an event, this is where you take attendance and write the recap." } },
};

export default async function StaffEventsPage({ searchParams }: PageProps<"/admin/events">) {
  const viewer = await requireUser();
  if (!can(viewer, "events.manage")) return <NoAccess item={nav} />;
  const now = new Date();
  const [query, events, ideas] = await Promise.all([searchParams, listStaffEvents(viewer, now), countIdeas()]);
  const view = parseStaffView(query.view);
  const none = STAFF_VIEWS.every((option) => events[option].length === 0);

  return (
    <>
      <EventsFlash />
      <PageHeader title="Events" description={nav.description} emoji={nav.emoji} tone={nav.tone} actions={<NewEvent />} rule={false} className="mb-4 sm:mb-5" />
      <StaffEventsTabs ideas={ideas} />
      <TodayPanel events={[...events.upcoming, ...events.past]} now={now} />
      {none ? (
        <EmptyState
          emoji="calendar"
          tone="sun"
          title="Plan the club's first event"
          description="Fill in the date, the place, and what people will do. Nobody sees it until you publish."
          action={<NewEvent />}
          secondaryAction={
            ideas.open > 0 ? (
              <Button asChild size="lg" variant="outline">
                <Link href="/admin/events/ideas">See members&apos; ideas</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <FilterChips
            label="Which events"
            className="mb-5"
            chips={STAFF_VIEWS.map((option) => ({
              label: VIEWS[option].label,
              href: option === "upcoming" ? "/admin/events" : `/admin/events?view=${option}`,
              active: view === option,
              count: events[option].length,
            }))}
          />
          {events[view].length > 0 ? (
            <StaffEventList events={events[view]} now={now} byMonth={view !== "drafts"} />
          ) : (
            <EmptyState emoji="calendar" tone="sun" {...VIEWS[view].empty} action={view === "past" ? undefined : <NewEvent />} />
          )}
        </>
      )}
    </>
  );
}
