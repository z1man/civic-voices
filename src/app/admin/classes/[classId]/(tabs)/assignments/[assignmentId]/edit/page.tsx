import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { clubTimeOfDay } from "@/lib/dates";
import { clubDayKey } from "@/lib/time";
import { EditAssignmentForm } from "@/modules/classes/staff/components/assignment-forms";
import { ReadOnlyNotice } from "@/modules/classes/staff/components/read-only";
import { DEFAULT_DUE_TIME } from "@/modules/classes/staff/constants";
import { isId, managedClass } from "@/modules/classes/staff/page-data";
import { getAssignmentForm } from "@/modules/classes/staff/queries";

type Props = PageProps<"/admin/classes/[classId]/assignments/[assignmentId]/edit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Edit assignment · ${klass.title}` };
}

export default async function EditAssignmentPage({ params }: Props) {
  const { classId, assignmentId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  if (!isId(assignmentId)) notFound();
  const { klass, sessions, assignment } = await getAssignmentForm(viewer, classId, assignmentId);
  if (!assignment) notFound();
  const back = `/admin/classes/${klass.id}/assignments/${assignment.id}`;
  return (
    <>
      <Link
        href={back}
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {assignment.title}
      </Link>
      <h2 className="mt-3 mb-5 font-display text-xl font-semibold tracking-tight sm:text-2xl">Edit assignment</h2>
      {readOnly ? (
        <ReadOnlyNotice back={back} />
      ) : (
        <EditAssignmentForm
          classId={klass.id}
          classStatus={klass.status}
          sessions={sessions}
          values={{
            id: assignment.id,
            title: assignment.title,
            instructions: assignment.instructions,
            kind: assignment.kind,
            points: assignment.points,
            dueDate: assignment.dueAt ? clubDayKey(assignment.dueAt) : "",
            dueTime: assignment.dueAt ? clubTimeOfDay(assignment.dueAt) : DEFAULT_DUE_TIME,
            allowLate: assignment.allowLate,
            allowResubmit: assignment.allowResubmit,
            sessionId: assignment.sessionId,
            status: assignment.status,
          }}
        />
      )}
    </>
  );
}
