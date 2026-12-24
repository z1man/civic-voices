import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { NewClassForm } from "@/modules/classes/staff/components/class-form";
import { listCourseOptions } from "@/modules/classes/staff/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "New class" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/classes")!;

export default async function NewClassPage() {
  const viewer = await requireUser();
  if (!can(viewer, "classes.manage")) return <NoAccess item={nav} />;
  const courses = await listCourseOptions(viewer);
  return (
    <div className="max-w-4xl">
      <PageHeader
        size="compact"
        title="New class"
        description="Start with the basics. The class stays a draft until you publish it, so you can add sessions, materials, and students first."
        emoji={nav.emoji}
        tone={nav.tone}
        breadcrumb={[{ label: "Classes", href: "/admin/classes" }, { label: "New class" }]}
      />
      <NewClassForm courses={courses} />
    </div>
  );
}
