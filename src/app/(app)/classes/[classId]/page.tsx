import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CalendarDays, CircleAlert, Eye, GraduationCap, MapPin, Users, Video } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { AboutClass } from "@/modules/classes/student/components/about-class";
import { Fact, Notice, PANEL } from "@/modules/classes/student/components/bits";
import { ClassUpdates } from "@/modules/classes/student/components/class-updates";
import { ClassesFlash } from "@/modules/classes/student/components/classes-flash";
import { LeaveClassButton } from "@/modules/classes/student/components/membership";
import { SessionHero } from "@/modules/classes/student/components/session-hero";
import { ReturnedList, TodoList } from "@/modules/classes/student/components/todo-list";
import { classPageTitle } from "@/modules/classes/student/page-context";
import { getClassAbout, getClassOverview, getClassView } from "@/modules/classes/student/queries";
import { classHref, manageHref, sessionHref } from "@/modules/classes/student/service";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]">): Promise<Metadata> {
  return { title: await classPageTitle(params) };
}

const COME_BACK = {
  open: "You can join again while there is room.",
  code: "To come back, you'll need the class code.",
  closed: "To come back, a teacher has to add you.",
} as const;

export default async function ClassPage({ params, searchParams }: PageProps<"/classes/[classId]">) {
  const [user, { classId }, query] = await Promise.all([requireUser(), params, searchParams]);
  const view = await getClassView(user, classId);
  if (!view) notFound();

  if (view.kind === "about") {
    const preview = await getClassAbout(user, classId);
    if (!preview) notFound();
    const cantJoin = can(user, "rewards.earn") ? null : "Guests are welcome to look around, but classes are for club members.";
    return <AboutClass preview={preview} cantJoin={cantJoin} />;
  }

  const now = new Date();
  const overview = await getClassOverview(user, classId, now, { allUpdates: query.updates === "all" });
  if (!overview) notFound();
  const { klass, notice } = view;
  const { next, todos, returned, updates, updatesTotal, teachers, students, place, roomHost, course, progress } = overview;
  const student = view.kind === "student";
  const active = klass.status === "active";
  const home = classHref(classId);

  return (
    <>
      <ClassesFlash />
      <div className="space-y-10">
        {!student && (
          <Notice
            icon={Eye}
            title="You run this class"
            action={
              <Button asChild size="sm" variant="outline">
                <Link href={manageHref(classId)}>Open the teacher console</Link>
              </Button>
            }
          >
            These pages show what students see. Their to-do list and grades only appear for them.
          </Notice>
        )}

        {next ? (
          <SessionHero session={next} now={now} tone={klass.tone} eyebrow={next.phase === "upcoming" ? "Next session" : undefined} href={sessionHref(classId, next.id)} />
        ) : (
          active && (
            <p className={`${PANEL} flex items-center gap-3 text-sm text-muted-foreground`}>
              <CalendarDays aria-hidden className="size-5 shrink-0" />
              No session is planned right now. New ones show up here and on your calendar.
            </p>
          )
        )}

        <div className="grid grid-cols-1 items-start gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-10">
            {student && active && (
              <Section
                id="to-do"
                title="To do"
                className="max-sm:[&>div:first-child]:flex-row max-sm:[&>div:first-child]:items-end max-sm:[&>div:first-child]:justify-between"
                actions={
                  <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                    <Link href={`${home}/assignments`}>
                      All assignments
                      <ArrowRight aria-hidden data-icon="inline-end" />
                    </Link>
                  </Button>
                }
              >
                <div className="grid gap-4">
                  {notice && (
                    <Notice icon={CircleAlert} kind="warning" title={notice.title}>
                      {notice.body}
                    </Notice>
                  )}
                  {todos.length > 0 ? (
                    <TodoList todos={todos} now={now} />
                  ) : (
                    <p className={`${PANEL} text-sm text-muted-foreground`}>You&apos;re all caught up. New assignments show up here.</p>
                  )}
                </div>
              </Section>
            )}

            {returned.length > 0 && (
              <Section id="returned" title="Returned to you">
                <ReturnedList items={returned} />
              </Section>
            )}

            <Section id="updates" title="Class updates">
              {updates.length > 0 ? (
                <ClassUpdates updates={updates} total={updatesTotal} allHref={`${home}?updates=all#updates`} />
              ) : (
                <EmptyState
                  size="sm"
                  level={3}
                  emoji="megaphone"
                  tone={klass.tone}
                  title={active ? "No updates yet" : "No updates were posted"}
                  description={active ? "Your teachers post news and reminders for this class here." : undefined}
                />
              )}
            </Section>
          </div>

          <div className="min-w-0 space-y-6">
            {progress && (progress.average !== null || progress.attendance.expected > 0) && (
              <section aria-labelledby="progress-title" className={PANEL}>
                <h2 id="progress-title" className="font-display text-lg font-semibold">
                  Your progress
                </h2>
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">Average</dt>
                    <dd className="font-display text-2xl font-semibold tabular-nums">{progress.average === null ? "–" : `${progress.average}%`}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Attended</dt>
                    <dd className="font-display text-2xl font-semibold tabular-nums">
                      {progress.attendance.expected === 0 ? "–" : `${progress.attendance.attended} of ${progress.attendance.expected}`}
                    </dd>
                  </div>
                </dl>
                <Link
                  href={`${home}/grades`}
                  className="mt-3 inline-block rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  See your grades
                </Link>
              </section>
            )}

            <section aria-labelledby="about-title" className={PANEL}>
              <h2 id="about-title" className="font-display text-lg font-semibold">
                About this class
              </h2>
              <div className="mt-3 text-sm">{klass.description.trim() ? <Markdown source={klass.description} size="sm" /> : <p>{klass.summary}</p>}</div>
              <dl className="mt-4 grid gap-3.5 border-t border-border/70 pt-4 text-sm">
                <Fact icon={GraduationCap} label="Teachers" chips>
                  {teachers.length > 0 ? (
                    <span className="grid gap-2">
                      {teachers.map((teacher) => (
                        <UserChip key={teacher.id} user={teacher} showUsername={false} showRole />
                      ))}
                    </span>
                  ) : (
                    "The club advisor looks after this class"
                  )}
                </Fact>
                {klass.scheduleNote && (
                  <Fact icon={CalendarDays} label="Schedule">
                    {klass.scheduleNote}
                  </Fact>
                )}
                {place && (
                  <Fact icon={MapPin} label="Place">
                    {place}
                  </Fact>
                )}
                {roomHost && (
                  <Fact icon={Video} label="Online room">
                    Online ({roomHost})
                  </Fact>
                )}
                <Fact icon={Users} label="Class size">
                  <Link href={`${home}/people`} className="underline-offset-4 hover:underline">
                    {plural(students, "student")}
                  </Link>
                </Fact>
                {course && (
                  <Fact icon={BookOpen} label="Course">
                    Follows{" "}
                    <Link href={course.href} className="font-medium text-primary underline underline-offset-4">
                      {course.title}
                    </Link>
                  </Fact>
                )}
              </dl>
              {student && active && (
                <div className="mt-4 -mb-2 border-t border-border/70 pt-2">
                  <LeaveClassButton classId={classId} title={klass.title} comeBack={COME_BACK[klass.enrollment]} />
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
