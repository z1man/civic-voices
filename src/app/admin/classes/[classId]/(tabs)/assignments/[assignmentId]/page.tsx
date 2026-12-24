import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Pencil } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { AssignmentStatusButton, DeleteAssignmentButton, type AssignmentActionsProps } from "@/modules/classes/staff/components/assignment-forms";
import { StatStrip } from "@/modules/classes/staff/components/overview-panels";
import { AssignmentStatusPill, KindPill, Pill, WorkPill } from "@/modules/classes/staff/components/pills";
import { isWaiting } from "@/modules/classes/staff/logic";
import { isId, managedClass } from "@/modules/classes/staff/page-data";
import { getAssignment, type AssignmentRow, type StudentWork } from "@/modules/classes/staff/queries";
import { dueText, formatScore } from "@/modules/classes/service";

type Props = PageProps<"/admin/classes/[classId]/assignments/[assignmentId]">;

const load = cache(async (classId: string, assignmentId: string) => {
  const { viewer } = await managedClass(classId);
  return isId(assignmentId) ? getAssignment(viewer, classId, assignmentId) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { classId, assignmentId } = await params;
  const detail = await load(classId, assignmentId);
  return { title: detail ? `${detail.assignment.title} · ${detail.klass.title}` : "Assignment" };
}

function StudentRow({ student, assignment }: { student: StudentWork; assignment: AssignmentRow }) {
  const { submission, state, missing, revising } = student;
  const waiting = isWaiting(submission);
  const hasWork = submission !== null && submission.status !== "draft";
  const score = submission && (state === "graded" || state === "returned") ? formatScore(submission.score, assignment.points) : null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,0.7fr)_6.5rem] @2xl:gap-4 sm:px-5">
      <UserChip user={student} />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @max-2xl:col-start-1">
        <WorkPill state={state} missing={missing} />
        {revising && <Pill tone="sky">Revising</Pill>}
        {hasWork && submission.submittedAt && (
          <span className="text-xs text-muted-foreground">
            {submission.attempt > 1 && `Version ${submission.attempt}, `}
            {formatClub(submission.submittedAt, "MMM d, h:mm a")}
          </span>
        )}
        {score && <span className="text-xs font-semibold tabular-nums @2xl:hidden">{score}</span>}
      </div>
      <p className="text-sm tabular-nums @max-2xl:hidden">{score ?? <span className="text-muted-foreground">–</span>}</p>
      <div className="@max-2xl:col-start-2 @max-2xl:row-span-2 @max-2xl:row-start-1 @2xl:text-right">
        {hasWork && (
          <Button asChild size="sm" variant={waiting ? "default" : "outline"}>
            <Link href={`/admin/classes/${assignment.classId}/assignments/${assignment.id}/grade/${student.userId}`}>
              {waiting ? "Grade" : "Open"}
              <span className="sr-only"> {student.displayName}&apos;s work</span>
            </Link>
          </Button>
        )}
      </div>
    </li>
  );
}

export default async function AssignmentPage({ params }: Props) {
  const { classId, assignmentId } = await params;
  const [{ readOnly }, detail] = await Promise.all([managedClass(classId), load(classId, assignmentId)]);
  if (!detail) notFound();
  const { klass, assignment, session, counts, students, started, hasTurnedInWork } = detail;
  const now = new Date();
  const base = `/admin/classes/${klass.id}`;
  const href = `${base}/assignments/${assignment.id}`;
  const first = students.find((student) => student.state === "turned_in" || student.state === "late") ?? students.find((student) => isWaiting(student.submission));
  const draft = assignment.status === "draft";
  const actions: AssignmentActionsProps = {
    classId: klass.id,
    assignmentId: assignment.id,
    title: assignment.title,
    status: assignment.status,
    classStatus: klass.status,
    students: students.length,
    waiting: counts.waiting,
    started,
    hasTurnedInWork,
  };

  return (
    <>
      <Link
        href={`${base}/assignments`}
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All assignments
      </Link>
      <div className="mt-3 mb-6 flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{assignment.title}</h2>
            <AssignmentStatusPill status={assignment.status} />
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
            <KindPill kind={assignment.kind} />
            <span>{assignment.points ? plural(assignment.points, "point") : "Feedback only"}</span>
            <span>{assignment.dueAt ? dueText(assignment.dueAt, now) : "No due date"}</span>
            {session && (
              <Link href={`${base}/sessions/${session.id}`} className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                For {session.title}, {formatDay(session.startsAt)}
              </Link>
            )}
            <Link href={`/classes/${klass.id}/assignments/${assignment.id}`} className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              See it as a student
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {first && (
            <Button asChild>
              <Link href={`${href}/grade/${first.userId}`}>
                <ClipboardCheck aria-hidden data-icon="inline-start" />
                Start grading
              </Link>
            </Button>
          )}
          {!readOnly && (
            <>
              <Button asChild variant="outline">
                <Link href={`${href}/edit`}>
                  <Pencil aria-hidden data-icon="inline-start" />
                  Edit
                </Link>
              </Button>
              <AssignmentStatusButton {...actions} />
            </>
          )}
        </div>
      </div>

      <div className="space-y-6">
        {!draft && (
          <StatStrip
            stats={[
              { label: "Turned in", value: `${counts.turnedIn} of ${students.length}` },
              { label: "To grade", value: counts.waiting },
              { label: "Returned", value: counts.returned },
              { label: "Missing", value: counts.missing },
            ]}
          />
        )}
        <details open={draft} className="rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          <summary className="cursor-pointer rounded-xl px-5 py-3.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Instructions and rules
          </summary>
          <div className="space-y-4 border-t border-border/70 px-5 py-4">
            {assignment.instructions ? <Markdown source={assignment.instructions} size="sm" /> : <p className="text-sm text-muted-foreground">No instructions yet.</p>}
            <p className="text-xs text-muted-foreground">
              {assignment.allowLate ? "Late work is accepted and marked late." : "No late work."} {assignment.allowResubmit ? "Students can revise returned work." : "Returned work can't be revised."}
            </p>
          </div>
        </details>

        {draft ? (
          <p className="text-sm text-muted-foreground">Students can&apos;t see this draft. Their work appears here after you publish it.</p>
        ) : students.length === 0 ? (
          <EmptyState
            size="sm"
            level={3}
            emoji="raising-hands"
            tone="grape"
            title="No students yet"
            description="Add students or share the class code, and their work shows up here."
            action={
              <Button asChild variant="outline">
                <Link href={`${base}/people`}>Go to People</Link>
              </Button>
            }
          />
        ) : (
          <section aria-labelledby="work-title">
            <h3 id="work-title" className="mb-3 font-display text-lg font-semibold">
              Student work
            </h3>
            <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              {students.map((student) => (
                <StudentRow key={student.userId} student={student} assignment={assignment} />
              ))}
            </ul>
          </section>
        )}
        {!readOnly && <DeleteAssignmentButton {...actions} />}
      </div>
    </>
  );
}
