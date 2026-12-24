import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditMaterialForm } from "@/modules/classes/staff/components/material-forms";
import { ReadOnlyNotice } from "@/modules/classes/staff/components/read-only";
import { isId, managedClass } from "@/modules/classes/staff/page-data";
import { getMaterial } from "@/modules/classes/staff/queries";

type Props = PageProps<"/admin/classes/[classId]/materials/[materialId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Edit material · ${klass.title}` };
}

export default async function EditMaterialPage({ params }: Props) {
  const { classId, materialId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const detail = isId(materialId) ? await getMaterial(viewer, classId, materialId) : null;
  if (!detail) notFound();
  const { klass, material, sessions } = detail;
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
      <h2 className="mt-3 mb-5 font-display text-xl font-semibold tracking-tight sm:text-2xl">Edit material</h2>
      {readOnly ? (
        <ReadOnlyNotice back={back} />
      ) : (
        <EditMaterialForm
          classId={klass.id}
          sessions={sessions}
          material={{
            id: material.id,
            kind: material.kind,
            title: material.title,
            description: material.description,
            url: material.url,
            body: material.body,
            sessionId: material.sessionId,
          }}
        />
      )}
    </>
  );
}
