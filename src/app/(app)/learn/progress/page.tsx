import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, LockKeyhole } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { excerpt, plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ActivityChart } from "@/modules/learn/components/activity-chart";
import { CertificateThumb } from "@/modules/learn/components/certificate-thumb";
import { LearnTabs } from "@/modules/learn/components/learn-tabs";
import { ProgressBar } from "@/modules/learn/components/progress-bar";
import { getLearningProgress } from "@/modules/learn/queries";
import type { LessonNote } from "@/modules/learn/types";

export const metadata: Metadata = { title: "My learning" };

const MORE_LINK = "-mr-2 text-muted-foreground max-sm:-ml-2.5";

function RecentNotes({ notes }: { notes: LessonNote[] }) {
  return (
    <Section id="recent-notes" title="Recent notes"
      actions={notes.length > 0 && <Button asChild variant="ghost" size="sm" className={MORE_LINK}><Link href="/learn/notes">All notes<ArrowRight aria-hidden data-icon="inline-end" /></Link></Button>}>
      {notes.length ? (
        <DataList>
          {notes.map((note) => (
            <DataListItem key={note.lessonId} href={note.lesson?.href ?? "/learn/notes"} title={note.lesson?.title ?? "A lesson that isn't available right now"}
              description={excerpt(note.body, 110)} meta={<RelativeTime date={note.updatedAt} />} />
          ))}
        </DataList>
      ) : (
        <EmptyState emoji="spiral-notepad" tone="coral" size="sm" level={3} title="No notes yet" description="Write in “My notes” next to any lesson. It saves by itself." />
      )}
    </Section>
  );
}

const learningTime = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;

export default async function LearningProgressPage() {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { totals, courses, coursesLeft, weeks, certificates, recentNotes } = await getLearningProgress(viewer.id);
  const inProgress = courses.filter((course) => course.next).length;
  const certificateHint = totals.certificates ? "Ready to print" : totals.courses ? "On hold while the course is updated" : "Finish a course to earn one";

  return (
    <>
      <PageHeader title="My learning" emoji="chart-increasing" tone="teal" rule={false} className="mb-4 sm:mb-5"
        description="Your lessons, certificates, and notes in one place.">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole aria-hidden className="size-4" />Only you can see this page</p>
      </PageHeader>
      <LearnTabs />

      {totals.lessons === 0 ? (
        <div className="space-y-10">
          <EmptyState emoji="graduation-cap" size="lg" title="Your progress starts with one lesson"
            description="Pick a course and read the first lesson. It takes about ten minutes, and everything you finish shows up here."
            action={<Button asChild><Link href="/learn">Find a course<ArrowRight aria-hidden /></Link></Button>} />
          {recentNotes.length > 0 && <RecentNotes notes={recentNotes} />}
        </div>
      ) : (
        <div className="space-y-10">
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Lessons" value={totals.lessons} tone="teal" hint="Completed" />
            <StatCard label="Time" value={learningTime(totals.minutes)} tone="sky" hint="Based on lesson length" />
            <StatCard label="Courses" value={totals.courses} tone="grape" hint={inProgress ? `Completed, ${inProgress} in progress` : "Completed"} />
            <StatCard label="Certificates" value={totals.certificates} tone="sun" hint={certificateHint} />
          </section>

          <Section id="activity" title="Last 8 weeks"><ActivityChart weeks={weeks} /></Section>

          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <Section id="courses" title="Your courses" className="min-w-0"
              actions={coursesLeft > 0 && <Button asChild variant="ghost" size="sm" className={MORE_LINK}><Link href="/learn">{plural(coursesLeft, "more course")} to explore<ArrowRight aria-hidden data-icon="inline-end" /></Link></Button>}>
              {courses.length ? (
                <ul className="space-y-3">
                  {courses.map((course) => (
                    <li key={course.id} className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5">
                      <div className="flex items-start gap-4">
                        <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tone(course.tone).softBg)}><Emoji name={course.emoji} size={30} decorative /></span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-lg leading-snug font-semibold">
                            <Link href={`/learn/${course.slug}`} className="underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50">{course.title}</Link>
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {course.completedLessons} of {plural(course.totalLessons, "lesson")} · last one <RelativeTime date={course.lastActivityAt} />
                          </p>
                          <ProgressBar value={course.completedLessons} max={course.totalLessons} tone={course.tone} label={`${course.title}: lessons completed`} className="mt-3" />
                          <p className="mt-3 text-sm">
                            {course.next ? (
                              <Link href={course.next.href} className="inline-flex items-start gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
                                Continue with “{course.next.title}”<ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0" />
                              </Link>
                            ) : (
                              <Link href={`/learn/${course.slug}/certificate`} className="inline-flex items-center gap-1.5 font-medium text-leaf-ink underline-offset-4 hover:underline">
                                <Award aria-hidden className="size-4 shrink-0" />Complete: view your certificate
                              </Link>
                            )}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState emoji="books" size="sm" level={3} title="Nothing in progress" description="The courses you finished lessons in aren't available right now. Your totals are safe."
                  action={<Button asChild variant="outline" size="sm"><Link href="/learn">Find a course</Link></Button>} />
              )}
            </Section>

            <div className="min-w-0 space-y-10">
              <Section id="certificates" title="Certificates">
                {certificates.length ? (
                  <ul className="space-y-3">
                    {certificates.map((certificate) => (
                      <li key={certificate.courseId}>
                        <Link href={certificate.href} className="group flex items-center gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none">
                          <CertificateThumb className="w-20" />
                          <span className="min-w-0">
                            <span className="block font-display text-base leading-snug font-semibold group-hover:text-primary">{certificate.title}</span>
                            <span className="mt-1 block text-xs text-muted-foreground">{formatClub(certificate.completedAt, "MMMM d, yyyy")}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState emoji="scroll" tone="sun" size="sm" level={3} title="Your first one is waiting" description="Finish every lesson of a course to earn a certificate you can print." />
                )}
              </Section>

              <RecentNotes notes={recentNotes} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
