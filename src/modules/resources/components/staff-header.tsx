import { PageHeader } from "@/components/shared/page-header";
import { TabNav } from "@/components/shared/tab-nav";
import { ADMIN_NAV } from "@/modules/registry";

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

/** Title and tabs of the two staff lists. */
export function StaffHeader({ title, description, actions }: { title: string; description: string; actions?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} description={description} emoji={nav.emoji} tone={nav.tone} actions={actions} rule={false} className="mb-4 sm:mb-5" />
      <TabNav
        label="Resources"
        className="mb-6"
        items={[
          { label: "Library", href: "/admin/resources" },
          { label: "Collections", href: "/admin/resources/collections" },
        ]}
      />
    </>
  );
}
