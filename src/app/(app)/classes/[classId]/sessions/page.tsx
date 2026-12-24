import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { SessionList } from "@/modules/classes/student/components/lists";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { listClassSessions } from "@/modules/classes/student/queries";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]/sessions">): Promise<Metadata> {
  return { title: await classPageTitle(params, async () => "Sessions") };
}

export default async function ClassSessionsPage({ params }: PageProps<"/classes/[classId]/sessions">) {
  const { user, classId, view, now } = await openClassPage(params);
  const sessions = await listClassSessions(user, classId, now);
  if (!sessions) notFound();
  const { tone } = view.klass;
  const ahead = sessions.filter((session) => session.endsAt > now);
  const past = sessions.filter((session) => session.endsAt <= now).reverse();

  if (sessions.length === 0) {
    return (
      <EmptyState
        emoji="calendar"
        tone={tone}
        title="No sessions yet"
        description="When your teacher plans one, its time, place, and plan show up here and on your calendar."
      />
    );
  }
  return (
    <div className="space-y-10">
      <Section id="coming-up" title="Coming up">
        {ahead.length > 0 ? (
          <SessionList sessions={ahead} tone={tone} label="Upcoming sessions" />
        ) : (
          <EmptyState
            size="sm"
            level={3}
            emoji="calendar"
            tone={tone}
            title="Nothing else is planned"
            description={view.klass.status === "active" ? "New sessions show up here and on your calendar." : "This class has finished."}
          />
        )}
      </Section>
      {past.length > 0 && (
        <Section id="past" title="Past sessions" description="Missed one? Its recap and materials are still here.">
          <SessionList sessions={past} tone={tone} label="Past sessions" />
        </Section>
      )}
    </div>
  );
}
