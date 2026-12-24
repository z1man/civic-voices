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
import { CLASS_STATUS_META, type ClassStatus } from "@/modules/classes/constants";
import { ClassCard, TodayPanel } from "@/modules/classes/staff/components/class-card";
import { Flash } from "@/modules/classes/staff/components/flash";
import { CLASS_VIEWS } from "@/modules/classes/staff/constants";
import { parseClassView } from "@/modules/classes/staff/logic";
import { listStaffClasses } from "@/modules/classes/staff/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Classes" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/classes")!;

const NewClass = () => (
  <Button asChild size="lg">
    <Link href="/admin/classes/new">
      <Plus aria-hidden data-icon="inline-start" />
      New class
    </Link>
  </Button>
);

const EMPTY: Record<ClassStatus, { title: string; description: string }> = {
  active: { title: "No active classes", description: "Publish a draft when it's ready for students, or start a new class." },
  draft: { title: "No drafts", description: "A new class starts as a draft that only its teachers can see, so you can set it up in peace." },
  archived: { title: "Nothing archived", description: "When a class ends, archive it. Students can still look back at their work and feedback." },
};

export default async function StaffClassesPage({ searchParams }: PageProps<"/admin/classes">) {
  const viewer = await requireUser();
  if (!can(viewer, "classes.manage")) return <NoAccess item={nav} />;
  const now = new Date();
  const [query, { classes, today }] = await Promise.all([searchParams, listStaffClasses(viewer, { now })]);
  const view = parseClassView(query.view);
  const shown = classes.filter((card) => card.status === view);
  const everything = can(viewer, "classes.manage_all");

  return (
    <>
      <Flash />
      <PageHeader
        title="Classes"
        description={everything ? "Every class in the club, including the ones other teachers run." : "The classes you teach: people, sessions, assignments, and grades."}
        emoji={nav.emoji}
        tone={nav.tone}
        actions={<NewClass />}
      />
      <TodayPanel sessions={today} now={now} />
      {classes.length === 0 ? (
        <EmptyState
          emoji="school"
          tone="grape"
          title="Set up your first class"
          description="Give it a title, follow one of the club's courses if you like, then add sessions and students. Nobody sees it until you publish."
          action={<NewClass />}
        />
      ) : (
        <>
          <FilterChips
            label="Which classes"
            className="mb-5"
            chips={CLASS_VIEWS.map((option) => ({
              label: CLASS_STATUS_META[option].label,
              href: option === "active" ? "/admin/classes" : `/admin/classes?view=${option}`,
              active: view === option,
              count: classes.filter((card) => card.status === option).length,
            }))}
          />
          {shown.length > 0 ? (
            <div className="@container">
              <ul className="grid gap-4 @4xl:grid-cols-2">
                {shown.map((card) => (
                  <ClassCard key={card.id} card={card} />
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState emoji="school" tone="grape" {...EMPTY[view]} action={view === "archived" ? undefined : <NewClass />} />
          )}
        </>
      )}
    </>
  );
}
