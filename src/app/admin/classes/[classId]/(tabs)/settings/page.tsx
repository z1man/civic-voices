import type { Metadata } from "next";
import { ClassSettingsForm } from "@/modules/classes/staff/components/class-form";
import { DeleteClassDialog } from "@/modules/classes/staff/components/delete-class";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getSettingsPage } from "@/modules/classes/staff/queries";
import type { ClassDetails } from "@/modules/classes/staff/validation";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/settings">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Settings · ${klass.title}` };
}

export default async function ClassSettingsPage({ params }: PageProps<"/admin/classes/[classId]/settings">) {
  const { classId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const { klass, students, hasTurnedInWork } = await getSettingsPage(viewer, classId);
  const { title, summary, description, emoji, tone, enrollment, capacity, scheduleNote, location, onlineUrl } = klass;
  return (
    <div className="max-w-4xl space-y-8">
      <ClassSettingsForm
        classId={klass.id}
        readOnly={readOnly}
        klass={{ title, summary, description, emoji, tone, enrollment, capacity, scheduleNote, location, onlineUrl } as ClassDetails}
      />
      {!readOnly && (
        <section aria-labelledby="delete-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-destructive/25 sm:p-6">
          <h2 id="delete-title" className="font-display text-lg font-semibold">
            Delete this class
          </h2>
          {hasTurnedInWork ? (
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Students have turned in work, so the class can&apos;t be deleted. When it&apos;s over, archive it on the Overview tab: everyone keeps their work, and nothing new can be turned in.
            </p>
          ) : (
            <>
              <p className="mt-1.5 mb-4 max-w-2xl text-sm text-muted-foreground">
                For a class that was set up by mistake. This is only possible while nobody has turned in any work, and it can&apos;t be undone.
              </p>
              <DeleteClassDialog classId={klass.id} title={klass.title} students={students} />
            </>
          )}
        </section>
      )}
    </div>
  );
}
