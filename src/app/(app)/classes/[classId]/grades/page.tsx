import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Section } from "@/components/shared/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CLUB } from "@/config/club";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/text";
import { scorePercent } from "@/modules/classes/service";
import { PANEL } from "@/modules/classes/student/components/bits";
import { AttendancePill, WorkStatePill } from "@/modules/classes/student/components/pills";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { getMyGrades } from "@/modules/classes/student/queries";
import { assignmentHref, manageHref, resultLabel, sessionHref } from "@/modules/classes/student/service";

export async function generateMetadata({ params }: PageProps<"/classes/[classId]/grades">): Promise<Metadata> {
  return { title: await classPageTitle(params, async () => "Grades") };
}

const ROW_LINK = "rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

export default async function ClassGradesPage({ params }: PageProps<"/classes/[classId]/grades">) {
  const { user, classId, view, student, now } = await openClassPage(params);
  // Grades are personal. Teachers have everyone's in the gradebook.
  if (!student) redirect(`${manageHref(classId)}/gradebook`);
  const grades = await getMyGrades(user, classId, now);
  if (!grades) notFound();
  const { average, scored, assignments, attendance, records } = grades;
  const { tone } = view.klass;

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="average-title" className={`${PANEL} flex items-center gap-5`}>
          <ProgressRing value={average ?? 0} size={76} thickness={7} decorative>
            <span className="text-sm">{average === null ? "–" : `${average}%`}</span>
          </ProgressRing>
          <div className="min-w-0">
            <h2 id="average-title" className="font-display text-lg font-semibold">
              {average === null ? "No average yet" : `Average: ${average}%`}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {average === null
                ? "It appears once your teacher returns scored work."
                : `From ${plural(scored, "scored assignment")}, weighted by points.`}
            </p>
          </div>
        </section>
        <section aria-labelledby="attended-title" className={`${PANEL} flex items-center gap-5`}>
          <ProgressRing value={attendance.attended} max={Math.max(attendance.expected, 1)} size={76} thickness={7} decorative>
            <span className="text-sm">{attendance.expected === 0 ? "–" : `${attendance.attended}/${attendance.expected}`}</span>
          </ProgressRing>
          <div className="min-w-0">
            <h2 id="attended-title" className="font-display text-lg font-semibold">
              {attendance.expected > 0 ? `Attended ${attendance.attended} of ${attendance.expected}` : attendance.excused > 0 ? "Nothing to count yet" : "No attendance yet"}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {attendance.excused > 0
                ? `${plural(attendance.excused, "excused session")} not counted.`
                : attendance.expected === 0
                  ? "Your teacher marks it at each session."
                  : "Sessions your teacher has marked so far."}
            </p>
          </div>
        </section>
      </div>
      <p className="-mt-6 flex items-center gap-2 text-sm text-muted-foreground">
        <LockKeyhole aria-hidden className="size-4 shrink-0" />
        Only you, this class&apos;s teachers, and {CLUB.advisor.name} can see this page.
      </p>

      <Section id="scores" title="Assignments">
        {assignments.length > 0 ? (
          <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">Assignment</TableHead>
                  <TableHead className="max-sm:hidden">Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="px-5 text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assignment) => {
                  const percent = scorePercent(assignment.score, assignment.points);
                  return (
                    <TableRow key={assignment.id}>
                      <TableCell className="max-w-64 px-5 py-3 whitespace-normal">
                        <Link href={assignmentHref(classId, assignment.id)} className={ROW_LINK}>
                          {assignment.title}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground max-sm:hidden">{assignment.dueAt ? formatDay(assignment.dueAt) : "None"}</TableCell>
                      <TableCell>{assignment.state && <WorkStatePill state={assignment.state} />}</TableCell>
                      <TableCell className="px-5 text-right tabular-nums">
                        {assignment.state === "returned" ? (
                          <>
                            <span className="font-semibold">{resultLabel(assignment.score, assignment.points)}</span>
                            {percent !== null && <span className="ml-2 text-muted-foreground max-sm:hidden">{percent}%</span>}
                          </>
                        ) : (
                          <span className="text-muted-foreground">
                            –<span className="sr-only">No score yet</span>
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState size="sm" level={3} emoji="clipboard" tone={tone} title="No assignments yet" description="Scores show up here once your teacher returns your work." />
        )}
      </Section>

      {records.length > 0 && (
        <Section id="attendance" title="Attendance">
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {records.map((record) => (
              <li key={record.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <span className="min-w-0">
                  <Link href={sessionHref(classId, record.id)} className={ROW_LINK}>
                    {record.title}
                  </Link>
                  <span className="block text-muted-foreground">{formatDay(record.startsAt)}</span>
                </span>
                <AttendancePill status={record.attendance} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">Something looks wrong? Talk to your teacher. They can correct it.</p>
        </Section>
      )}
    </div>
  );
}
