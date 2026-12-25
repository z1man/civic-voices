import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CircleHelp, ClipboardCheck, Clock3, Lock, RotateCcw, Star } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/text";
import { clubDayKey, formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { ASSIGNMENT_KIND_META } from "@/modules/classes/constants";
import { dueText, isPastDue } from "@/modules/classes/service";
import { Fact, Notice, PANEL } from "@/modules/classes/student/components/bits";
import { MaterialList, SessionTag } from "@/modules/classes/student/components/lists";
import { Pill, WorkStatePill } from "@/modules/classes/student/components/pills";
import { ReturnedWorkCard } from "@/modules/classes/student/components/returned-work";
import { WorkPanel } from "@/modules/classes/student/components/work-panel";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { getClassAssignment, listClassAssignments } from "@/modules/classes/student/queries";
import { manageHref } from "@/modules/classes/student/service";

type Props = PageProps<"/classes/[classId]/assignments/[assignmentId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { assignmentId } = await params;
  const title = await classPageTitle(
    params,
    async (user, classId) => (await listClassAssignments(user, classId))?.find((assignment) => assignment.id === assignmentId)?.title,
  );
  return { title };
}

export default async function ClassAssignmentPage({ params }: Props) {
  const { user, classId, view, now } = await openClassPage(params);
  const { assignmentId } = await params;
  const assignment = await getClassAssignment(user, classId, assignmentId, now);
  if (!assignment) notFound();
  const { title, instructions, kind, points, dueAt, allowLate, allowResubmit, state, status, session, materials, work } = assignment;
  const meta = ASSIGNMENT_KIND_META[kind];
  const missing = state === "missing";

  return (
    <>
      <PageHeader
        size="compact"
        rule={false}
        className="mb-6 sm:mb-8"
        eyebrow={`${meta.label} assignment`}
        title={title}
        emoji={meta.emoji}
        tone={meta.tone}
      >
        <div className="flex flex-wrap items-center gap-2">
          {state && <WorkStatePill state={state} />}
          <Pill tone={missing ? "coral" : undefined} icon={CalendarClock}>
            {dueAt ? dueText(dueAt, now) : "No due date"}
          </Pill>
          <Pill icon={Star}>{points === null ? "Feedback only" : plural(points, "point")}</Pill>
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-8">
          {work?.returned && <ReturnedWorkCard returned={work.returned} points={points} />}

          <Section id="instructions" title="Instructions">
            <article className={`${PANEL} sm:p-6`}>
              {instructions.trim() ? (
                <Markdown source={instructions} />
              ) : (
                <p className="text-sm text-muted-foreground">Your teacher didn&apos;t add written instructions. Ask them if you&apos;re not sure what to do.</p>
              )}
            </article>
          </Section>

          {work ? (
            <WorkPanel
              // A tab that is refreshed after someone else signed in starts over with their work.
              key={user.id}
              classId={classId}
              assignmentId={assignmentId}
              userId={user.id}
              kind={kind}
              dueAt={dueAt}
              work={work}
              blocked={view.notice}
              today={clubDayKey(now)}
              pastDue={isPastDue(assignment, now)}
              allowLate={allowLate}
            >
              <Markdown source={work.body} />
            </WorkPanel>
          ) : (
            <Notice
              icon={ClipboardCheck}
              title="Students turn in their work here"
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href={`${manageHref(classId)}/assignments/${assignmentId}`}>See their work</Link>
                </Button>
              }
            >
              You see the instructions the way they do. Their text and scores are in the teacher console.
            </Notice>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <section aria-labelledby="details-title" className={PANEL}>
            <h2 id="details-title" className="font-display text-lg font-semibold">
              Details
            </h2>
            <dl className="mt-3 grid gap-3.5 text-sm">
              <Fact icon={CalendarClock} label="Due">
                {dueAt ? (
                  <span className={cn(missing && "font-medium text-coral-ink")}>
                    {formatDay(dueAt, "long")} at {formatClub(dueAt, "h:mm a")}
                  </span>
                ) : (
                  "No due date"
                )}
              </Fact>
              {dueAt && (
                <Fact icon={Clock3} label="Late work">
                  {allowLate ? "Late work is accepted and marked late" : "Late work isn't accepted"}
                </Fact>
              )}
              <Fact icon={RotateCcw} label="Revisions">
                {!allowResubmit ? "One version only" : "You can revise it after it's returned"}
              </Fact>
              {status === "closed" && (
                <Fact icon={Lock} label="Status">
                  Closed: nothing new can be turned in
                </Fact>
              )}
            </dl>
            {session && (
              <p className="mt-4 border-t border-border/70 pt-4">
                <SessionTag classId={classId} session={session} />
              </p>
            )}
          </section>

          {materials.length > 0 && (
            <Section id="materials" title="Materials">
              <MaterialList materials={materials} label="Materials for this assignment" />
            </Section>
          )}

          {work && can(user, "content.post") && view.klass.status === "active" && (
            <section aria-labelledby="help-title" className={PANEL}>
              <h2 id="help-title" className="flex items-center gap-2 font-display text-lg font-semibold">
                <CircleHelp aria-hidden className="size-4.5 text-muted-foreground" />
                Stuck?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">Ask your teacher in class, or ask the club. Other members can see questions, so don&apos;t paste your work.</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href="/qa/ask">Ask in Q&amp;A</Link>
              </Button>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
