import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { plural } from "@/lib/text";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { getClassPeople, type ClassPerson } from "@/modules/classes/student/queries";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]/people">): Promise<Metadata> {
  return { title: await classPageTitle(params, async () => "People") };
}

function PeopleGrid({ people, me, showRole = false }: { people: ClassPerson[]; me: string; showRole?: boolean }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((person) => (
        <li key={person.id} className="flex min-w-0 items-center rounded-xl bg-card px-4 py-3 shadow-xs ring-1 ring-foreground/8">
          <UserChip user={person} size="md" showRole={showRole}>
            {person.id === me && <span className="text-sm">(you)</span>}
          </UserChip>
        </li>
      ))}
    </ul>
  );
}

export default async function ClassPeoplePage({ params }: PageProps<"/classes/[classId]/people">) {
  const { user, classId, view } = await openClassPage(params);
  const people = await getClassPeople(user, classId);
  if (!people) notFound();
  const { teachers, students } = people;

  return (
    <div className="space-y-10">
      <Section id="teachers" title={teachers.length === 1 ? "Teacher" : "Teachers"}>
        {teachers.length > 0 ? (
          <PeopleGrid people={teachers} me={user.id} showRole />
        ) : (
          <p className="text-sm text-muted-foreground">The club advisor looks after this class right now.</p>
        )}
      </Section>
      <Section id="students" title={students.length > 0 ? plural(students.length, "student") : "Students"}>
        {students.length > 0 ? (
          <PeopleGrid people={students} me={user.id} />
        ) : (
          <EmptyState
            size="sm"
            level={3}
            emoji="busts"
            tone={view.klass.tone}
            title="Nobody has joined yet"
            description="Students show up here once they join with the class code or are added by a teacher."
          />
        )}
      </Section>
    </div>
  );
}
