import { RefreshOnTabChange } from "@/components/shared/refresh-on-tab-change";
import { Flash } from "@/modules/classes/staff/components/flash";
import { StaffClassHeader } from "@/modules/classes/staff/components/class-header";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getClassHeader } from "@/modules/classes/staff/queries";

/** The class header and tabs. Pages check access again: a layout isn't rendered on every navigation. */
export default async function ManagedClassLayout({ children, params }: LayoutProps<"/admin/classes/[classId]">) {
  const { classId } = await params;
  const { viewer } = await managedClass(classId);
  const header = await getClassHeader(viewer, classId);
  return (
    <>
      <Flash />
      <RefreshOnTabChange />
      <StaffClassHeader {...header} />
      {/* Pages lay out by the space they get (`@xl:`…), not by the window: the sidebar takes a third of a tablet. */}
      <div className="@container">{children}</div>
    </>
  );
}
