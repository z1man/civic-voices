import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewAssignmentForm } from "@/modules/classes/staff/components/assignment-forms";
import { ReadOnlyNotice } from "@/modules/classes/staff/components/read-only";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getAssignmentForm, getClassHeader } from "@/modules/classes/staff/queries";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/assignments/new">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `New assignment · ${klass.title}` };
}

export default async function NewAssignmentPage({ params, searchParams }: PageProps<"/admin/classes/[classId]/assignments/new">) {
  const [{ classId }, query] = await Promise.all([params, searchParams]);
  const { viewer, readOnly } = await managedClass(classId);
  const [{ klass, sessions }, { students }] = await Promise.all([getAssignmentForm(viewer, classId), getClassHeader(viewer, classId)]);
  const back = `/admin/classes/${klass.id}/assignments`;
  return (
    <>
      <Link
        href={back}
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All assignments
      </Link>
      <h2 className="mt-3 mb-5 font-display text-xl font-semibold tracking-tight sm:text-2xl">New assignment</h2>
      {readOnly ? (
        <ReadOnlyNotice back={back} />
      ) : (
        <NewAssignmentForm
          classId={klass.id}
          classStatus={klass.status}
          students={students}
          sessions={sessions}
          sessionId={sessions.find((session) => session.id === query.session)?.id ?? null}
        />
      )}
    </>
  );
}
