import "server-only";
import { and, asc, count, desc, eq, gt, gte, ilike, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import { escapeLike, normalizeSearch } from "@/lib/text";
import { clubDayStart } from "@/lib/time";
import { learnCourses } from "../../learn/schema";
import { loadActor, requireClassManager, type ClassRow } from "../access";
import { openLibraryHrefs } from "../availability";
import {
  isLibraryKind,
  type AssignmentStatus,
  type AttendanceStatus,
  type ClassMemberRole,
  type LibraryKind,
  type MaterialKind,
  type SessionStatus,
  type SubmissionStatus,
} from "../constants";
import {
  classesAssignments,
  classesAttendance,
  classesClasses,
  classesMaterials,
  classesMembers,
  classesSessions,
  classesSubmissions,
  classesUpdates,
} from "../schema";
import { averagePercent, onlineRoom, sessionPlace } from "../service";
import { listLibrary, type LibraryItem } from "./library";
import {
  attendedOf,
  countWork,
  isGradeCurrent,
  isMissing,
  isRevising,
  isWaiting,
  neighbours,
  nextWaiting,
  NO_ATTENDANCE,
  staffWorkState,
  type AttendanceCounts,
  type StaffWorkState,
  type WorkCounts,
} from "./logic";
import { searchPeopleSchema } from "./validation";

/**
 * Teacher console reads. Every function re-checks that the viewer runs the class (`requireClassManager`), and
 * only returns rows of that class. A student's draft is theirs alone: its text, link and flags are never
 * selected here. Emails are never selected.
 */

type Viewer = Pick<SessionUser, "id">;
type Opts = { now?: Date };

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

export type Person = {
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  role: Role;
  /** The account can still take part (not paused, not a guest). */
  active: boolean;
};

const personColumns = {
  id: user.id,
  name: user.name,
  username: user.username,
  role: user.role,
  avatar: user.avatar,
  banned: user.banned,
  banExpires: user.banExpires,
};
type PersonRow = Pick<typeof user.$inferSelect, keyof typeof personColumns>;

function toPerson(row: PersonRow): Person {
  const account = toSessionUser(row);
  return {
    userId: account.id,
    username: account.username,
    displayName: account.displayName,
    avatar: account.avatar,
    role: account.role,
    active: can(account, "rewards.earn"),
  };
}

const byName = [asc(sql`lower(${user.name})`), asc(user.username)];

type Member = Person & { joinedAt: Date; consentPending: boolean; canTeach: boolean };

/** Just the public part of a member. */
const personOf = ({ userId, username, displayName, avatar, role, active }: Person): Person => ({ userId, username, displayName, avatar, role, active });

async function loadMembers(classId: string, role: ClassMemberRole): Promise<Member[]> {
  const rows = await db
    .select({ ...personColumns, consentStatus: user.consentStatus, joinedAt: classesMembers.joinedAt })
    .from(classesMembers)
    .innerJoin(user, eq(user.id, classesMembers.userId))
    .where(and(eq(classesMembers.classId, classId), eq(classesMembers.role, role)))
    .orderBy(...byName);
  return rows.map((row) => ({
    ...toPerson(row),
    joinedAt: row.joinedAt,
    consentPending: row.consentStatus === "pending",
    canTeach: can(toSessionUser(row), "classes.manage"),
  }));
}

// ---------------------------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------------------------

export type AssignmentRow = typeof classesAssignments.$inferSelect;
export type SessionRow = typeof classesSessions.$inferSelect;

/** What the lists need to know about turned-in work. Never the text of the work. */
export type SubmissionSummary = {
  assignmentId: string;
  userId: string;
  status: SubmissionStatus;
  attempt: number;
  submittedAt: Date | null;
  late: boolean;
  score: number | null;
  gradedAt: Date | null;
  returnedAt: Date | null;
  updatedAt: Date;
};

const submissionSummaryColumns = {
  assignmentId: classesSubmissions.assignmentId,
  userId: classesSubmissions.userId,
  status: classesSubmissions.status,
  attempt: classesSubmissions.attempt,
  submittedAt: classesSubmissions.submittedAt,
  late: classesSubmissions.late,
  score: classesSubmissions.score,
  gradedAt: classesSubmissions.gradedAt,
  returnedAt: classesSubmissions.returnedAt,
  updatedAt: classesSubmissions.updatedAt,
};

/** Submissions of the students enrolled right now. */
async function loadSubmissions(classId: string, assignmentId?: string): Promise<SubmissionSummary[]> {
  return db
    .select(submissionSummaryColumns)
    .from(classesSubmissions)
    .innerJoin(classesAssignments, eq(classesAssignments.id, classesSubmissions.assignmentId))
    .innerJoin(
      classesMembers,
      and(
        eq(classesMembers.classId, classesAssignments.classId),
        eq(classesMembers.userId, classesSubmissions.userId),
        eq(classesMembers.role, "student"),
      ),
    )
    .where(and(eq(classesAssignments.classId, classId), assignmentId ? eq(classesAssignments.id, assignmentId) : undefined));
}

async function loadAssignments(classId: string): Promise<AssignmentRow[]> {
  return db
    .select()
    .from(classesAssignments)
    .where(eq(classesAssignments.classId, classId))
    .orderBy(sql`${classesAssignments.dueAt} asc nulls last`, asc(classesAssignments.createdAt), asc(classesAssignments.id));
}

const submissionKey = (row: { assignmentId: string; userId: string }) => `${row.assignmentId}:${row.userId}`;

/** Turned-in work waiting for a teacher, per class. */
async function waitingByClass(classIds: readonly string[]): Promise<Map<string, number>> {
  if (classIds.length === 0) return new Map();
  const rows = await db
    .select({ classId: classesAssignments.classId, n: count() })
    .from(classesSubmissions)
    .innerJoin(classesAssignments, eq(classesAssignments.id, classesSubmissions.assignmentId))
    .innerJoin(
      classesMembers,
      and(
        eq(classesMembers.classId, classesAssignments.classId),
        eq(classesMembers.userId, classesSubmissions.userId),
        eq(classesMembers.role, "student"),
      ),
    )
    .where(and(inArray(classesAssignments.classId, [...classIds]), eq(classesSubmissions.status, "submitted")))
    .groupBy(classesAssignments.classId);
  return new Map(rows.map((row) => [row.classId, Number(row.n)]));
}

const statusCount = (status: AttendanceStatus) =>
  sql<number>`(count(*) filter (where ${classesAttendance.status} = ${status}))::int`.mapWith(Number);
const attendanceColumns = {
  present: statusCount("present"),
  late: statusCount("late"),
  excused: statusCount("excused"),
  absent: statusCount("absent"),
};

/** Attendance per student over the class's sessions that weren't cancelled. */
async function attendanceByStudent(classId: string): Promise<Map<string, AttendanceCounts>> {
  const rows = await db
    .select({ userId: classesAttendance.userId, ...attendanceColumns })
    .from(classesAttendance)
    .innerJoin(classesSessions, eq(classesSessions.id, classesAttendance.sessionId))
    .where(and(eq(classesSessions.classId, classId), eq(classesSessions.status, "scheduled")))
    .groupBy(classesAttendance.userId);
  return new Map(rows.map(({ userId, ...counts }) => [userId, counts]));
}

function addUp(all: Iterable<AttendanceCounts>): AttendanceCounts {
  const total = { ...NO_ATTENDANCE };
  for (const counts of all) for (const key of Object.keys(total) as AttendanceStatus[]) total[key] += counts[key];
  return total;
}

export type SessionSummary = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  cancelReason: string | null;
  /** The session's own place, else the class's usual one ("" when neither is set). */
  place: string;
  /** The online room students join, if any. */
  room: string | null;
  hasPlan: boolean;
  hasRecap: boolean;
  marks: AttendanceCounts;
  materials: number;
  assignments: number;
};

async function loadSessions(klass: ClassRow): Promise<SessionSummary[]> {
  const [rows, marks, materials, assignments] = await Promise.all([
    db
      .select({
        id: classesSessions.id,
        title: classesSessions.title,
        startsAt: classesSessions.startsAt,
        endsAt: classesSessions.endsAt,
        status: classesSessions.status,
        cancelReason: classesSessions.cancelReason,
        location: classesSessions.location,
        onlineUrl: classesSessions.onlineUrl,
        hasPlan: sql<boolean>`${classesSessions.plan} <> ''`.mapWith(Boolean),
        hasRecap: sql<boolean>`${classesSessions.recap} <> ''`.mapWith(Boolean),
      })
      .from(classesSessions)
      .where(eq(classesSessions.classId, klass.id))
      .orderBy(asc(classesSessions.startsAt), asc(classesSessions.id)),
    db
      .select({ sessionId: classesAttendance.sessionId, ...attendanceColumns })
      .from(classesAttendance)
      .innerJoin(classesSessions, eq(classesSessions.id, classesAttendance.sessionId))
      .where(eq(classesSessions.classId, klass.id))
      .groupBy(classesAttendance.sessionId),
    db
      .select({ sessionId: classesMaterials.sessionId, n: count() })
      .from(classesMaterials)
      .where(and(eq(classesMaterials.classId, klass.id), isNotNull(classesMaterials.sessionId)))
      .groupBy(classesMaterials.sessionId),
    db
      .select({ sessionId: classesAssignments.sessionId, n: count() })
      .from(classesAssignments)
      .where(and(eq(classesAssignments.classId, klass.id), isNotNull(classesAssignments.sessionId)))
      .groupBy(classesAssignments.sessionId),
  ]);
  const marksOf = new Map(marks.map(({ sessionId, ...counts }) => [sessionId, counts]));
  const materialsOf = new Map(materials.map((row) => [row.sessionId, Number(row.n)]));
  const assignmentsOf = new Map(assignments.map((row) => [row.sessionId, Number(row.n)]));
  return rows.map(({ location, onlineUrl, ...row }) => ({
    ...row,
    place: sessionPlace({ location }, klass),
    room: onlineRoom({ onlineUrl }, klass),
    marks: marksOf.get(row.id) ?? NO_ATTENDANCE,
    materials: materialsOf.get(row.id) ?? 0,
    assignments: assignmentsOf.get(row.id) ?? 0,
  }));
}

const markedCount = (counts: AttendanceCounts) => counts.present + counts.late + counts.excused + counts.absent;

/** Sessions that ended in the last two weeks with nobody marked yet. */
function withoutAttendance(sessions: readonly SessionSummary[], now: Date): SessionSummary[] {
  const since = now.getTime() - 14 * 86_400_000;
  return sessions.filter(
    (session) =>
      session.status === "scheduled" && session.endsAt.getTime() <= now.getTime() && session.endsAt.getTime() > since && markedCount(session.marks) === 0,
  );
}

const nextOf = (sessions: readonly SessionSummary[], now: Date) =>
  sessions.find((session) => session.status === "scheduled" && session.endsAt.getTime() > now.getTime()) ?? null;

export type SessionOption = { id: string; title: string; startsAt: Date; cancelled: boolean };

async function sessionOptions(classId: string): Promise<SessionOption[]> {
  const rows = await db
    .select({ id: classesSessions.id, title: classesSessions.title, startsAt: classesSessions.startsAt, status: classesSessions.status })
    .from(classesSessions)
    .where(eq(classesSessions.classId, classId))
    .orderBy(asc(classesSessions.startsAt), asc(classesSessions.id));
  return rows.map(({ status, ...row }) => ({ ...row, cancelled: status === "cancelled" }));
}

// ---------------------------------------------------------------------------------------------
// The list of classes
// ---------------------------------------------------------------------------------------------

export type StaffClassCard = Pick<ClassRow, "id" | "title" | "summary" | "emoji" | "tone" | "status" | "scheduleNote" | "capacity" | "updatedAt"> & {
  teachers: string[];
  /** The viewer teaches it (the advisor also sees classes they don't teach). */
  teaching: boolean;
  students: number;
  waiting: number;
  nextSession: { id: string; title: string; startsAt: Date; endsAt: Date } | null;
};

export type TodaySession = {
  id: string;
  classId: string;
  classTitle: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  place: string;
  room: string | null;
  students: number;
  marked: number;
};

export type StaffClassList = { classes: StaffClassCard[]; today: TodaySession[] };

/** The classes the viewer runs (the advisor: every class) and today's sessions in the active ones. */
export async function listStaffClasses(viewer: Viewer, opts: Opts = {}): Promise<StaffClassList> {
  const actor = await loadActor(viewer);
  if (!can(actor, "classes.manage")) throw new UserFacingError("Only club leaders and the advisor can manage classes.");
  const now = opts.now ?? new Date();
  const taught = db
    .select({ id: classesMembers.classId })
    .from(classesMembers)
    .where(and(eq(classesMembers.userId, actor.id), eq(classesMembers.role, "teacher")));
  const rows = await db
    .select()
    .from(classesClasses)
    .where(can(actor, "classes.manage_all") ? undefined : inArray(classesClasses.id, taught))
    .orderBy(asc(sql`lower(${classesClasses.title})`), asc(classesClasses.id));
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return { classes: [], today: [] };

  const dayStart = clubDayStart(now);
  const dayEnd = clubDayStart(new Date(dayStart.getTime() + 36 * 3_600_000));
  const [members, waiting, next, today] = await Promise.all([
    db
      .select({ classId: classesMembers.classId, userId: classesMembers.userId, memberRole: classesMembers.role, name: user.name })
      .from(classesMembers)
      .innerJoin(user, eq(user.id, classesMembers.userId))
      .where(inArray(classesMembers.classId, ids))
      .orderBy(...byName),
    waitingByClass(ids),
    db
      .selectDistinctOn([classesSessions.classId], {
        classId: classesSessions.classId,
        id: classesSessions.id,
        title: classesSessions.title,
        startsAt: classesSessions.startsAt,
        endsAt: classesSessions.endsAt,
      })
      .from(classesSessions)
      .where(and(inArray(classesSessions.classId, ids), eq(classesSessions.status, "scheduled"), gt(classesSessions.endsAt, now)))
      .orderBy(classesSessions.classId, asc(classesSessions.startsAt)),
    db
      .select({ session: classesSessions, marked: count(classesAttendance.id) })
      .from(classesSessions)
      .innerJoin(classesClasses, and(eq(classesClasses.id, classesSessions.classId), eq(classesClasses.status, "active")))
      .leftJoin(classesAttendance, eq(classesAttendance.sessionId, classesSessions.id))
      .where(
        and(
          inArray(classesSessions.classId, ids),
          eq(classesSessions.status, "scheduled"),
          gte(classesSessions.startsAt, dayStart),
          lt(classesSessions.startsAt, dayEnd),
        ),
      )
      .groupBy(classesSessions.id)
      .orderBy(asc(classesSessions.startsAt)),
  ]);

  const nextOfClass = new Map(next.map(({ classId, ...session }) => [classId, session]));
  const classes = rows.map((row) => {
    const people = members.filter((member) => member.classId === row.id);
    const teachers = people.filter((member) => member.memberRole === "teacher");
    return {
      id: row.id,
      title: row.title,
      summary: row.summary,
      emoji: row.emoji,
      tone: row.tone,
      status: row.status,
      scheduleNote: row.scheduleNote,
      capacity: row.capacity,
      updatedAt: row.updatedAt,
      teachers: teachers.map((teacher) => teacher.name),
      teaching: teachers.some((teacher) => teacher.userId === actor.id),
      students: people.length - teachers.length,
      waiting: waiting.get(row.id) ?? 0,
      nextSession: nextOfClass.get(row.id) ?? null,
    };
  });
  const soonest = (card: StaffClassCard) => card.nextSession?.startsAt.getTime() ?? Number.POSITIVE_INFINITY;
  classes.sort((a, b) => (soonest(a) === soonest(b) ? 0 : soonest(a) - soonest(b)));

  const byId = new Map(rows.map((row) => [row.id, row]));
  const studentsOf = new Map(classes.map((card) => [card.id, card.students]));
  return {
    classes,
    today: today.map(({ session, marked }) => {
      const klass = byId.get(session.classId)!;
      return {
        id: session.id,
        classId: klass.id,
        classTitle: klass.title,
        title: session.title,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        status: session.status,
        place: sessionPlace(session, klass),
        room: onlineRoom(session, klass),
        students: studentsOf.get(klass.id) ?? 0,
        marked: Number(marked),
      };
    }),
  };
}


// ---------------------------------------------------------------------------------------------
// One class: header and overview
// ---------------------------------------------------------------------------------------------

export type ClassHeader = { klass: ClassRow; students: number; waiting: number; teachers: string[]; teaching: boolean };

export async function getClassHeader(viewer: Viewer, classId: string): Promise<ClassHeader> {
  const { klass, actor } = await requireClassManager(viewer, classId);
  const [[students], waiting, teachers] = await Promise.all([
    db
      .select({ n: count() })
      .from(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.role, "student"))),
    waitingByClass([klass.id]),
    loadMembers(klass.id, "teacher"),
  ]);
  return {
    klass,
    students: Number(students?.n ?? 0),
    waiting: waiting.get(klass.id) ?? 0,
    teachers: teachers.map((teacher) => teacher.displayName),
    teaching: teachers.some((teacher) => teacher.userId === actor.id),
  };
}

export type WaitingWork = Person & {
  assignmentId: string;
  assignmentTitle: string;
  submittedAt: Date | null;
  late: boolean;
  attempt: number;
  /** A teacher saved a grade but hasn't returned it. */
  graded: boolean;
};

function waitingQueue(assignments: readonly AssignmentRow[], students: readonly Person[], submissions: readonly SubmissionSummary[]): WaitingWork[] {
  const assignmentOf = new Map(assignments.map((assignment) => [assignment.id, assignment]));
  const studentOf = new Map(students.map((student) => [student.userId, student]));
  return submissions
    .filter(isWaiting)
    .flatMap((submission) => {
      const assignment = assignmentOf.get(submission.assignmentId);
      const student = studentOf.get(submission.userId);
      if (!assignment || !student) return [];
      return [
        {
          ...personOf(student),
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          submittedAt: submission.submittedAt,
          late: submission.late,
          attempt: submission.attempt,
          graded: isGradeCurrent(submission),
        },
      ];
    })
    .sort((a, b) => Number(a.graded) - Number(b.graded) || (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0));
}

export type ClassUpdate = {
  id: string;
  body: string;
  pinned: boolean;
  createdAt: Date;
  editedAt: Date | null;
  author: Pick<Person, "username" | "displayName" | "avatar" | "role"> | null;
  /** The author and the advisor can change the words; every teacher can pin or delete. */
  canEdit: boolean;
};

export type ClassOverview = {
  klass: ClassRow;
  course: { title: string; slug: string } | null;
  stats: { students: number; waiting: number; attendance: number | null; average: number | null };
  setup: { sessions: number; materials: number; assignments: number };
  nextSession: SessionSummary | null;
  /** Recent sessions with no attendance yet. */
  unmarked: SessionSummary[];
  /** Turned-in work, longest wait first; graded but unreturned work last. */
  waiting: WaitingWork[];
  updates: ClassUpdate[];
};

const UPDATES_SHOWN = 60;

export async function getOverview(viewer: Viewer, classId: string, opts: Opts = {}): Promise<ClassOverview> {
  const { klass, actor, role } = await requireClassManager(viewer, classId);
  const now = opts.now ?? new Date();
  const [students, sessions, assignments, submissions, attendance, [materials], updates, [course]] = await Promise.all([
    loadMembers(klass.id, "student"),
    loadSessions(klass),
    loadAssignments(klass.id),
    loadSubmissions(klass.id),
    attendanceByStudent(klass.id),
    db.select({ n: count() }).from(classesMaterials).where(eq(classesMaterials.classId, klass.id)),
    db
      .select({ update: classesUpdates, author: personColumns })
      .from(classesUpdates)
      .leftJoin(user, eq(user.id, classesUpdates.authorId))
      .where(eq(classesUpdates.classId, klass.id))
      .orderBy(desc(classesUpdates.pinned), desc(classesUpdates.createdAt), desc(classesUpdates.id))
      .limit(UPDATES_SHOWN),
    klass.courseId
      ? db.select({ title: learnCourses.title, slug: learnCourses.slug }).from(learnCourses).where(eq(learnCourses.id, klass.courseId)).limit(1)
      : Promise.resolve([]),
  ]);
  const enrolled = new Set(students.map((student) => student.userId));
  const pointsOf = new Map(assignments.map((assignment) => [assignment.id, assignment.points]));
  const waiting = waitingQueue(assignments, students, submissions);
  return {
    klass,
    course: course ?? null,
    stats: {
      students: students.length,
      waiting: waiting.length,
      attendance: attendedOf(addUp([...attendance].filter(([userId]) => enrolled.has(userId)).map(([, counts]) => counts))).percent,
      average: averagePercent(
        submissions.filter((row) => row.status === "returned").map((row) => ({ score: row.score, points: pointsOf.get(row.assignmentId) ?? null })),
      ),
    },
    setup: { sessions: sessions.length, materials: Number(materials?.n ?? 0), assignments: assignments.length },
    nextSession: nextOf(sessions, now),
    unmarked: klass.status === "active" && students.length > 0 ? withoutAttendance(sessions, now) : [],
    waiting,
    updates: updates.map(({ update, author }) => ({
      id: update.id,
      body: update.body,
      pinned: update.pinned,
      createdAt: update.createdAt,
      editedAt: update.editedAt,
      author: author ? toPerson(author) : null,
      canEdit: role === "admin" || update.authorId === actor.id,
    })),
  };
}

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

export type RosterStudent = Person & {
  joinedAt: Date;
  /** Waiting for parent consent, so they can't turn in work yet. Only the advisor sees this. */
  consentPending: boolean;
  attendance: AttendanceCounts;
  average: number | null;
  waiting: number;
  missing: number;
};

export type RosterTeacher = Person & {
  joinedAt: Date;
  isViewer: boolean;
  /** False once the account can't run classes anymore (role change, paused). */
  canTeach: boolean;
};

export type ClassPeople = { klass: ClassRow; students: RosterStudent[]; teachers: RosterTeacher[] };

export async function getPeople(viewer: Viewer, classId: string, opts: Opts = {}): Promise<ClassPeople> {
  const { klass, actor } = await requireClassManager(viewer, classId);
  const now = opts.now ?? new Date();
  const [students, teachers, assignments, submissions, attendance] = await Promise.all([
    loadMembers(klass.id, "student"),
    loadMembers(klass.id, "teacher"),
    loadAssignments(klass.id),
    loadSubmissions(klass.id),
    attendanceByStudent(klass.id),
  ]);
  const seesConsent = can(actor, "users.manage");
  const visible = assignments.filter((assignment) => assignment.status !== "draft");
  const work = new Map(submissions.map((row) => [submissionKey(row), row]));
  return {
    klass,
    students: students.map((student) => {
      const own = visible.map((assignment) => ({ assignment, submission: work.get(submissionKey({ assignmentId: assignment.id, userId: student.userId })) }));
      return {
        ...personOf(student),
        joinedAt: student.joinedAt,
        consentPending: seesConsent && student.consentPending,
        attendance: attendance.get(student.userId) ?? NO_ATTENDANCE,
        average: averagePercent(
          own.filter((row) => row.submission?.status === "returned").map((row) => ({ score: row.submission!.score, points: row.assignment.points })),
        ),
        waiting: own.filter((row) => isWaiting(row.submission)).length,
        missing: own.filter((row) => isMissing(row.assignment, row.submission, now)).length,
      };
    }),
    teachers: teachers.map((teacher) => ({
      ...personOf(teacher),
      joinedAt: teacher.joinedAt,
      canTeach: teacher.canTeach,
      isViewer: teacher.userId === actor.id,
    })),
  };
}

/** The advisor runs every class, so they can't also be a student in one. */
const STUDENT_ROLES = rolesWith("rewards.earn").filter((role) => !rolesWith("classes.manage_all").includes(role));

export type PersonMatch = Person & { membership: ClassMemberRole | null };

/** Accounts a teacher can add, by name or username. Paused accounts and people without the right role are left out. */
export async function searchPeople(viewer: Viewer, input: unknown): Promise<PersonMatch[]> {
  const parsed = searchPeopleSchema.safeParse(input);
  if (!parsed.success) throw new UserFacingError("Type a name or username to search.");
  const { classId, role, query } = parsed.data;
  const { klass } = await requireClassManager(viewer, classId);
  const needle = normalizeSearch(query, 40).replace(/^@/, "");
  if (needle.length < 2) return [];
  const contains = `%${escapeLike(needle)}%`;
  const startsWith = `${escapeLike(needle)}%`;
  const rows = await db
    .select({ ...personColumns, membership: classesMembers.role })
    .from(user)
    .leftJoin(classesMembers, and(eq(classesMembers.userId, user.id), eq(classesMembers.classId, klass.id)))
    .where(
      and(
        eq(user.banned, false),
        inArray(user.role, role === "teacher" ? [...rolesWith("classes.manage")] : [...STUDENT_ROLES]),
        or(ilike(user.name, contains), ilike(user.username, contains)),
      ),
    )
    .orderBy(sql`case when ${ilike(user.name, startsWith)} or ${ilike(user.username, startsWith)} then 0 else 1 end`, ...byName)
    .limit(8);
  return rows.map(({ membership, ...row }) => ({ ...toPerson(row), membership }));
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

export async function getSessions(viewer: Viewer, classId: string): Promise<{ klass: ClassRow; sessions: SessionSummary[]; students: number }> {
  const { klass } = await requireClassManager(viewer, classId);
  const [sessions, [students]] = await Promise.all([
    loadSessions(klass),
    db
      .select({ n: count() })
      .from(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.role, "student"))),
  ]);
  return { klass, sessions, students: Number(students?.n ?? 0) };
}

export type AttendanceEntry = Person & {
  status: AttendanceStatus | null;
  markedAt: Date | null;
  markedBy: string | null;
  /** False for someone who left the class but has a record for this session. */
  enrolled: boolean;
};

export type SessionDetail = {
  klass: ClassRow;
  session: SessionRow;
  place: string;
  room: string | null;
  roster: AttendanceEntry[];
  materials: { id: string; title: string; kind: MaterialKind }[];
  assignments: { id: string; title: string; status: AssignmentStatus; dueAt: Date | null }[];
};

export async function getSession(viewer: Viewer, classId: string, sessionId: string): Promise<SessionDetail | null> {
  const { klass } = await requireClassManager(viewer, classId);
  const [session] = await db
    .select()
    .from(classesSessions)
    .where(and(eq(classesSessions.id, sessionId), eq(classesSessions.classId, klass.id)))
    .limit(1);
  if (!session) return null;
  const marker = alias(user, "marker");
  const [roster, materials, assignments] = await Promise.all([
    db
      .select({
        ...personColumns,
        status: classesAttendance.status,
        markedAt: classesAttendance.markedAt,
        markedBy: marker.name,
        memberId: classesMembers.id,
      })
      .from(user)
      .leftJoin(classesMembers, and(eq(classesMembers.userId, user.id), eq(classesMembers.classId, klass.id), eq(classesMembers.role, "student")))
      .leftJoin(classesAttendance, and(eq(classesAttendance.userId, user.id), eq(classesAttendance.sessionId, session.id)))
      .leftJoin(marker, eq(marker.id, classesAttendance.markedBy))
      .where(or(isNotNull(classesMembers.id), isNotNull(classesAttendance.id)))
      .orderBy(...byName),
    db
      .select({ id: classesMaterials.id, title: classesMaterials.title, kind: classesMaterials.kind })
      .from(classesMaterials)
      .where(and(eq(classesMaterials.classId, klass.id), eq(classesMaterials.sessionId, session.id)))
      .orderBy(asc(classesMaterials.position), asc(classesMaterials.createdAt)),
    db
      .select({ id: classesAssignments.id, title: classesAssignments.title, status: classesAssignments.status, dueAt: classesAssignments.dueAt })
      .from(classesAssignments)
      .where(and(eq(classesAssignments.classId, klass.id), eq(classesAssignments.sessionId, session.id)))
      .orderBy(sql`${classesAssignments.dueAt} asc nulls last`, asc(classesAssignments.createdAt)),
  ]);
  return {
    klass,
    session,
    place: sessionPlace(session, klass),
    room: onlineRoom(session, klass),
    roster: roster.map(({ status, markedAt, markedBy, memberId, ...row }) => ({ ...toPerson(row), status, markedAt, markedBy, enrolled: memberId !== null })),
    materials,
    assignments,
  };
}

// ---------------------------------------------------------------------------------------------
// Assignments & grading
// ---------------------------------------------------------------------------------------------

export type AssignmentSummary = AssignmentRow & { counts: WorkCounts };

export async function getAssignments(viewer: Viewer, classId: string, opts: Opts = {}): Promise<{ klass: ClassRow; students: number; assignments: AssignmentSummary[] }> {
  const { klass } = await requireClassManager(viewer, classId);
  const now = opts.now ?? new Date();
  const [students, assignments, submissions] = await Promise.all([loadMembers(klass.id, "student"), loadAssignments(klass.id), loadSubmissions(klass.id)]);
  const work = new Map(submissions.map((row) => [submissionKey(row), row]));
  return {
    klass,
    students: students.length,
    assignments: assignments.map((assignment) => ({
      ...assignment,
      counts:
        assignment.status === "draft"
          ? countWork(assignment, [])
          : countWork(assignment, students.map((student) => work.get(submissionKey({ assignmentId: assignment.id, userId: student.userId }))), now),
    })),
  };
}

export type StudentWork = Person & {
  state: StaffWorkState;
  /** Past due and not in, also when it was taken back. */
  missing: boolean;
  submission: SubmissionSummary | null;
  /** The work was returned and the student is changing it. */
  revising: boolean;
};

export type AssignmentDetail = {
  klass: ClassRow;
  assignment: AssignmentRow;
  session: { id: string; title: string; startsAt: Date } | null;
  counts: WorkCounts;
  students: StudentWork[];
  /** Work that students have only started counts too: deleting the assignment deletes it. */
  started: number;
  /** Anyone turned something in at some point (students who left included), so it can't be deleted. */
  hasTurnedInWork: boolean;
};

async function findAssignment(classId: string, assignmentId: string): Promise<AssignmentRow | null> {
  const [assignment] = await db
    .select()
    .from(classesAssignments)
    .where(and(eq(classesAssignments.id, assignmentId), eq(classesAssignments.classId, classId)))
    .limit(1);
  return assignment ?? null;
}

async function studentWork(assignment: AssignmentRow, now: Date): Promise<StudentWork[]> {
  const [students, submissions] = await Promise.all([loadMembers(assignment.classId, "student"), loadSubmissions(assignment.classId, assignment.id)]);
  const work = new Map(submissions.map((row) => [row.userId, row]));
  return students.map((student) => {
    const submission = work.get(student.userId) ?? null;
    return {
      ...personOf(student),
      submission,
      state: staffWorkState(assignment, submission, now),
      missing: isMissing(assignment, submission, now),
      revising: !!submission && isRevising(submission),
    };
  });
}

export async function getAssignment(viewer: Viewer, classId: string, assignmentId: string, opts: Opts = {}): Promise<AssignmentDetail | null> {
  const { klass } = await requireClassManager(viewer, classId);
  const now = opts.now ?? new Date();
  const assignment = await findAssignment(klass.id, assignmentId);
  if (!assignment) return null;
  const [students, [totals], [session]] = await Promise.all([
    studentWork(assignment, now),
    db
      .select({
        all: count(),
        turnedIn: sql<number>`(count(*) filter (where ${classesSubmissions.attempt} > 0 or ${classesSubmissions.status} <> 'draft'))::int`.mapWith(Number),
      })
      .from(classesSubmissions)
      .where(eq(classesSubmissions.assignmentId, assignment.id)),
    assignment.sessionId
      ? db
          .select({ id: classesSessions.id, title: classesSessions.title, startsAt: classesSessions.startsAt })
          .from(classesSessions)
          .where(eq(classesSessions.id, assignment.sessionId))
          .limit(1)
      : Promise.resolve([]),
  ]);
  return {
    klass,
    assignment,
    session: session ?? null,
    counts: countWork(assignment, students.map((student) => student.submission), now),
    students,
    started: Number(totals?.all ?? 0) - Number(totals?.turnedIn ?? 0),
    hasTurnedInWork: Number(totals?.turnedIn ?? 0) > 0,
  };
}

/** What the assignment form needs: the sessions it can belong to, and the assignment when editing. */
export async function getAssignmentForm(
  viewer: Viewer,
  classId: string,
  assignmentId?: string,
): Promise<{ klass: ClassRow; sessions: SessionOption[]; assignment: AssignmentRow | null }> {
  const { klass } = await requireClassManager(viewer, classId);
  const [sessions, assignment] = await Promise.all([sessionOptions(klass.id), assignmentId ? findAssignment(klass.id, assignmentId) : null]);
  return { klass, sessions, assignment };
}

export type QueueEntry = { userId: string; displayName: string; username: string; state: StaffWorkState; hasWork: boolean; waiting: boolean };

export type GradingView = {
  klass: ClassRow;
  assignment: AssignmentRow;
  student: Person;
  state: StaffWorkState;
  /** Past due and not in, also when it was taken back. */
  missing: boolean;
  /** The turned-in work. Null until something is turned in, and while the student has it back to change it. */
  work: {
    attempt: number;
    status: Exclude<SubmissionStatus, "draft">;
    submittedAt: Date;
    late: boolean;
    /** Null while the student revises returned work: the stored text is their unfinished revision. */
    content: { body: string; linkUrl: string | null; flags: string[] } | null;
    score: number | null;
    feedback: string;
    gradedAt: Date | null;
    gradedBy: string | null;
    returnedAt: Date | null;
  } | null;
  queue: QueueEntry[];
  previous: QueueEntry | null;
  next: QueueEntry | null;
  nextWaiting: QueueEntry | null;
  waitingLeft: number;
};

export async function getGrading(viewer: Viewer, classId: string, assignmentId: string, userId: string, opts: Opts = {}): Promise<GradingView | null> {
  const { klass } = await requireClassManager(viewer, classId);
  const assignment = await findAssignment(klass.id, assignmentId);
  if (!assignment) return null;
  const students = await studentWork(assignment, opts.now ?? new Date());
  const current = students.find((student) => student.userId === userId);
  if (!current) return null;

  const [row] = await db
    .select({ submission: classesSubmissions, gradedBy: user.name })
    .from(classesSubmissions)
    .leftJoin(user, eq(user.id, classesSubmissions.gradedBy))
    .where(
      and(
        eq(classesSubmissions.assignmentId, assignment.id),
        eq(classesSubmissions.userId, userId),
        // A draft belongs to the student alone, so its row is never read.
        inArray(classesSubmissions.status, ["submitted", "returned"]),
      ),
    )
    .limit(1);
  const submission = row?.submission;
  const queue = students.map((student) => ({
    userId: student.userId,
    displayName: student.displayName,
    username: student.username,
    state: student.state,
    hasWork: student.submission !== null && student.submission.status !== "draft",
    waiting: isWaiting(student.submission),
  }));
  return {
    klass,
    assignment,
    student: personOf(current),
    state: current.state,
    missing: current.missing,
    work:
      submission && submission.status !== "draft" && submission.submittedAt
        ? {
            attempt: submission.attempt,
            status: submission.status,
            submittedAt: submission.submittedAt,
            late: submission.late,
            content: current.revising ? null : { body: submission.body, linkUrl: submission.linkUrl, flags: submission.flags },
            score: submission.score,
            feedback: submission.feedback,
            gradedAt: submission.gradedAt,
            gradedBy: row.gradedBy,
            returnedAt: submission.returnedAt,
          }
        : null,
    queue,
    ...neighbours(queue, userId),
    nextWaiting: nextWaiting(queue, userId),
    waitingLeft: queue.filter((entry) => entry.waiting).length,
  };
}

// ---------------------------------------------------------------------------------------------
// Gradebook
// ---------------------------------------------------------------------------------------------

export type GradebookCell = { state: StaffWorkState; score: number | null; missing: boolean };

export type Gradebook = {
  klass: ClassRow;
  /** Published and closed assignments, by due date. */
  assignments: (AssignmentRow & { average: number | null })[];
  rows: (Person & {
    /** One per assignment, same order. */
    cells: GradebookCell[];
    average: number | null;
    missing: number;
    attendance: AttendanceCounts;
  })[];
  average: number | null;
};

/** Students × assignments. Only returned scores count toward an average, as on the student's own page. */
export async function getGradebook(viewer: Viewer, classId: string, opts: Opts = {}): Promise<Gradebook> {
  const { klass } = await requireClassManager(viewer, classId);
  const now = opts.now ?? new Date();
  const [students, all, submissions, attendance] = await Promise.all([
    loadMembers(klass.id, "student"),
    loadAssignments(klass.id),
    loadSubmissions(klass.id),
    attendanceByStudent(klass.id),
  ]);
  const assignments = all.filter((assignment) => assignment.status !== "draft");
  const work = new Map(submissions.map((row) => [submissionKey(row), row]));
  const returned = (assignment: AssignmentRow, submission: SubmissionSummary | undefined) =>
    submission?.status === "returned" ? [{ score: submission.score, points: assignment.points }] : [];

  const rows = students.map((student) => {
    const own = assignments.map((assignment) => ({ assignment, submission: work.get(submissionKey({ assignmentId: assignment.id, userId: student.userId })) }));
    const cells = own.map(({ assignment, submission }) => {
      const state = staffWorkState(assignment, submission, now);
      return {
        state,
        score: state === "returned" || state === "graded" ? (submission?.score ?? null) : null,
        missing: isMissing(assignment, submission, now),
      };
    });
    return {
      ...personOf(student),
      cells,
      average: averagePercent(own.flatMap(({ assignment, submission }) => returned(assignment, submission))),
      missing: cells.filter((cell) => cell.missing).length,
      attendance: attendance.get(student.userId) ?? NO_ATTENDANCE,
    };
  });
  const everyone = (assignment: AssignmentRow) =>
    students.flatMap((student) => returned(assignment, work.get(submissionKey({ assignmentId: assignment.id, userId: student.userId }))));
  return {
    klass,
    assignments: assignments.map((assignment) => ({ ...assignment, average: averagePercent(everyone(assignment)) })),
    rows,
    average: averagePercent(assignments.flatMap(everyone)),
  };
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

export type MaterialRow = typeof classesMaterials.$inferSelect;
export type MaterialItem = Omit<MaterialRow, "body" | "createdBy" | "createdAt" | "updatedAt"> & {
  /** False when it points to something in the app that is no longer published, so students can't open it. */
  available: boolean;
};
export type MaterialGroup = { session: SessionOption | null; items: MaterialItem[] };

/** Whole-class materials first, then each session that has some, in date order. */
export async function getMaterials(viewer: Viewer, classId: string): Promise<{ klass: ClassRow; groups: MaterialGroup[]; total: number }> {
  const { klass } = await requireClassManager(viewer, classId);
  const [rows, sessions] = await Promise.all([
    db
      .select({
        id: classesMaterials.id,
        classId: classesMaterials.classId,
        sessionId: classesMaterials.sessionId,
        kind: classesMaterials.kind,
        title: classesMaterials.title,
        description: classesMaterials.description,
        url: classesMaterials.url,
        href: classesMaterials.href,
        position: classesMaterials.position,
      })
      .from(classesMaterials)
      .where(eq(classesMaterials.classId, klass.id))
      .orderBy(asc(classesMaterials.position), asc(classesMaterials.createdAt), asc(classesMaterials.id)),
    sessionOptions(klass.id),
  ]);
  const open = await openLibraryHrefs(rows);
  const items = rows.map((row): MaterialItem => ({ ...row, available: !isLibraryKind(row.kind) || open.has(row.href ?? "") }));
  const groups: MaterialGroup[] = [null, ...sessions].map((session) => ({ session, items: items.filter((item) => item.sessionId === (session?.id ?? null)) }));
  return { klass, groups: groups.filter((group) => group.items.length > 0), total: items.length };
}

export async function getMaterial(
  viewer: Viewer,
  classId: string,
  materialId: string,
): Promise<{ klass: ClassRow; material: MaterialRow; sessions: SessionOption[] } | null> {
  const { klass } = await requireClassManager(viewer, classId);
  const [[material], sessions] = await Promise.all([
    db
      .select()
      .from(classesMaterials)
      .where(and(eq(classesMaterials.id, materialId), eq(classesMaterials.classId, klass.id)))
      .limit(1),
    sessionOptions(klass.id),
  ]);
  return material ? { klass, material, sessions } : null;
}

export type LibraryOption = Omit<LibraryItem, "href"> & { added: boolean };

/** What the "Add material" form needs: published items by kind (marked when the class has them) and the sessions. */
export async function getMaterialForm(
  viewer: Viewer,
  classId: string,
): Promise<{ klass: ClassRow; sessions: SessionOption[]; library: Record<LibraryKind, LibraryOption[]> }> {
  const { klass } = await requireClassManager(viewer, classId);
  const [sessions, library, existing] = await Promise.all([
    sessionOptions(klass.id),
    listLibrary(),
    db
      .select({ href: classesMaterials.href })
      .from(classesMaterials)
      .where(and(eq(classesMaterials.classId, klass.id), isNotNull(classesMaterials.href))),
  ]);
  const added = new Set(existing.map((row) => row.href));
  const mark = (items: LibraryItem[]) => items.map(({ href, ...item }) => ({ ...item, added: added.has(href) }));
  return {
    klass,
    sessions,
    library: { course: mark(library.course), lesson: mark(library.lesson), quiz: mark(library.quiz), resource: mark(library.resource) },
  };
}

// ---------------------------------------------------------------------------------------------
// New class & settings
// ---------------------------------------------------------------------------------------------

export type CourseOption = { id: string; title: string; summary: string; lessons: number };

/** Published courses a new class can follow. */
export async function listCourseOptions(viewer: Viewer): Promise<CourseOption[]> {
  const actor = await loadActor(viewer);
  if (!can(actor, "classes.manage")) throw new UserFacingError("Only club leaders and the advisor can create classes.");
  const { course, lesson } = await listLibrary();
  return course.map((item) => ({
    id: item.id,
    title: item.title,
    summary: item.description,
    lessons: lesson.filter((entry) => entry.href.startsWith(`${item.href}/`)).length,
  }));
}

export type ClassSettings = { klass: ClassRow; students: number; hasTurnedInWork: boolean };

export async function getSettingsPage(viewer: Viewer, classId: string): Promise<ClassSettings> {
  const { klass } = await requireClassManager(viewer, classId);
  const [[students], turnedIn] = await Promise.all([
    db
      .select({ n: count() })
      .from(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.role, "student"))),
    db
      .select({ id: classesSubmissions.id })
      .from(classesSubmissions)
      .innerJoin(classesAssignments, eq(classesAssignments.id, classesSubmissions.assignmentId))
      .where(and(eq(classesAssignments.classId, klass.id), or(gt(classesSubmissions.attempt, 0), sql`${classesSubmissions.status} <> 'draft'`)))
      .limit(1),
  ]);
  return { klass, students: Number(students?.n ?? 0), hasTurnedInWork: turnedIn.length > 0 };
}

