import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ASSIGNMENT_KIND_META, type AssignmentStatus } from "@/modules/classes/constants";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getAssignments, type AssignmentSummary } from "@/modules/classes/staff/queries";
import { dueText } from "@/modules/classes/service";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/assignments">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Assignments · ${klass.title}` };
}

const GROUPS: { status: AssignmentStatus; title: string }[] = [
  { status: "published", title: "Open" },
  { status: "draft", title: "Drafts" },
  { status: "closed", title: "Closed" },
];

/** How much of the class has turned it in, split into returned and waiting. The numbers next to it say the same. */
function Progress({ counts, students }: { counts: AssignmentSummary["counts"]; students: number }) {
  if (students === 0) return null;
  const width = (n: number) => ({ width: `${(n / students) * 100}%` });
  return (
    <span aria-hidden className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <span className="bg-grape" style={width(counts.returned)} />
      <span className="bg-sun" style={width(counts.waiting)} />
      <span className="bg-coral/70" style={width(counts.missing)} />
    </span>
  );
}

function AssignmentItem({ assignment, students, now }: { assignment: AssignmentSummary; students: number; now: Date }) {
  const meta = ASSIGNMENT_KIND_META[assignment.kind];
  const { counts } = assignment;
  const href = `/admin/classes/${assignment.classId}/assignments/${assignment.id}`;
  return (
    <li className="relative flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-muted/50 @2xl:flex-row @2xl:items-center @2xl:gap-5 sm:px-5">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", tone(meta.tone).softBg)}>
          <Emoji name={meta.emoji} size={24} decorative />
        </span>
        <div className="min-w-0">
          <h3 className="font-sans text-[0.9375rem] leading-snug font-semibold tracking-normal">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 hover:underline hover:decoration-foreground/30 hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
            >
              {assignment.title}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {meta.label} · {assignment.points ? plural(assignment.points, "point") : "Feedback only"} · {assignment.dueAt ? dueText(assignment.dueAt, now) : "No due date"}
          </p>
        </div>
      </div>
      {assignment.status !== "draft" && (
        <div className="flex items-center gap-4 @2xl:w-80 @2xl:shrink-0 @4xl:w-[25rem]">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Progress counts={counts} students={students} />
            <p className="text-xs text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">
                {counts.turnedIn} of {students}
              </span>{" "}
              turned in · {counts.returned} returned{counts.missing > 0 && <> · <span className="font-semibold text-coral-ink">{counts.missing} missing</span></>}
            </p>
          </div>
          {counts.waiting > 0 && (
            <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-sun-strong px-2.5 text-xs font-semibold text-on-sun">
              <ClipboardCheck aria-hidden className="size-3.5" />
              {counts.waiting} to grade
            </span>
          )}
        </div>
      )}
    </li>
  );
}

export default async function AssignmentsPage({ params }: PageProps<"/admin/classes/[classId]/assignments">) {
  const { classId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const now = new Date();
  const { klass, students, assignments } = await getAssignments(viewer, classId, { now });
  const add = !readOnly && (
    <Button asChild>
      <Link href={`/admin/classes/${klass.id}/assignments/new`}>
        <Plus aria-hidden data-icon="inline-start" />
        New assignment
      </Link>
    </Button>
  );
  return (
    <Section id="assignments" title="Assignments" description="Counts cover the students who are in the class now." actions={assignments.length > 0 && add}>
      {assignments.length === 0 ? (
        <EmptyState
          emoji="bookmark-tabs"
          tone="grape"
          level={3}
          title="No assignments yet"
          description="Ask for a paragraph, a speech, a reflection, or a project. Start with a draft; students see it when you publish it."
          action={add || undefined}
        />
      ) : (
        <div className="space-y-8">
          {GROUPS.map(({ status, title }) => {
            const items = assignments.filter((assignment) => assignment.status === status);
            if (items.length === 0) return null;
            return (
              <section key={status} aria-labelledby={`group-${status}`}>
                <h3 id={`group-${status}`} className="mb-2.5 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase [font-family:inherit]">
                  {title} <span className="tabular-nums">({items.length})</span>
                </h3>
                <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
                  {items.map((assignment) => (
                    <AssignmentItem key={assignment.id} assignment={assignment} students={students} now={now} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Section>
  );
}
