import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { formatDay } from "@/lib/dates";
import { MaterialList } from "@/modules/classes/student/components/lists";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { listClassMaterials, listClassSessions } from "@/modules/classes/student/queries";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]/materials">): Promise<Metadata> {
  return { title: await classPageTitle(params, async () => "Materials") };
}

export default async function ClassMaterialsPage({ params }: PageProps<"/classes/[classId]/materials">) {
  const { user, classId, view, now } = await openClassPage(params);
  const [materials, sessions] = await Promise.all([listClassMaterials(user, classId), listClassSessions(user, classId, now)]);
  if (!materials || !sessions) notFound();

  if (materials.length === 0) {
    return (
      <EmptyState
        emoji="bookmark-tabs"
        tone={view.klass.tone}
        title="No materials yet"
        description="Handouts, links, and lessons your teacher shares show up here."
      />
    );
  }
  const whole = materials.filter((material) => !material.sessionId);
  const bySession = sessions
    .map((session) => ({ session, items: materials.filter((material) => material.sessionId === session.id) }))
    .filter(({ items }) => items.length > 0);

  return (
    <div className="space-y-10">
      {whole.length > 0 && (
        <Section id="class-materials" title="For the whole class">
          <MaterialList materials={whole} label="For the whole class" />
        </Section>
      )}
      {bySession.map(({ session, items }) => (
        <Section key={session.id} id={`session-${session.id}`} title={session.title} description={formatDay(session.startsAt, "long")}>
          <MaterialList materials={items} label={session.title} />
        </Section>
      ))}
    </div>
  );
}
