import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, gt, inArray, ne, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { learnCourses, user } from "@/db/schema";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import { safeAppPath, safeHttpsUrl, urlHost } from "@/lib/text";
import type { Tone } from "@/lib/tones";
import { getClassAccess, loadActor, type ClassAccess, type ClassRow } from "../access";
import { openLibraryHrefs } from "../availability";
import {
  isLibraryKind,
  type AssignmentKind,
  type AssignmentStatus,
  type AttendanceStatus,
  type ClassStatus,
  type EnrollmentMode,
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
import {
  averagePercent,
  isRoomOpen,
  joinGate,
  onlineRoom,
  sessionPhase,
  sessionPlace,
  submissionGate,
  workState,
  type Gate,
  type SessionPhase,
  type WorkState,
} from "../service";
import {
  assignmentHref,
  attendanceTotals,
  compareTodos,
  isRevising,
  isTodo,
  materialHref,
  phaseLabel,
  takeBackGate,
  workNotice,
  workVersion,
  type AttendanceTotals,
} from "./service";

/**
 * What students see of their classes. Every read starts from `getClassAccess`, and these shapes are the privacy
 * boundary: a student only ever gets their own work, score, feedback and attendance. Scores and feedback leave the
 * database only when the work is returned (masked in SQL), the online room only while it is open, and the join code
 * never. Teachers open the same pages as a preview, without anyone's personal data; their tools live in the console.
 */

type Viewer = Pick<SessionUser, "id">;

/** One access check per class and request: the layout, the page and its metadata all need it. */
const accessFor = cache((viewerId: string, classId: string) => getClassAccess({ id: viewerId }, classId));

/** The class for someone inside it (enrolled, or running it), or null. */
async function openClass(viewer: Viewer, classId: string): Promise<ClassAccess | null> {
  const access = await accessFor(viewer.id, classId);
  const inside = access?.canManage || (access?.role === "student" && access.klass.status !== "draft");
  return access && inside ? access : null;
}

// ---------------------------------------------------------------------------------------------
// Classes & people
// ---------------------------------------------------------------------------------------------

/** What a page may show about a class. The join code and the online room's address are left out on purpose. */
export type ClassInfo = {
  id: string;
  title: string;
  summary: string;
  description: string;
  emoji: string;
  tone: Tone;
  status: ClassStatus;
  enrollment: EnrollmentMode;
  scheduleNote: string;
  capacity: number | null;
};

function toInfo(klass: ClassRow): ClassInfo {
  const { id, title, summary, description, emoji, tone, status, enrollment, scheduleNote, capacity } = klass;
  return { id, title, summary, description, emoji, tone, status, enrollment, scheduleNote, capacity };
}

export type ClassPerson = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

const personColumns = { id: user.id, username: user.username, name: user.name, avatar: user.avatar, role: user.role };
type PersonRow = { id: string; username: string | null; name: string; avatar: unknown; role: string | null };

function toPerson(row: PersonRow): ClassPerson {
  return {
    id: row.id,
    username: row.username ?? "",
    displayName: row.name,
    avatar: toAvatar(row.avatar),
    role: ROLES.find((role) => role === row.role) ?? "guest",
  };
}

/** Teachers who can still run the class, in the order they joined. */
async function loadTeachers(classIds: readonly string[]): Promise<Map<string, ClassPerson[]>> {
  const teachers = new Map<string, ClassPerson[]>();
  if (classIds.length === 0) return teachers;
  const rows = await db
    .select({ classId: classesMembers.classId, ...personColumns })
    .from(classesMembers)
    .innerJoin(user, eq(user.id, classesMembers.userId))
    .where(
      and(
        inArray(classesMembers.classId, [...classIds]),
        eq(classesMembers.role, "teacher"),
        eq(user.banned, false),
        inArray(user.role, [...rolesWith("classes.manage")]),
      ),
    )
    .orderBy(asc(classesMembers.joinedAt), asc(user.name));
  for (const { classId, ...row } of rows) teachers.set(classId, [...(teachers.get(classId) ?? []), toPerson(row)]);
  return teachers;
}

/** Enrolled students per class: every seat taken, for size limits. */
async function loadStudentCounts(classIds: readonly string[]): Promise<Map<string, number>> {
  if (classIds.length === 0) return new Map();
  const rows = await db
    .select({ classId: classesMembers.classId, n: count() })
    .from(classesMembers)
    .where(and(inArray(classesMembers.classId, [...classIds]), eq(classesMembers.role, "student")))
    .groupBy(classesMembers.classId);
  return new Map(rows.map((row) => [row.classId, Number(row.n)]));
}

export type MyClass = { klass: ClassRow; as: "student" | "teacher" };

/**
 * The classes this account studies in or runs, by title. Drafts only show up for their teachers. For the module's
 * own server code (it holds join codes and rooms): never send a `ClassRow` to the browser.
 */
export async function loadMyClasses(viewer: Viewer): Promise<MyClass[]> {
  const actor = await loadActor(viewer);
  const rows = await db
    .select({ klass: classesClasses, role: classesMembers.role })
    .from(classesMembers)
    .innerJoin(classesClasses, eq(classesClasses.id, classesMembers.classId))
    .where(eq(classesMembers.userId, actor.id))
    .orderBy(asc(classesClasses.title));
  const runs = { teacher: can(actor, "classes.manage"), student: can(actor, "classes.manage_all") };
  const studies = can(actor, "rewards.earn");
  return rows.flatMap(({ klass, role }): MyClass[] => {
    if (runs[role]) return [{ klass, as: "teacher" }];
    return role === "student" && studies && klass.status !== "draft" ? [{ klass, as: "student" }] : [];
  });
}

export type ClassView = {
  /** `student` is enrolled, `staff` previews the student pages, `about` may join but hasn't. */
  kind: "student" | "staff" | "about";
  klass: ClassInfo;
  /** Why this student can't turn in any work here, or null. */
  notice: ReturnType<typeof workNotice>;
};

/** How the viewer may open this class, or null when they shouldn't learn that it exists. */
export async function getClassView(viewer: Viewer, classId: string): Promise<ClassView | null> {
  const access = await accessFor(viewer.id, classId);
  if (!access) return null;
  const klass = toInfo(access.klass);
  if (access.canManage) return { kind: "staff", klass, notice: null };
  if (access.role === "student") return klass.status === "draft" ? null : { kind: "student", klass, notice: workNotice(access.actor, klass) };
  return klass.status === "active" && klass.enrollment === "open" ? { kind: "about", klass, notice: null } : null;
}

export type ClassPreview = {
  klass: ClassInfo;
  teachers: ClassPerson[];
  students: number;
  /** The published course the class follows. */
  course: { title: string; href: string } | null;
  /** Is there room for another student? */
  gate: Gate;
};

/** What someone sees before joining. Callers decide first whether the viewer may see this class. */
export async function loadClassPreview(klass: ClassRow): Promise<ClassPreview> {
  const [teachers, students, course] = await Promise.all([loadTeachers([klass.id]), loadStudentCounts([klass.id]), loadCourse(klass)]);
  const total = students.get(klass.id) ?? 0;
  return { klass: toInfo(klass), teachers: teachers.get(klass.id) ?? [], students: total, course, gate: joinGate(klass, total) };
}

/** The "About this class" page of an open class the viewer hasn't joined, or null. */
export async function getClassAbout(viewer: Viewer, classId: string): Promise<ClassPreview | null> {
  const view = await getClassView(viewer, classId);
  const access = view?.kind === "about" ? await accessFor(viewer.id, classId) : null;
  return access ? loadClassPreview(access.klass) : null;
}

async function loadCourse(klass: Pick<ClassRow, "courseId">): Promise<ClassPreview["course"]> {
  if (!klass.courseId) return null;
  const [course] = await db
    .select({ title: learnCourses.title, slug: learnCourses.slug })
    .from(learnCourses)
    .where(and(eq(learnCourses.id, klass.courseId), eq(learnCourses.status, "published")))
    .limit(1);
  return course ? { title: course.title, href: `/learn/${course.slug}` } : null;
}

export type ClassPeople = { teachers: ClassPerson[]; students: ClassPerson[] };

/** Teachers and classmates with an active account. */
export async function getClassPeople(viewer: Viewer, classId: string): Promise<ClassPeople | null> {
  const access = await openClass(viewer, classId);
  if (!access) return null;
  const [teachers, students] = await Promise.all([
    loadTeachers([classId]),
    db
      .select(personColumns)
      .from(classesMembers)
      .innerJoin(user, eq(user.id, classesMembers.userId))
      .where(
        and(
          eq(classesMembers.classId, classId),
          eq(classesMembers.role, "student"),
          eq(user.banned, false),
          inArray(user.role, [...rolesWith("rewards.earn")]),
        ),
      )
      .orderBy(asc(user.name)),
  ]);
  return { teachers: teachers.get(classId) ?? [], students: students.map(toPerson) };
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

export type SessionSummary = {
  id: string;
  classId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  phase: SessionPhase;
  /** "Live now", "Tomorrow at 4:30 PM", "Ended"… */
  phaseLabel: string;
  cancelReason: string | null;
  /** Room or building ("" when it only meets online). */
  place: string;
  /** Host name of the online room, when there is one. */
  roomHost: string | null;
  /** The online room itself. Only set while it is open. */
  roomUrl: string | null;
  hasRecap: boolean;
  /** The viewer's own record. */
  attendance: AttendanceStatus | null;
};

const sessionColumns = {
  id: classesSessions.id,
  classId: classesSessions.classId,
  title: classesSessions.title,
  startsAt: classesSessions.startsAt,
  endsAt: classesSessions.endsAt,
  status: classesSessions.status,
  cancelReason: classesSessions.cancelReason,
  location: classesSessions.location,
  onlineUrl: classesSessions.onlineUrl,
  hasRecap: sql<boolean>`(length(trim(${classesSessions.recap})) > 0)`.mapWith(Boolean),
};
type SessionRow = Pick<
  typeof classesSessions.$inferSelect,
  "id" | "classId" | "title" | "startsAt" | "endsAt" | "status" | "cancelReason" | "location" | "onlineUrl"
> & { hasRecap: boolean };

function toSession(
  { location, onlineUrl, ...row }: SessionRow,
  klass: ClassRow,
  now: Date,
  attendance: AttendanceStatus | null = null,
): SessionSummary {
  const room = safeHttpsUrl(onlineRoom({ onlineUrl }, klass) ?? "");
  return {
    ...row,
    phase: sessionPhase(row, now),
    phaseLabel: phaseLabel(row, now),
    place: sessionPlace({ location }, klass),
    roomHost: room ? urlHost(room) : null,
    roomUrl: room && klass.status === "active" && isRoomOpen(row, now) ? room : null,
    attendance,
  };
}

/** The session in progress or the next one, per class. */
async function loadNextSessions(classes: readonly ClassRow[], now: Date): Promise<Map<string, SessionSummary>> {
  const byId = new Map(classes.map((klass) => [klass.id, klass]));
  if (byId.size === 0) return new Map();
  const rows = await db
    .selectDistinctOn([classesSessions.classId], sessionColumns)
    .from(classesSessions)
    .where(and(inArray(classesSessions.classId, [...byId.keys()]), eq(classesSessions.status, "scheduled"), gt(classesSessions.endsAt, now)))
    .orderBy(classesSessions.classId, asc(classesSessions.startsAt));
  return new Map(rows.map((row) => [row.classId, toSession(row, byId.get(row.classId)!, now)]));
}

/** Every session with the viewer's own attendance, oldest first. */
const loadSessions = cache((actorId: string, classId: string) =>
  db
    .select({ ...sessionColumns, attendance: classesAttendance.status })
    .from(classesSessions)
    .leftJoin(classesAttendance, and(eq(classesAttendance.sessionId, classesSessions.id), eq(classesAttendance.userId, actorId)))
    .where(eq(classesSessions.classId, classId))
    .orderBy(asc(classesSessions.startsAt), asc(classesSessions.id)),
);

export async function listClassSessions(viewer: Viewer, classId: string, now: Date = new Date()): Promise<SessionSummary[] | null> {
  const access = await openClass(viewer, classId);
  if (!access) return null;
  const rows = await loadSessions(access.actor.id, classId);
  return rows.map(({ attendance, ...row }) => toSession(row, access.klass, now, attendance));
}

type SessionLink = Pick<SessionSummary, "id" | "title" | "startsAt">;

export type SessionDetail = SessionSummary & {
  plan: string;
  recap: string;
  /** Position among the sessions that take place (null when this one is cancelled). */
  number: number | null;
  total: number;
  previous: SessionLink | null;
  next: SessionLink | null;
  materials: MaterialSummary[];
  assignments: AssignmentSummary[];
};

export async function getClassSession(viewer: Viewer, classId: string, sessionId: string, now: Date = new Date()): Promise<SessionDetail | null> {
  const [sessions, view] = await Promise.all([listClassSessions(viewer, classId, now), getClassView(viewer, classId)]);
  const index = sessions?.findIndex((session) => session.id === sessionId) ?? -1;
  if (!sessions || !view || index < 0) return null;
  const [[text], materials, assignments] = await Promise.all([
    db
      .select({ plan: classesSessions.plan, recap: classesSessions.recap })
      .from(classesSessions)
      .where(and(eq(classesSessions.id, sessionId), eq(classesSessions.classId, classId)))
      .limit(1),
    listClassMaterials(viewer, classId),
    listClassAssignments(viewer, classId, now),
  ]);
  if (!text) return null;
  const session = sessions[index];
  const held = sessions.filter((item) => item.status === "scheduled");
  return {
    ...session,
    ...text,
    number: session.status === "scheduled" ? held.indexOf(session) + 1 : null,
    total: held.length,
    previous: sessions[index - 1] ?? null,
    next: sessions[index + 1] ?? null,
    materials: (materials ?? []).filter((material) => material.sessionId === sessionId),
    assignments: (assignments ?? []).filter((assignment) => assignment.sessionId === sessionId),
  };
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

export type MaterialSummary = {
  id: string;
  kind: MaterialKind;
  title: string;
  description: string;
  sessionId: string | null;
  /** Where it opens: a page in the app or, for links, the external https address. Null when it can't be opened (anymore). */
  href: string | null;
  /** Host name of an external link. */
  host: string | null;
};

const materialColumns = {
  id: classesMaterials.id,
  kind: classesMaterials.kind,
  title: classesMaterials.title,
  description: classesMaterials.description,
  sessionId: classesMaterials.sessionId,
  url: classesMaterials.url,
  href: classesMaterials.href,
};

function toMaterial(classId: string, { url, href, ...row }: Omit<MaterialSummary, "host"> & { url: string | null }): MaterialSummary {
  if (row.kind === "page") return { ...row, href: materialHref(classId, row.id), host: null };
  if (row.kind === "link") {
    const safe = safeHttpsUrl(url ?? "");
    return { ...row, href: safe, host: safe ? urlHost(safe) : null };
  }
  return { ...row, href: safeAppPath(href ?? ""), host: null };
}

/** Materials in the order the teacher arranged them. */
export async function listClassMaterials(viewer: Viewer, classId: string): Promise<MaterialSummary[] | null> {
  if (!(await openClass(viewer, classId))) return null;
  const rows = await db
    .select(materialColumns)
    .from(classesMaterials)
    .where(eq(classesMaterials.classId, classId))
    .orderBy(asc(classesMaterials.position), asc(classesMaterials.createdAt));
  const open = await openLibraryHrefs(rows);
  return rows.map((row) => toMaterial(classId, isLibraryKind(row.kind) && !open.has(row.href ?? "") ? { ...row, href: null } : row));
}

export type MaterialDetail = MaterialSummary & { body: string; updatedAt: Date; session: SessionLink | null };

export async function getClassMaterial(viewer: Viewer, classId: string, materialId: string): Promise<MaterialDetail | null> {
  if (!(await openClass(viewer, classId))) return null;
  const [row] = await db
    .select({
      ...materialColumns,
      body: classesMaterials.body,
      updatedAt: classesMaterials.updatedAt,
      session: { id: classesSessions.id, title: classesSessions.title, startsAt: classesSessions.startsAt },
    })
    .from(classesMaterials)
    .leftJoin(classesSessions, eq(classesSessions.id, classesMaterials.sessionId))
    .where(and(eq(classesMaterials.id, materialId), eq(classesMaterials.classId, classId)))
    .limit(1);
  if (!row) return null;
  const { body, updatedAt, session, ...material } = row;
  return { ...toMaterial(classId, material), body, updatedAt, session };
}

// ---------------------------------------------------------------------------------------------
// Assignments & the student's own work
// ---------------------------------------------------------------------------------------------

export type AssignmentSummary = {
  id: string;
  classId: string;
  sessionId: string | null;
  title: string;
  kind: AssignmentKind;
  points: number | null;
  dueAt: Date | null;
  status: AssignmentStatus;
  allowLate: boolean;
  allowResubmit: boolean;
  /** Where the student stands (null in the staff preview). */
  state: WorkState | null;
  /** The student can still do something about it. */
  todo: boolean;
  submittedAt: Date | null;
  /** Set together with `score` once the work is returned, never before. */
  returnedAt: Date | null;
  score: number | null;
};

const assignmentColumns = {
  id: classesAssignments.id,
  classId: classesAssignments.classId,
  sessionId: classesAssignments.sessionId,
  title: classesAssignments.title,
  kind: classesAssignments.kind,
  points: classesAssignments.points,
  dueAt: classesAssignments.dueAt,
  status: classesAssignments.status,
  allowLate: classesAssignments.allowLate,
  allowResubmit: classesAssignments.allowResubmit,
};

const isReturned = sql`${classesSubmissions.status} = 'returned'`;
/** The grade as the student may see it: masked in SQL until the work is returned. */
const visibleScore = sql<number | null>`case when ${isReturned} then ${classesSubmissions.score} end`.mapWith(Number);

/** Published and closed assignments of these classes with this student's own row (never anyone else's). */
async function loadAssignments(actorId: string, classIds: readonly string[]) {
  if (classIds.length === 0) return [];
  return db
    .select({
      ...assignmentColumns,
      work: {
        status: classesSubmissions.status,
        late: classesSubmissions.late,
        attempt: classesSubmissions.attempt,
        submittedAt: classesSubmissions.submittedAt,
        returnedAt: classesSubmissions.returnedAt,
      },
      score: visibleScore,
    })
    .from(classesAssignments)
    .leftJoin(classesSubmissions, and(eq(classesSubmissions.assignmentId, classesAssignments.id), eq(classesSubmissions.userId, actorId)))
    .where(and(inArray(classesAssignments.classId, [...classIds]), ne(classesAssignments.status, "draft")))
    .orderBy(sql`${classesAssignments.dueAt} asc nulls last`, asc(classesAssignments.createdAt));
}
type AssignmentRow = Awaited<ReturnType<typeof loadAssignments>>[number];

/** The layout's to-do count and the page read the same rows. */
const loadClassAssignments = cache((actorId: string, classId: string) => loadAssignments(actorId, [classId]));

function toAssignment({ work, score, ...row }: AssignmentRow, now: Date, asStudent = true): AssignmentSummary {
  if (!asStudent) return { ...row, state: null, todo: false, submittedAt: null, returnedAt: null, score: null };
  const returned = work?.status === "returned";
  return {
    ...row,
    state: workState(row, work, now),
    todo: isTodo(row, work, now),
    submittedAt: work && work.status !== "draft" ? work.submittedAt : null,
    returnedAt: returned ? work.returnedAt : null,
    score: returned ? score : null,
  };
}

export async function listClassAssignments(viewer: Viewer, classId: string, now: Date = new Date()): Promise<AssignmentSummary[] | null> {
  const access = await openClass(viewer, classId);
  if (!access) return null;
  const rows = await loadClassAssignments(access.actor.id, classId);
  return rows.map((row) => toAssignment(row, now, access.role === "student"));
}

export type MyWork = {
  status: SubmissionStatus | null;
  body: string;
  linkUrl: string | null;
  version: string;
  savedAt: string | null;
  attempt: number;
  submittedAt: Date | null;
  late: boolean;
  /** The grade and feedback: only once the teacher returned the work. */
  returned: { at: Date | null; by: string | null; score: number | null; feedback: string } | null;
  /** The text changed since it was returned, and that revision isn't turned in yet. */
  revising: boolean;
  /** Set once the work was returned: revisions keep this answer instead of comparing with the due date. */
  keepsLate: boolean | null;
  /** May the student edit and turn in right now? */
  edit: Gate;
  takeBack: Gate;
};

export type AssignmentDetail = AssignmentSummary & {
  instructions: string;
  session: SessionLink | null;
  /** Materials attached to the same session. */
  materials: MaterialSummary[];
  /** Null in the staff preview. */
  work: MyWork | null;
};

export async function getClassAssignment(
  viewer: Viewer,
  classId: string,
  assignmentId: string,
  now: Date = new Date(),
): Promise<AssignmentDetail | null> {
  const [access, assignments, materials] = await Promise.all([
    openClass(viewer, classId),
    listClassAssignments(viewer, classId, now),
    listClassMaterials(viewer, classId),
  ]);
  const summary = assignments?.find((assignment) => assignment.id === assignmentId);
  if (!access || !summary) return null;

  const grader = alias(user, "grader");
  const [[detail], [own]] = await Promise.all([
    db
      .select({
        instructions: classesAssignments.instructions,
        session: { id: classesSessions.id, title: classesSessions.title, startsAt: classesSessions.startsAt },
      })
      .from(classesAssignments)
      .leftJoin(classesSessions, eq(classesSessions.id, classesAssignments.sessionId))
      .where(and(eq(classesAssignments.id, assignmentId), eq(classesAssignments.classId, classId)))
      .limit(1),
    access.role === "student"
      ? db
          .select({
            status: classesSubmissions.status,
            body: classesSubmissions.body,
            linkUrl: classesSubmissions.linkUrl,
            attempt: classesSubmissions.attempt,
            submittedAt: classesSubmissions.submittedAt,
            late: classesSubmissions.late,
            returnedAt: classesSubmissions.returnedAt,
            gradedAt: classesSubmissions.gradedAt,
            updatedAt: classesSubmissions.updatedAt,
            score: visibleScore,
            feedback: sql<string | null>`case when ${isReturned} then ${classesSubmissions.feedback} end`,
            gradedBy: sql<string | null>`case when ${isReturned} then ${grader.name} end`,
          })
          .from(classesSubmissions)
          .leftJoin(grader, eq(grader.id, classesSubmissions.gradedBy))
          .where(and(eq(classesSubmissions.assignmentId, assignmentId), eq(classesSubmissions.userId, access.actor.id)))
          .limit(1)
      : Promise.resolve([]),
  ]);
  if (!detail) return null;

  let work: MyWork | null = null;
  if (access.role === "student") {
    const notice = workNotice(access.actor, access.klass);
    const blocked: Gate | null = notice ? { ok: false, reason: notice.body } : null;
    const body = own?.body ?? "";
    const linkUrl = own?.linkUrl ?? null;
    work = {
      status: own?.status ?? null,
      body,
      linkUrl,
      version: workVersion({ body, linkUrl }),
      savedAt: own?.updatedAt.toISOString() ?? null,
      attempt: own?.attempt ?? 0,
      submittedAt: own?.status !== "draft" ? (own?.submittedAt ?? null) : null,
      late: own?.late ?? false,
      returned:
        own?.status === "returned" ? { at: own.returnedAt, by: own.gradedBy, score: own.score, feedback: own.feedback ?? "" } : null,
      revising: own ? isRevising(own) : false,
      keepsLate: own?.returnedAt ? own.late : null,
      edit: blocked ?? submissionGate(summary, own, now),
      takeBack: blocked ?? takeBackGate(summary, own ?? null, now),
    };
  }
  return {
    ...summary,
    ...detail,
    materials: (materials ?? []).filter((material) => material.sessionId && material.sessionId === summary.sessionId),
    work,
  };
}

// ---------------------------------------------------------------------------------------------
// To-dos & returned work
// ---------------------------------------------------------------------------------------------

type ClassTag = Pick<ClassInfo, "id" | "title" | "emoji" | "tone">;

export type ClassTodo = {
  id: string;
  title: string;
  kind: AssignmentKind;
  points: number | null;
  dueAt: Date | null;
  /** "todo", "draft" or "missing". */
  state: WorkState;
  href: string;
  class: ClassTag;
};

export type ReturnedWork = Pick<AssignmentSummary, "id" | "title" | "kind" | "points" | "score"> & {
  returnedAt: Date;
  href: string;
  class: ClassTag;
};

const DAY_MS = 86_400_000;
/** Returned work stays on the class pages this long. */
const RETURNED_DAYS = 14;

const tag = ({ id, title, emoji, tone }: ClassTag): ClassTag => ({ id, title, emoji, tone });

function toTodos(klass: ClassTag, assignments: readonly AssignmentSummary[]): ClassTodo[] {
  return assignments
    .filter((assignment) => assignment.todo)
    .map(({ id, title, kind, points, dueAt, state }) => ({
      id,
      title,
      kind,
      points,
      dueAt,
      state: state ?? "todo",
      href: assignmentHref(klass.id, id),
      class: tag(klass),
    }));
}

function toReturned(klass: ClassTag, assignments: readonly AssignmentSummary[], now: Date): ReturnedWork[] {
  const since = now.getTime() - RETURNED_DAYS * DAY_MS;
  return assignments.flatMap(({ id, title, kind, points, score, returnedAt }) =>
    returnedAt && returnedAt.getTime() >= since
      ? [{ id, title, kind, points, score, returnedAt, href: assignmentHref(klass.id, id), class: tag(klass) }]
      : [],
  );
}

const newestReturn = (a: ReturnedWork, b: ReturnedWork) => b.returnedAt.getTime() - a.returnedAt.getTime();

/**
 * Work the student still has to do in their active classes: missing first, then by due date. With `days`, only what
 * is due that soon (missing work always counts, work without a due date doesn't). Private to the student.
 */
export async function getClassTodos(viewer: Viewer, opts: { now?: Date; days?: number } = {}): Promise<ClassTodo[]> {
  const now = opts.now ?? new Date();
  const classes = (await loadMyClasses(viewer)).filter(({ klass, as }) => as === "student" && klass.status === "active");
  const rows = await loadAssignments(viewer.id, classes.map(({ klass }) => klass.id));
  const until = opts.days === undefined ? null : now.getTime() + opts.days * DAY_MS;
  return classes
    .flatMap(({ klass }) => toTodos(klass, rows.filter((row) => row.classId === klass.id).map((row) => toAssignment(row, now))))
    .filter((todo) => until === null || todo.state === "missing" || (!!todo.dueAt && todo.dueAt.getTime() <= until))
    .sort(compareTodos);
}

// ---------------------------------------------------------------------------------------------
// Grades (private)
// ---------------------------------------------------------------------------------------------

export type MyGrades = {
  /** Whole percent over returned, scored work. */
  average: number | null;
  scored: number;
  assignments: AssignmentSummary[];
  attendance: AttendanceTotals;
  /** Sessions with a record, newest first. */
  records: (SessionLink & { attendance: AttendanceStatus })[];
};

/** The student's own results in one class. Null for everyone else, teachers included: they have the gradebook. */
export async function getMyGrades(viewer: Viewer, classId: string, now: Date = new Date()): Promise<MyGrades | null> {
  const access = await openClass(viewer, classId);
  if (access?.role !== "student") return null;
  const [assignments, sessions] = await Promise.all([listClassAssignments(viewer, classId, now), listClassSessions(viewer, classId, now)]);
  const records = (sessions ?? [])
    .flatMap(({ id, title, startsAt, status, attendance }) =>
      attendance && status === "scheduled" ? [{ id, title, startsAt, attendance }] : [],
    )
    .reverse();
  const scored = (assignments ?? []).filter((assignment) => assignment.score !== null && assignment.points);
  return {
    average: averagePercent(scored),
    scored: scored.length,
    assignments: assignments ?? [],
    attendance: attendanceTotals(records.map((record) => record.attendance)),
    records,
  };
}

// ---------------------------------------------------------------------------------------------
// Class updates
// ---------------------------------------------------------------------------------------------

export type ClassUpdate = { id: string; body: string; pinned: boolean; createdAt: Date; editedAt: Date | null; author: ClassPerson | null };

const RECENT_UPDATES = 5;

/** Pinned updates first, then the newest. `total` counts them all. */
async function loadUpdates(classId: string, all: boolean): Promise<{ updates: ClassUpdate[]; total: number }> {
  const [rows, [totals]] = await Promise.all([
    db
      .select({
        id: classesUpdates.id,
        body: classesUpdates.body,
        pinned: classesUpdates.pinned,
        createdAt: classesUpdates.createdAt,
        editedAt: classesUpdates.editedAt,
        author: personColumns,
      })
      .from(classesUpdates)
      .leftJoin(user, eq(user.id, classesUpdates.authorId))
      .where(eq(classesUpdates.classId, classId))
      .orderBy(desc(classesUpdates.pinned), desc(classesUpdates.createdAt))
      .limit(all ? 200 : RECENT_UPDATES),
    db.select({ n: count() }).from(classesUpdates).where(eq(classesUpdates.classId, classId)),
  ]);
  return { updates: rows.map((row) => ({ ...row, author: row.author ? toPerson(row.author) : null })), total: Number(totals?.n ?? 0) };
}

// ---------------------------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------------------------

export type ClassNav = {
  teachers: ClassPerson[];
  /** Assignments the student can still act on, and whether any of them is missing. */
  todos: number;
  missing: boolean;
  /** The session whose room is open right now. */
  live: SessionSummary | null;
  next: SessionSummary | null;
};

/** What the class header needs on every page. */
export async function getClassNav(viewer: Viewer, classId: string, now: Date = new Date()): Promise<ClassNav | null> {
  const access = await openClass(viewer, classId);
  if (!access) return null;
  const [assignments, sessions, teachers] = await Promise.all([
    listClassAssignments(viewer, classId, now),
    loadNextSessions([access.klass], now),
    loadTeachers([classId]),
  ]);
  const todos = access.klass.status === "active" ? (assignments ?? []).filter((assignment) => assignment.todo) : [];
  const next = sessions.get(classId) ?? null;
  const open = access.klass.status === "active" && (next?.phase === "soon" || next?.phase === "live");
  return {
    teachers: teachers.get(classId) ?? [],
    todos: todos.length,
    missing: todos.some((assignment) => assignment.state === "missing"),
    live: open ? next : null,
    next,
  };
}

export type ClassOverview = {
  next: SessionSummary | null;
  todos: ClassTodo[];
  returned: ReturnedWork[];
  updates: ClassUpdate[];
  updatesTotal: number;
  teachers: ClassPerson[];
  students: number;
  /** Usual room, and where the online room is hosted. Members of the class only. */
  place: string;
  roomHost: string | null;
  course: ClassPreview["course"];
  /** The student's own average and attendance (null in the staff preview). */
  progress: Pick<MyGrades, "average" | "attendance"> | null;
};

export async function getClassOverview(
  viewer: Viewer,
  classId: string,
  now: Date = new Date(),
  opts: { allUpdates?: boolean } = {},
): Promise<ClassOverview | null> {
  const access = await openClass(viewer, classId);
  if (!access) return null;
  const { klass } = access;
  const active = klass.status === "active";
  const [assignments, sessions, updates, preview, grades] = await Promise.all([
    listClassAssignments(viewer, classId, now),
    active ? loadNextSessions([klass], now) : Promise.resolve(new Map<string, SessionSummary>()),
    loadUpdates(classId, opts.allUpdates === true),
    loadClassPreview(klass),
    getMyGrades(viewer, classId, now),
  ]);
  const room = safeHttpsUrl(klass.onlineUrl ?? "");
  return {
    next: sessions.get(classId) ?? null,
    todos: active ? toTodos(klass, assignments ?? []).sort(compareTodos) : [],
    returned: toReturned(klass, assignments ?? [], now).sort(newestReturn),
    updates: updates.updates,
    updatesTotal: updates.total,
    teachers: preview.teachers,
    students: preview.students,
    place: klass.location.trim(),
    roomHost: room ? urlHost(room) : null,
    course: preview.course,
    progress: grades && { average: grades.average, attendance: grades.attendance },
  };
}

export type EnrolledClass = { klass: ClassInfo; teachers: ClassPerson[]; next: SessionSummary | null; todos: number; missing: number; returned: number };
export type TaughtClass = { klass: ClassInfo; next: SessionSummary | null; students: number };
export type OpenClass = Pick<ClassPreview, "klass" | "teachers" | "students" | "gate">;

export type ClassesHome = {
  enrolled: EnrolledClass[];
  taught: TaughtClass[];
  /** Open classes the viewer isn't in. */
  open: OpenClass[];
  past: { klass: ClassInfo; as: MyClass["as"] }[];
  todos: ClassTodo[];
  returned: ReturnedWork[];
};

/** Earliest next session first; classes without one come last. */
const bySession = (a: { next: SessionSummary | null }, b: { next: SessionSummary | null }) =>
  (a.next?.startsAt.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.next?.startsAt.getTime() ?? Number.MAX_SAFE_INTEGER);

/** Everything on /classes for one member. */
export async function getClassesHome(viewer: Viewer, now: Date = new Date()): Promise<ClassesHome> {
  const mine = await loadMyClasses(viewer);
  const current = mine.filter(({ klass }) => klass.status !== "archived");
  const currentRows = current.map(({ klass }) => klass);
  const studying = current.filter(({ as }) => as === "student").map(({ klass }) => klass);
  const openRows = await db
    .select()
    .from(classesClasses)
    .where(
      and(
        eq(classesClasses.status, "active"),
        eq(classesClasses.enrollment, "open"),
        currentRows.length ? notInArray(classesClasses.id, currentRows.map((klass) => klass.id)) : undefined,
      ),
    )
    .orderBy(asc(classesClasses.title));

  const listed = [...currentRows, ...openRows].map((klass) => klass.id);
  const [teachers, students, sessions, assignments] = await Promise.all([
    loadTeachers(listed),
    loadStudentCounts(listed),
    loadNextSessions(currentRows, now),
    loadAssignments(viewer.id, studying.map((klass) => klass.id)),
  ]);

  const enrolled = studying.map((klass) => {
    const own = assignments.filter((row) => row.classId === klass.id).map((row) => toAssignment(row, now));
    const todos = toTodos(klass, own);
    const returned = toReturned(klass, own, now);
    return { klass, todos, returned };
  });
  return {
    enrolled: enrolled
      .map(({ klass, todos, returned }) => ({
        klass: toInfo(klass),
        teachers: teachers.get(klass.id) ?? [],
        next: sessions.get(klass.id) ?? null,
        todos: todos.length,
        missing: todos.filter((todo) => todo.state === "missing").length,
        returned: returned.length,
      }))
      .sort(bySession),
    taught: current
      .filter(({ as }) => as === "teacher")
      .map(({ klass }) => ({ klass: toInfo(klass), next: sessions.get(klass.id) ?? null, students: students.get(klass.id) ?? 0 }))
      .sort(bySession),
    open: openRows.map((klass) => ({
      klass: toInfo(klass),
      teachers: teachers.get(klass.id) ?? [],
      students: students.get(klass.id) ?? 0,
      gate: joinGate(klass, students.get(klass.id) ?? 0),
    })),
    past: mine.filter(({ klass }) => klass.status === "archived").map(({ klass, as }) => ({ klass: toInfo(klass), as })),
    todos: enrolled.flatMap((entry) => entry.todos).sort(compareTodos),
    returned: enrolled.flatMap((entry) => entry.returned).sort(newestReturn),
  };
}
