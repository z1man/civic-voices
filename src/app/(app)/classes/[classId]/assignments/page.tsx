import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { Notice } from "@/modules/classes/student/components/bits";
import { AssignmentList } from "@/modules/classes/student/components/lists";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { listClassAssignments, type AssignmentSummary } from "@/modules/classes/student/queries";
import { compareTodos } from "@/modules/classes/student/service";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]/assignments">): Promise<Metadata> {
  return { title: await classPageTitle(params, async () => "Assignments") };
}

const newest = (date: (item: AssignmentSummary) => Date | null) => (a: AssignmentSummary, b: AssignmentSummary) =>
  (date(b)?.getTime() ?? 0) - (date(a)?.getTime() ?? 0);

export default async function ClassAssignmentsPage({ params }: PageProps<"/classes/[classId]/assignments">) {
  const { user, classId, view, student, now } = await openClassPage(params);
  const assignments = await listClassAssignments(user, classId, now);
  if (!assignments) notFound();
  const { klass, notice } = view;

  if (assignments.length === 0) {
    return (
      <EmptyState
        emoji="clipboard"
        tone={klass.tone}
        title="No assignments yet"
        description={student ? "When your teacher posts one, you'll get a notification and find it here." : "Published assignments show up here for your students."}
      />
    );
  }

  const active = klass.status === "active";
  const inState = (...states: AssignmentSummary["state"][]) => assignments.filter((assignment) => states.includes(assignment.state));
  const todo = assignments
    .filter((assignment) => active && assignment.todo)
    .sort((a, b) => compareTodos({ ...a, state: a.state ?? "todo" }, { ...b, state: b.state ?? "todo" }));
  const waiting = inState("turned_in", "late").sort(newest((item) => item.submittedAt));
  const returned = inState("returned").sort(newest((item) => item.returnedAt));
  const over = inState("todo", "draft", "missing", "closed").filter((assignment) => !todo.includes(assignment));

  return (
    <div className="space-y-10">
      {notice && active && (
        <Notice icon={CircleAlert} kind="warning" title={notice.title}>
          {notice.body}
        </Notice>
      )}
      {!student ? (
        <Section id="all" title="Published assignments">
          <AssignmentList assignments={assignments} now={now} label="Published assignments" />
        </Section>
      ) : (
        <>
          {active && (
            <Section id="to-do" title="To do">
              {todo.length > 0 ? (
                <AssignmentList grouped assignments={todo} now={now} label="To do" />
              ) : (
                <EmptyState
                  size="sm"
                  level={3}
                  emoji="check-mark"
                  tone="leaf"
                  title="You're all caught up"
                  description="Nothing to turn in right now. New assignments show up here."
                />
              )}
            </Section>
          )}
          {waiting.length > 0 && (
            <Section id="turned-in" title="Turned in" description="Your teacher has these. You'll get a notification when one comes back.">
              <AssignmentList grouped assignments={waiting} now={now} label="Turned in" />
            </Section>
          )}
          {returned.length > 0 && (
            <Section id="returned" title="Returned">
              <AssignmentList grouped assignments={returned} now={now} label="Returned" />
            </Section>
          )}
          {over.length > 0 && (
            <Section id="closed" title="Not turned in" description="These can't be turned in anymore.">
              <AssignmentList assignments={over} now={now} label="Not turned in" />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
