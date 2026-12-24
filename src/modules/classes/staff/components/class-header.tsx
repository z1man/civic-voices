import Link from "next/link";
import { ArrowUpRight, Lock, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import type { ClassHeader } from "../queries";
import { ClassTabs } from "./class-tabs";
import { ClassStatusPill } from "./pills";

const names = new Intl.ListFormat("en-US", { type: "conjunction" });

/** Title, state and tabs of one class. Stays in place while the teacher moves between its pages. */
export function StaffClassHeader({ klass, students, waiting, teachers, teaching }: ClassHeader) {
  const base = `/admin/classes/${klass.id}`;
  return (
    <>
      <PageHeader
        size="compact"
        rule={false}
        className="mb-4 sm:mb-5"
        breadcrumb={[{ label: "Classes", href: "/admin/classes" }, { label: klass.title }]}
        title={klass.title}
        emoji={klass.emoji}
        tone={klass.tone}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
            <ClassStatusPill status={klass.status} />
            <span className="inline-flex items-center gap-1.5">
              <Users aria-hidden className="size-3.5" />
              {klass.capacity ? `${students} of ${plural(klass.capacity, "student")}` : plural(students, "student")}
            </span>
            {klass.scheduleNote && <span>{klass.scheduleNote}</span>}
            {!teaching && teachers.length > 0 && <span>Taught by {names.format(teachers)}</span>}
          </span>
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/classes/${klass.id}`}>
              Student view
              <ArrowUpRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        }
      />
      <ClassTabs
        label={`${klass.title} sections`}
        items={[
          { label: "Overview", href: base },
          { label: "People", href: `${base}/people` },
          { label: "Sessions", href: `${base}/sessions` },
          { label: "Assignments", href: `${base}/assignments`, count: waiting, attention: true },
          { label: "Gradebook", href: `${base}/gradebook` },
          { label: "Materials", href: `${base}/materials` },
          { label: "Settings", href: `${base}/settings` },
        ]}
      />
      {klass.status === "archived" && (
        <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3 text-sm ring-1 ring-sun/50">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
          <p>
            <span className="font-semibold">This class is archived, so it&apos;s read-only.</span> You can still grade and return work.{" "}
            <Link href={base} className="font-medium text-primary underline underline-offset-4">
              Reopen it on the Overview tab
            </Link>{" "}
            to change anything else.
          </p>
        </div>
      )}
    </>
  );
}
