import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewMaterialForm } from "@/modules/classes/staff/components/material-forms";
import { ReadOnlyNotice } from "@/modules/classes/staff/components/read-only";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getMaterialForm } from "@/modules/classes/staff/queries";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/materials/new">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Add material · ${klass.title}` };
}

export default async function NewMaterialPage({ params, searchParams }: PageProps<"/admin/classes/[classId]/materials/new">) {
  const [{ classId }, query] = await Promise.all([params, searchParams]);
  const { viewer, readOnly } = await managedClass(classId);
  const { klass, sessions, library } = await getMaterialForm(viewer, classId);
  const back = `/admin/classes/${klass.id}/materials`;
  return (
    <>
      <Link
        href={back}
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All materials
      </Link>
      <h2 className="mt-3 mb-5 font-display text-xl font-semibold tracking-tight sm:text-2xl">Add material</h2>
      {readOnly ? (
        <ReadOnlyNotice back={back} />
      ) : (
        <NewMaterialForm classId={klass.id} sessions={sessions} sessionId={sessions.find((session) => session.id === query.session)?.id ?? null} library={library} />
      )}
    </>
  );
}
