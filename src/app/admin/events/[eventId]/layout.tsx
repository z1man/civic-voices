import { RefreshOnTabChange } from "@/components/shared/refresh-on-tab-change";
import { StaffEventHeader } from "@/modules/events/components/staff/event-header";
import { organizerPage } from "@/modules/events/staff-page";

/** The event's header and tabs. Pages check access again: a layout isn't rendered on every navigation. */
export default async function StaffEventLayout({ children, params }: LayoutProps<"/admin/events/[eventId]">) {
  const data = await organizerPage((await params).eventId);
  return (
    <>
      <RefreshOnTabChange />
      <StaffEventHeader data={data} now={new Date()} />
      {children}
    </>
  );
}
