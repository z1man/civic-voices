import type { Metadata } from "next";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { formatClub } from "@/lib/time";
import { AddPersonDialog, RemoveStudentButton, RemoveTeacherButton } from "@/modules/classes/staff/components/people-actions";
import { Pill } from "@/modules/classes/staff/components/pills";
import { attendedOf } from "@/modules/classes/staff/logic";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getPeople, type RosterStudent } from "@/modules/classes/staff/queries";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/people">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `People · ${klass.title}` };
}

function Identity({ student }: { student: RosterStudent }) {
  return (
    <div className="grid min-w-0 gap-1">
      <UserChip user={student} />
      {(!student.active || student.consentPending) && (
        <div className="flex flex-wrap gap-1.5 pl-10">
          {!student.active && <Pill tone="coral">Account paused</Pill>}
          {student.consentPending && <Pill tone="sun">Waiting for parent consent</Pill>}
        </div>
      )}
    </div>
  );
}

function Attendance({ student }: { student: RosterStudent }) {
  const { attended, of, percent } = attendedOf(student.attendance);
  const { excused } = student.attendance;
  if (of === 0 && excused === 0) return <span className="text-muted-foreground">Not marked yet</span>;
  return (
    <span className="tabular-nums">
      {of > 0 && (
        <>
          {attended} of {of} <span className="text-muted-foreground">({percent}%)</span>
        </>
      )}
      {excused > 0 && (
        <span className="text-muted-foreground">
          {of > 0 ? " · " : ""}
          {excused} excused
        </span>
      )}
    </span>
  );
}

const Average = ({ value }: { value: number | null }) =>
  value === null ? <span className="text-muted-foreground">No scores yet</span> : <span className="font-medium tabular-nums">{value}%</span>;

function Work({ student }: { student: RosterStudent }) {
  if (student.waiting === 0 && student.missing === 0) return <span className="text-muted-foreground">Up to date</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {student.waiting > 0 && <Pill tone="sun">{student.waiting} to grade</Pill>}
      {student.missing > 0 && <Pill tone="coral">{student.missing} missing</Pill>}
    </span>
  );
}

const HEAD = "text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase";

export default async function PeoplePage({ params }: PageProps<"/admin/classes/[classId]/people">) {
  const { classId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const { klass, students, teachers } = await getPeople(viewer, classId);
  const full = klass.capacity !== null && students.length >= klass.capacity;
  const working = teachers.filter((teacher) => teacher.canTeach).length;
  const note = full
    ? `The class is full (${students.length} of ${klass.capacity}). Raise the size limit in Settings to add more students.`
    : klass.status === "draft"
      ? "The class is still a draft, so students hear about it when you publish it."
      : undefined;

  return (
    <div className="space-y-10">
      <Section
        id="students"
        title="Students"
        description={
          students.length > 0
            ? "Attendance counts sessions that weren't cancelled or excused. Averages count returned scores. Students only see their own."
            : undefined
        }
        actions={!readOnly && <AddPersonDialog classId={klass.id} role="student" full={full} note={note} />}
      >
        {students.length === 0 ? (
          <EmptyState
            emoji="raising-hands"
            tone="grape"
            level={3}
            title="No students yet"
            description={
              klass.enrollment === "closed"
                ? "Search for members by name and add them here."
                : klass.status === "draft"
                  ? "Add them now by name, or publish the class and share its code."
                  : "Share the class code from the Overview tab, or search for members and add them here."
            }
          />
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8 @2xl:block">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className={`${HEAD} pl-5`}>Student</TableHead>
                    <TableHead className={HEAD}>Attendance</TableHead>
                    <TableHead className={HEAD}>Average</TableHead>
                    <TableHead className={HEAD}>Work</TableHead>
                    <TableHead className="w-12 pr-4">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.userId}>
                      <TableCell className="max-w-80 py-3 pl-5">
                        <Identity student={student} />
                      </TableCell>
                      <TableCell>
                        <Attendance student={student} />
                      </TableCell>
                      <TableCell>
                        <Average value={student.average} />
                      </TableCell>
                      <TableCell>
                        <Work student={student} />
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        {!readOnly && <RemoveStudentButton classId={klass.id} userId={student.userId} name={student.displayName} enrollment={klass.enrollment} />}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="grid gap-3 @2xl:hidden">
              {students.map((student) => (
                <li key={student.userId} className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8">
                  <div className="flex items-start justify-between gap-2">
                    <Identity student={student} />
                    {!readOnly && <RemoveStudentButton classId={klass.id} userId={student.userId} name={student.displayName} enrollment={klass.enrollment} />}
                  </div>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
                    <dt className="text-muted-foreground">Attendance</dt>
                    <dd>
                      <Attendance student={student} />
                    </dd>
                    <dt className="text-muted-foreground">Average</dt>
                    <dd>
                      <Average value={student.average} />
                    </dd>
                    <dt className="text-muted-foreground">Work</dt>
                    <dd>
                      <Work student={student} />
                    </dd>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section
        id="teachers"
        title="Teachers"
        description="Teachers see everyone's work, grades, and attendance in this class, and hear when something is turned in."
        actions={!readOnly && <AddPersonDialog classId={klass.id} role="teacher" />}
      >
        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {teachers.map((teacher) => {
            const last = teacher.canTeach ? working <= 1 : working === 0;
            return (
              <li key={teacher.userId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                  <UserChip user={teacher} showRole />
                  {teacher.isViewer && <Pill>You</Pill>}
                  {!teacher.canTeach && <Pill tone="coral">Can&apos;t teach anymore</Pill>}
                  <span className="text-xs text-muted-foreground">Since {formatClub(teacher.joinedAt, "MMM d, yyyy")}</span>
                </div>
                {!readOnly &&
                  (last ? (
                    <span className="text-xs text-muted-foreground">A class always needs a teacher</span>
                  ) : (
                    <RemoveTeacherButton
                      classId={klass.id}
                      userId={teacher.userId}
                      name={teacher.displayName}
                      self={teacher.isViewer}
                      advisor={can(viewer, "classes.manage_all")}
                    />
                  ))}
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
