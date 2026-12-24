import "server-only";
import { and, asc, count, eq, gt, inArray, isNotNull, isNull, lt, max, ne, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { notifications, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { shortCode } from "@/lib/codes";
import { toCsv } from "@/lib/csv";
import { daysBetween, formatDay, formatSpan, formatTimeRange } from "@/lib/dates";
import { award, REWARDS } from "@/lib/economy";
import { checkText, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { notifyMany, type NewNotification } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { excerpt, plural, slugify, truncate } from "@/lib/text";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import { activeStudentIds, activeTeacherIds, assertCanCreateClasses, loadActor, requireClassManager, type ClassAccess } from "../access";
import { ATTENDANCE_META, CLASS_LIMITS, type AttendanceStatus, type ClassMemberRole, type ClassStatus } from "../constants";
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
import { dueCutoff, isPastDue, sessionPlace } from "../service";
import { STAFF_LIMITS } from "./constants";
import { courseMaterials, findLibraryItem, toMaterial } from "./library";
import { attendanceOpensAt, canTakeAttendance, isGradeCurrent, isRevising, scoreText, seriesDates, sessionTitles } from "./logic";
import { getGradebook } from "./queries";
import {
  addPersonSchema,
  assignmentRefSchema,
  assignmentStatusSchema,
  attendanceSchema,
  cancelSessionSchema,
  classRefSchema,
  classStatusSchema,
  createAssignmentSchema,
  createClassSchema,
  createMaterialSchema,
  deleteClassSchema,
  editUpdateSchema,
  gradeSchema,
  materialRefSchema,
  moveMaterialSchema,
  newSessionsSchema,
  pinUpdateSchema,
  postUpdateSchema,
  removePersonSchema,
  sessionDetailsSchema,
  sessionNotesSchema,
  sessionRefSchema,
  updateAssignmentSchema,
  updateClassSchema,
  updateMaterialSchema,
  updateRefSchema,
  type AssignmentDetails,
} from "./validation";

/**
 * Teacher console write services. Every function validates its input, then in one transaction locks the class
 * row, re-checks that the acting account still runs that class, and checks that every other id belongs to it.
 * Locks are always taken in the same order: class, then session or assignment, then student rows.
 * Server Actions (`actions.ts`) add rate limits and revalidation; DB tests call these directly.
 */

type Viewer = Pick<SessionUser, "id">;
type Opts = { now?: Date };

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

type ManageOptions = {
  /** `update` when the class row, its membership or its size is about to change; `share` keeps its status still. */
  lock?: "share" | "update";
  writesText?: boolean;
  /** Archived classes are read-only except for reopening and grading. */
  whenArchived?: boolean;
};

async function manageClass(tx: Database, viewer: Viewer, classId: string, opts: ManageOptions = {}): Promise<ClassAccess> {
  await tx
    .select({ id: classesClasses.id })
    .from(classesClasses)
    .where(eq(classesClasses.id, classId))
    .for(opts.lock ?? "share");
  const access = await requireClassManager(viewer, classId, tx, { writesText: opts.writesText });
  if (access.klass.status === "archived" && !opts.whenArchived) {
    throw new UserFacingError("This class is archived, so it's read-only. Reopen it on the Overview tab to make changes.");
  }
  return access;
}

/** Students read everything a teacher writes, so flagged language and personal contact details are refused. */
function assertCleanText(texts: Record<string, string>): void {
  for (const [label, text] of Object.entries(texts)) {
    if (!text.trim()) continue;
    // A street address is fine: a session may meet at a public venue.
    const flags = checkText(text).flags.filter((flag) => flag !== "address");
    if (flags.includes("profanity")) throw new UserFacingError(`Please reword the ${label}: our filter flagged some of its language.`);
    if (flags.length > 0) {
      const kinds = flags.map((flag) => TEXT_FLAG_LABELS[flag].toLowerCase()).join(", ");
      const hint = flags.includes("social") ? " To share a video or a social page, add it as a link under Materials." : "";
      throw new UserFacingError(`Please take personal contact details (${kinds}) out of the ${label}. Students read it.${hint}`);
    }
  }
}

type Target = Pick<ClassAccess["klass"], "id" | "title" | "status">;

type Notice = NewNotification & { href: string };

/** Where a session stands. The latest of these is all a student needs, whatever the unread ones before it said. */
const SESSION_NOTICES = ["class_session_moved", "class_session_cancelled", "class_session_restored", "class_session_place"];

/**
 * Send a notice in place of an unread one of the same kind about the same session, assignment or class, so changing
 * something back and forth doesn't bury everything else. Returns how many people were told.
 */
async function sendNotice(tx: Database, recipients: readonly string[], n: Notice): Promise<number> {
  if (recipients.length === 0) return 0;
  // A new place only replaces an earlier new place: a student who hasn't read about a new time yet could miss it.
  const replaced = SESSION_NOTICES.includes(n.type) && n.type !== "class_session_place" ? SESSION_NOTICES : [n.type];
  await tx
    .delete(notifications)
    .where(
      and(
        inArray(notifications.userId, [...recipients]),
        inArray(notifications.type, replaced),
        eq(notifications.href, n.href),
        isNull(notifications.readAt),
      ),
    );
  return notifyMany(recipients, n, { db: tx });
}

/**
 * Tell the class's active students, except the person who made the change. Nobody hears about a draft class. Past the
 * hourly limit a teacher's change is refused as a whole (and not counted), because making it without telling anyone would
 * be worse. The advisor is never refused. Calling a session off (`callsOff`) has a limit of its own: students must not
 * turn up for nothing because the class got many other notices before.
 */
async function notifyStudents(tx: Database, klass: Target, actor: SessionUser, n: Notice, opts: { callsOff?: boolean } = {}): Promise<number> {
  if (klass.status === "draft") return 0;
  const recipients = (await activeStudentIds(klass.id, tx)).filter((id) => id !== actor.id);
  if (recipients.length === 0) return 0;
  const count = (kind: string, limit: number) => rateLimit(`classes:${kind}:${klass.id}`, { limit, windowSec: 60 * 60 }, { db: tx });
  const { noticesPerHour, cancellationsPerHour } = STAFF_LIMITS;
  const all = await count("notices", noticesPerHour);
  const limit = opts.callsOff ? await count("cancellations", cancellationsPerHour) : all;
  if (!limit.ok && !can(actor, "classes.manage_all")) {
    const sent = opts.callsOff ? `${cancellationsPerHour} cancellations` : `${noticesPerHour} notifications`;
    throw new UserFacingError(
      `Nothing was changed. This class sent its students ${sent} within an hour, and more would bury the important ones. Try again in ${plural(Math.ceil(limit.retryAfterSec / 60), "minute")}, or ask the advisor if it can't wait.`,
    );
  }
  return sendNotice(tx, recipients, n);
}

/** Every entry points at the class, so its whole history can be filtered in the audit log. */
async function record(tx: Database, actorId: string, action: string, klass: Pick<Target, "id" | "title">, meta: Record<string, unknown> = {}): Promise<void> {
  await audit(actorId, `class.${action}`, { targetType: "class", targetId: klass.id, meta: { class: klass.title, ...meta } }, { db: tx });
}

const dueText = (due: Date | null) => (due ? `Due ${formatDay(due)} at ${formatClub(due, "h:mm a")}` : "No due date");

// ---------------------------------------------------------------------------------------------
// The class
// ---------------------------------------------------------------------------------------------

async function freshJoinCode(tx: Database): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = shortCode();
    const [clash] = await tx.select({ id: classesClasses.id }).from(classesClasses).where(eq(classesClasses.joinCode, code)).limit(1);
    if (!clash) return code;
  }
  throw new Error("Couldn't generate a unique class code.");
}

/** Run a transaction that stores a new join code again when another class took the same code in between. */
async function withJoinCode<T>(task: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= 3 || !isUniqueViolation(error, "join_code")) throw error;
    }
  }
}

const classTexts = (data: { title: string; summary: string; description: string; scheduleNote: string; location: string }) => ({
  title: data.title,
  "short summary": data.summary,
  description: data.description,
  "schedule note": data.scheduleNote,
  "usual place": data.location,
});

/** A new draft class taught by its creator. Following a course adds the course and each published lesson. */
export async function createClass(viewer: Viewer, input: unknown): Promise<{ id: string; materials: number }> {
  const { courseId, ...data } = validated(createClassSchema, input);
  assertCleanText(classTexts(data));
  return withJoinCode(() =>
    db.transaction(async (tx) => {
      const actor = await loadActor(viewer, tx);
      assertCanCreateClasses(actor);
      const materials = courseId ? await courseMaterials(courseId, tx) : [];
      if (!materials) throw new UserFacingError("That course isn't published anymore. Pick another one, or leave it empty.");
      const [klass] = await tx
        .insert(classesClasses)
        .values({ ...data, courseId, joinCode: await freshJoinCode(tx), createdBy: actor.id })
        .returning({ id: classesClasses.id, title: classesClasses.title });
      await tx.insert(classesMembers).values({ classId: klass.id, userId: actor.id, role: "teacher" });
      if (materials.length > 0) {
        await tx.insert(classesMaterials).values(materials.map((material, index) => ({ ...material, classId: klass.id, position: index + 1, createdBy: actor.id })));
      }
      await record(tx, actor.id, "created", klass, { materials: materials.length });
      return { id: klass.id, materials: materials.length };
    }),
  );
}

async function countMembers(tx: Database, classId: string, role: ClassMemberRole): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(classesMembers)
    .where(and(eq(classesMembers.classId, classId), eq(classesMembers.role, role)));
  return Number(row?.n ?? 0);
}

export async function updateClass(viewer: Viewer, input: unknown): Promise<{ changed: string[] }> {
  const { classId, ...data } = validated(updateClassSchema, input);
  assertCleanText(classTexts(data));
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update", writesText: true });
    const changed = (Object.keys(data) as (keyof typeof data)[]).filter((key) => data[key] !== klass[key]);
    if (changed.length === 0) return { changed };
    if (changed.includes("capacity") && data.capacity !== null) {
      const students = await countMembers(tx, klass.id, "student");
      if (data.capacity < students) {
        throw new UserFacingError(`The class already has ${plural(students, "student")}. Set the limit to at least ${students}, or leave it empty for no limit.`);
      }
    }
    await tx.update(classesClasses).set(data).where(eq(classesClasses.id, klass.id));
    await record(tx, actor.id, "details_updated", { id: klass.id, title: data.title }, { changed });
    return { changed };
  });
}

const STATUS_STEPS: Record<ClassStatus, { to: ClassStatus; action: string }> = {
  draft: { to: "active", action: "published" },
  active: { to: "archived", action: "archived" },
  archived: { to: "active", action: "reopened" },
};

/** Publish a draft, archive an active class, or reopen an archived one. Publishing tells the students already added. */
export async function setClassStatus(viewer: Viewer, input: unknown): Promise<{ from: ClassStatus; to: ClassStatus; notified: number }> {
  const { classId, to } = validated(classStatusSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update", whenArchived: true });
    if (klass.status === to) throw new UserFacingError(to === "active" ? "This class is already open." : "This class is already archived.");
    const step = STATUS_STEPS[klass.status];
    if (step.to !== to) throw new UserFacingError("Publish this class before you archive it, or delete it in Settings.");
    await tx.update(classesClasses).set({ status: to }).where(eq(classesClasses.id, klass.id));
    const notified =
      klass.status === "draft"
        ? await notifyStudents(tx, { ...klass, status: to }, actor, {
            type: "class_opened",
            title: `${klass.title} is open`,
            body: "You're enrolled. Have a look at the sessions, materials, and assignments.",
            href: `/classes/${klass.id}`,
            emoji: "school",
          })
        : 0;
    await record(tx, actor.id, step.action, klass, { notified });
    return { from: klass.status, to, notified };
  });
}

/** Replace the join code. The old code and QR code stop working; people already in the class stay. */
export async function changeJoinCode(viewer: Viewer, input: unknown): Promise<{ joinCode: string }> {
  const { classId } = validated(classRefSchema, input);
  return withJoinCode(() =>
    db.transaction(async (tx) => {
      const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update" });
      const joinCode = await freshJoinCode(tx);
      await tx.update(classesClasses).set({ joinCode }).where(eq(classesClasses.id, klass.id));
      await record(tx, actor.id, "code_changed", klass);
      return { joinCode };
    }),
  );
}

const sameTitle = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();

const turnedIn = or(gt(classesSubmissions.attempt, 0), ne(classesSubmissions.status, "draft"));

/**
 * Student work is never deleted by a teacher. Locks the assignments and their submissions first, so work that
 * is being turned in at this moment is either counted here or refused.
 */
async function lockUnusedAssignments(tx: Database, where: SQL | undefined): Promise<{ hasWork: boolean; drafts: number }> {
  const assignments = await tx.select({ id: classesAssignments.id }).from(classesAssignments).where(where).orderBy(asc(classesAssignments.id)).for("update");
  if (assignments.length === 0) return { hasWork: false, drafts: 0 };
  const ids = assignments.map((row) => row.id);
  const rows = await tx
    .select({ id: classesSubmissions.id })
    .from(classesSubmissions)
    .where(inArray(classesSubmissions.assignmentId, ids))
    .orderBy(asc(classesSubmissions.id))
    .for("update");
  const [work] = await tx
    .select({ n: count() })
    .from(classesSubmissions)
    .where(and(inArray(classesSubmissions.assignmentId, ids), turnedIn));
  return { hasWork: Number(work?.n ?? 0) > 0, drafts: rows.length };
}

export async function deleteClass(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const { classId, confirmTitle } = validated(deleteClassSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update" });
    if (!sameTitle(confirmTitle, klass.title)) throw new UserFacingError("Type the class title exactly as it's shown to confirm.");
    const { hasWork } = await lockUnusedAssignments(tx, eq(classesAssignments.classId, klass.id));
    if (hasWork) {
      throw new UserFacingError("Students have turned in work, so this class can't be deleted. Archive it instead: everything stays, and nothing new can be turned in.");
    }
    const students = await countMembers(tx, klass.id, "student");
    await tx.delete(classesClasses).where(eq(classesClasses.id, klass.id));
    await record(tx, actor.id, "deleted", klass, { students });
    return { title: klass.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Class updates
// ---------------------------------------------------------------------------------------------

export async function postUpdate(viewer: Viewer, input: unknown): Promise<{ id: string; notified: number }> {
  const { classId, body, pinned } = validated(postUpdateSchema, input);
  assertCleanText({ update: body });
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: true });
    const [row] = await tx.insert(classesUpdates).values({ classId: klass.id, authorId: actor.id, body, pinned }).returning({ id: classesUpdates.id });
    const notified = await notifyStudents(tx, klass, actor, {
      type: "class_update",
      title: `New update in ${klass.title}`,
      body: excerpt(body, 160),
      href: `/classes/${klass.id}`,
      emoji: "megaphone",
    });
    await record(tx, actor.id, "update_posted", klass, { pinned, notified });
    return { id: row.id, notified };
  });
}

async function lockUpdate(tx: Database, classId: string, updateId: string) {
  const [row] = await tx
    .select()
    .from(classesUpdates)
    .where(and(eq(classesUpdates.id, updateId), eq(classesUpdates.classId, classId)))
    .for("update");
  if (!row) throw new UserFacingError("That update isn't there anymore.");
  return row;
}

/** Only the author and the advisor can change the words, because the update keeps its author's name. */
export async function editUpdate(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ id: string }> {
  const { classId, updateId, body } = validated(editUpdateSchema, input);
  assertCleanText({ update: body });
  return db.transaction(async (tx) => {
    const { klass, actor, role } = await manageClass(tx, viewer, classId, { writesText: true });
    const update = await lockUpdate(tx, klass.id, updateId);
    if (update.authorId !== actor.id && role !== "admin") {
      throw new UserFacingError("Only the person who wrote this update can edit it. You can pin or delete it, or post your own.");
    }
    if (update.body !== body) {
      await tx.update(classesUpdates).set({ body, editedAt: opts.now ?? new Date() }).where(eq(classesUpdates.id, update.id));
      await record(tx, actor.id, "update_edited", klass);
    }
    return { id: update.id };
  });
}

export async function pinUpdate(viewer: Viewer, input: unknown): Promise<{ pinned: boolean }> {
  const { classId, updateId, pinned } = validated(pinUpdateSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const update = await lockUpdate(tx, klass.id, updateId);
    if (update.pinned !== pinned) {
      await tx.update(classesUpdates).set({ pinned }).where(eq(classesUpdates.id, update.id));
      await record(tx, actor.id, pinned ? "update_pinned" : "update_unpinned", klass);
    }
    return { pinned };
  });
}

export async function deleteUpdate(viewer: Viewer, input: unknown): Promise<void> {
  const { classId, updateId } = validated(updateRefSchema, input);
  await db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const update = await lockUpdate(tx, klass.id, updateId);
    await tx.delete(classesUpdates).where(eq(classesUpdates.id, update.id));
    await record(tx, actor.id, "update_deleted", klass);
  });
}

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

async function loadPerson(tx: Database, userId: string): Promise<SessionUser | null> {
  const [row] = await tx
    .select({ id: user.id, name: user.name, username: user.username, role: user.role, banned: user.banned, banExpires: user.banExpires })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row ? toSessionUser(row) : null;
}

async function requireStudent(tx: Database, classId: string, userId: string) {
  const [student] = await tx
    .select({ id: user.id, name: user.name, username: user.username })
    .from(classesMembers)
    .innerJoin(user, eq(user.id, classesMembers.userId))
    .where(and(eq(classesMembers.classId, classId), eq(classesMembers.userId, userId), eq(classesMembers.role, "student")))
    .limit(1);
  if (!student) throw new UserFacingError("They aren't a student in this class.");
  return student;
}

/** Add a student (any active member account) or a co-teacher (someone who can run classes). */
export async function addPerson(viewer: Viewer, input: unknown): Promise<{ displayName: string; role: ClassMemberRole; notified: boolean }> {
  const { classId, userId, role } = validated(addPersonSchema, input);
  return db.transaction(async (tx) => {
    // The exclusive lock keeps two teachers, or a teacher and someone joining by code, from passing the size limit.
    const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update" });
    const person = await loadPerson(tx, userId);
    if (!person || person.banned) throw new UserFacingError("That account isn't active, so it can't be added.");
    if (role === "teacher" && !can(person, "classes.manage")) {
      throw new UserFacingError(`${person.displayName} isn't a club leader, so they can't teach a class.`);
    }
    if (!can(person, "rewards.earn")) throw new UserFacingError("Guest accounts can't join classes.");
    if (role === "student" && can(person, "classes.manage_all")) {
      throw new UserFacingError(`${person.displayName} runs every class as the advisor, so they can't be a student.`);
    }

    const [row] = await tx
      .select({ id: classesMembers.id, role: classesMembers.role })
      .from(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.userId, person.id)))
      .limit(1);
    // A teacher who lost the leader role no longer counts as one, and can come back as a student.
    const formerTeacher = row?.role === "teacher" && !can(person, "classes.manage");
    const member = formerTeacher ? null : row;
    if (member?.role === role) {
      throw new UserFacingError(`${person.displayName} is already ${role === "teacher" ? "a teacher of" : "a student in"} this class.`);
    }
    if (member) {
      throw new UserFacingError(
        role === "teacher"
          ? `${person.displayName} is a student in this class. Remove them as a student first.`
          : `${person.displayName} teaches this class, so they can't also be a student.`,
      );
    }
    if (role === "student" && klass.capacity !== null && (await countMembers(tx, klass.id, "student")) >= klass.capacity) {
      throw new UserFacingError(`The class is full (${klass.capacity} of ${klass.capacity}). Raise the size limit in Settings first.`);
    }

    if (formerTeacher) await tx.delete(classesMembers).where(eq(classesMembers.id, row.id));
    await tx.insert(classesMembers).values({ classId: klass.id, userId: person.id, role });
    // A student can't open a draft class yet; they hear about it when it's published.
    const notified = person.id !== actor.id && (role === "teacher" || klass.status !== "draft");
    if (notified) {
      await sendNotice(
        tx,
        [person.id],
        role === "teacher"
          ? {
              type: "class_teacher_added",
              title: `You're now teaching ${klass.title}`,
              body: `${actor.displayName} added you as a co-teacher.`,
              href: `/admin/classes/${klass.id}`,
              emoji: "school",
            }
          : {
              type: "class_added",
              title: `You're in ${klass.title}`,
              body: `${actor.displayName} added you to the class.`,
              href: `/classes/${klass.id}`,
              emoji: "school",
            },
      );
    }
    await record(tx, actor.id, role === "teacher" ? "teacher_added" : "student_added", klass, { userId: person.id, username: person.username });
    return { displayName: person.displayName, role, notified };
  });
}

type Removed = { role: ClassMemberRole; self: boolean };

/** Remove a student or co-teacher. Their work and attendance stay, and come back if they rejoin. */
export async function removePerson(viewer: Viewer, input: unknown): Promise<Removed> {
  const { classId, userId } = validated(removePersonSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { lock: "update" });
    const [member] = await tx
      .select({ id: classesMembers.id, role: classesMembers.role, username: user.username })
      .from(classesMembers)
      .innerJoin(user, eq(user.id, classesMembers.userId))
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.userId, userId)))
      .limit(1);
    if (!member) throw new UserFacingError("They aren't in this class anymore.");
    if (member.role === "teacher" && !(await activeTeacherIds(klass.id, tx)).some((id) => id !== userId)) {
      throw new UserFacingError("A class always needs a teacher. Add another one before you remove this one.");
    }
    await tx.delete(classesMembers).where(eq(classesMembers.id, member.id));
    await record(tx, actor.id, member.role === "teacher" ? "teacher_removed" : "student_removed", klass, { userId, username: member.username });
    return { role: member.role, self: userId === actor.id };
  });
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

type SessionRow = typeof classesSessions.$inferSelect;

async function lockSession(tx: Database, classId: string, sessionId: string, mode: "share" | "update" = "update"): Promise<SessionRow> {
  const [row] = await tx
    .select()
    .from(classesSessions)
    .where(and(eq(classesSessions.id, sessionId), eq(classesSessions.classId, classId)))
    .for(mode);
  if (!row) throw new UserFacingError("That session isn't in this class anymore.");
  return row;
}

function assertInRange(dates: readonly string[], now: Date): void {
  const today = clubDayKey(now);
  for (const date of dates) {
    const offset = daysBetween(today, date);
    if (offset < -STAFF_LIMITS.pastDays) throw new UserFacingError(`Sessions can be added up to ${STAFF_LIMITS.pastDays} days back.`);
    if (offset > STAFF_LIMITS.futureDays) throw new UserFacingError("Pick dates within the next year.");
  }
}

async function assertFreeSlots(tx: Database, classId: string, starts: readonly Date[], exceptId?: string): Promise<void> {
  const [clash] = await tx
    .select({ title: classesSessions.title, startsAt: classesSessions.startsAt })
    .from(classesSessions)
    .where(
      and(eq(classesSessions.classId, classId), inArray(classesSessions.startsAt, [...starts]), exceptId ? ne(classesSessions.id, exceptId) : undefined),
    )
    .orderBy(asc(classesSessions.startsAt))
    .limit(1);
  if (clash) {
    throw new UserFacingError(`“${clash.title}” already starts on ${formatDay(clash.startsAt)} at ${formatClub(clash.startsAt, "h:mm a")}. Pick another time.`);
  }
}

/** One session, or a weekly series at the same club time (daylight saving included). */
export async function createSessions(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ ids: string[] }> {
  const data = validated(newSessionsSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ title: data.title, place: data.location });
  const dates = seriesDates(data.date, data.weeks);
  assertInRange(dates, now);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, data.classId, { writesText: true });
    const existing = await tx.select({ title: classesSessions.title }).from(classesSessions).where(eq(classesSessions.classId, klass.id));
    if (existing.length + dates.length > STAFF_LIMITS.sessionsPerClass) {
      throw new UserFacingError(`A class can have up to ${STAFF_LIMITS.sessionsPerClass} sessions.`);
    }
    const starts = dates.map((date) => clubDateTime(date, data.startTime));
    await assertFreeSlots(tx, klass.id, starts);
    // Room for the number at the end.
    const base = data.numbered ? truncate(data.title, CLASS_LIMITS.sessionTitle - 5) : data.title;
    const titles = sessionTitles(base, dates.length, data.numbered, existing.map((row) => row.title));
    const created = await tx
      .insert(classesSessions)
      .values(
        dates.map((date, index) => ({
          classId: klass.id,
          title: titles[index],
          startsAt: starts[index],
          endsAt: clubDateTime(date, data.endTime),
          location: data.location,
          onlineUrl: data.onlineUrl,
          createdBy: actor.id,
        })),
      )
      .returning({ id: classesSessions.id });
    await record(tx, actor.id, "sessions_added", klass, { title: data.title, sessions: dates.length, from: dates[0], to: dates.at(-1) });
    return { ids: created.map((row) => row.id) };
  });
}

async function countMarks(tx: Database, sessionId: string, statuses?: AttendanceStatus[]): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(classesAttendance)
    .where(and(eq(classesAttendance.sessionId, sessionId), statuses ? inArray(classesAttendance.status, statuses) : undefined));
  return Number(row?.n ?? 0);
}

/** Change a session. Students hear about a new time or place while it's still ahead. */
export async function updateSession(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ changed: string[]; notified: number }> {
  const data = validated(sessionDetailsSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ title: data.title, place: data.location });
  const startsAt = clubDateTime(data.date, data.startTime);
  const endsAt = clubDateTime(data.date, data.endTime);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, data.classId, { writesText: true });
    const session = await lockSession(tx, klass.id, data.sessionId);
    const moved = startsAt.getTime() !== session.startsAt.getTime() || endsAt.getTime() !== session.endsAt.getTime();
    const changed = [
      data.title !== session.title && "title",
      moved && "time",
      data.location !== session.location && "place",
      data.onlineUrl !== session.onlineUrl && "online room",
    ].filter((value): value is string => !!value);
    if (changed.length === 0) return { changed, notified: 0 };

    if (moved) {
      if (data.date !== clubDayKey(session.startsAt)) assertInRange([data.date], now);
      if (startsAt.getTime() !== session.startsAt.getTime()) await assertFreeSlots(tx, klass.id, [startsAt], session.id);
      if (!canTakeAttendance({ status: session.status, startsAt }, now) && (await countMarks(tx, session.id)) > 0) {
        throw new UserFacingError("Attendance is already marked, so this session can't move to a later time. Clear the marks first, or add a new session.");
      }
    }
    await tx
      .update(classesSessions)
      .set({ title: data.title, startsAt, endsAt, location: data.location, onlineUrl: data.onlineUrl })
      .where(eq(classesSessions.id, session.id));

    const placeBefore = sessionPlace(session, klass);
    const place = sessionPlace(data, klass);
    const newPlace = place !== placeBefore;
    let notified = 0;
    if ((moved || newPlace) && session.status === "scheduled" && endsAt.getTime() > now.getTime()) {
      notified = await notifyStudents(tx, klass, actor, {
        type: moved ? "class_session_moved" : "class_session_place",
        title: moved ? `Moved: ${data.title}` : `New place: ${data.title}`,
        body: `${klass.title} · ${moved ? "Now " : ""}${formatSpan(startsAt, endsAt)}${place ? ` · ${place}` : ""}`,
        href: `/classes/${klass.id}/sessions/${session.id}`,
        emoji: "calendar",
      });
    }
    await record(tx, actor.id, "session_updated", klass, { title: data.title, date: data.date, changed, notified });
    return { changed, notified };
  });
}

export async function updateSessionNotes(viewer: Viewer, input: unknown): Promise<{ field: "plan" | "recap" }> {
  const { classId, sessionId, field, body } = validated(sessionNotesSchema, input);
  assertCleanText({ [field]: body });
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: true });
    const session = await lockSession(tx, klass.id, sessionId);
    if (session[field] !== body) {
      await tx
        .update(classesSessions)
        .set(field === "plan" ? { plan: body } : { recap: body })
        .where(eq(classesSessions.id, session.id));
      await record(tx, actor.id, field === "plan" ? "session_plan_updated" : "session_recap_updated", klass, {
        title: session.title,
        date: clubDayKey(session.startsAt),
      });
    }
    return { field };
  });
}

export async function cancelSession(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ notified: number }> {
  const { classId, sessionId, reason } = validated(cancelSessionSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ reason });
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: true });
    const session = await lockSession(tx, klass.id, sessionId);
    if (session.status === "cancelled") throw new UserFacingError("This session is already cancelled.");
    const attended = await countMarks(tx, session.id, ["present", "late"]);
    if (attended > 0) {
      throw new UserFacingError(
        `${plural(attended, "student is", "students are")} marked present or late, so this session can't be cancelled. If it didn't take place, clear those marks first.`,
      );
    }
    await tx.update(classesSessions).set({ status: "cancelled", cancelReason: reason }).where(eq(classesSessions.id, session.id));
    const notified =
      session.endsAt.getTime() > now.getTime()
        ? await notifyStudents(
            tx,
            klass,
            actor,
            {
              type: "class_session_cancelled",
              title: `Cancelled: ${session.title} on ${formatDay(session.startsAt)}`,
              body: `${klass.title} · ${reason}`,
              href: `/classes/${klass.id}/sessions/${session.id}`,
              emoji: "calendar",
            },
            { callsOff: true },
          )
        : 0;
    await record(tx, actor.id, "session_cancelled", klass, { title: session.title, date: clubDayKey(session.startsAt), note: reason, notified });
    return { notified };
  });
}

export async function restoreSession(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ notified: number }> {
  const { classId, sessionId } = validated(sessionRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const session = await lockSession(tx, klass.id, sessionId);
    if (session.status !== "cancelled") throw new UserFacingError("This session isn't cancelled.");
    await tx.update(classesSessions).set({ status: "scheduled", cancelReason: null }).where(eq(classesSessions.id, session.id));
    const place = sessionPlace(session, klass);
    const notified =
      session.endsAt.getTime() > now.getTime()
        ? await notifyStudents(tx, klass, actor, {
            type: "class_session_restored",
            title: `Back on: ${session.title} on ${formatDay(session.startsAt)}`,
            body: `${klass.title} · ${formatTimeRange(session.startsAt, session.endsAt)}${place ? ` · ${place}` : ""}`,
            href: `/classes/${klass.id}/sessions/${session.id}`,
            emoji: "calendar",
          })
        : 0;
    await record(tx, actor.id, "session_restored", klass, { title: session.title, date: clubDayKey(session.startsAt), notified });
    return { notified };
  });
}

/** Deletes the session and its attendance. Materials and assignments stay in the class, and XP stays earned. */
export async function deleteSession(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const { classId, sessionId } = validated(sessionRefSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const session = await lockSession(tx, klass.id, sessionId);
    const attendance = await countMarks(tx, session.id);
    await tx.delete(classesSessions).where(eq(classesSessions.id, session.id));
    await record(tx, actor.id, "session_deleted", klass, { title: session.title, date: clubDayKey(session.startsAt), attendance });
    return { title: session.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------------------------

function assertAttendanceOpen(session: SessionRow, now: Date): void {
  if (session.status === "cancelled") throw new UserFacingError("This session is cancelled, so there's no attendance to take.");
  if (!canTakeAttendance(session, now)) {
    const opens = attendanceOpensAt(session);
    throw new UserFacingError(`Attendance opens ${formatDay(opens, "long")} at ${formatClub(opens, "h:mm a")}, 30 minutes before the start.`);
  }
}

/** XP once per session and the first-class badge. Correcting a mark later never takes them back. */
async function rewardAttendance(tx: Database, userId: string, sessionId: string, now: Date): Promise<number> {
  const reward = await award(userId, REWARDS.class_attend, "class_attend", { refType: "class_session", refId: sessionId, once: true, db: tx, now });
  await awardBadge(userId, "first-class", { db: tx });
  return reward.xp;
}

export type AttendanceChange = { status: AttendanceStatus | null; changed: boolean; displayName: string; xp: number };

export async function markAttendance(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AttendanceChange> {
  const { classId, sessionId, userId, status } = validated(attendanceSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const session = await lockSession(tx, klass.id, sessionId, "share");
    assertAttendanceOpen(session, now);
    const student = await requireStudent(tx, klass.id, userId);
    const where = and(eq(classesAttendance.sessionId, session.id), eq(classesAttendance.userId, student.id));
    const [before] = await tx.select({ status: classesAttendance.status }).from(classesAttendance).where(where).for("update");
    const changed = (before?.status ?? null) !== status;
    let xp = 0;
    if (changed && status === null) await tx.delete(classesAttendance).where(where);
    if (changed && status !== null) {
      await tx
        .insert(classesAttendance)
        .values({ sessionId: session.id, userId: student.id, status, markedBy: actor.id, markedAt: now })
        .onConflictDoUpdate({
          target: [classesAttendance.sessionId, classesAttendance.userId],
          set: { status, markedBy: actor.id, markedAt: now },
        });
      if (status === "present" || status === "late") xp = await rewardAttendance(tx, student.id, session.id, now);
    }
    if (changed) {
      await record(tx, actor.id, status ? "attendance_marked" : "attendance_cleared", klass, {
        title: session.title,
        date: clubDayKey(session.startsAt),
        userId: student.id,
        username: student.username,
        ...(status ? { status: ATTENDANCE_META[status].label } : {}),
      });
    }
    return { status, changed, displayName: student.name, xp };
  });
}

/** Marks every student who has no mark yet as present; existing marks (late, excused, absent) stay. */
export async function markEveryonePresent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ marked: number }> {
  const { classId, sessionId } = validated(sessionRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const session = await lockSession(tx, klass.id, sessionId, "share");
    assertAttendanceOpen(session, now);
    const students = (await activeStudentIds(klass.id, tx)).sort();
    if (students.length === 0) throw new UserFacingError("There are no students in this class yet.");
    const created = await tx
      .insert(classesAttendance)
      .values(students.map((userId) => ({ sessionId: session.id, userId, status: "present" as const, markedBy: actor.id, markedAt: now })))
      .onConflictDoNothing({ target: [classesAttendance.sessionId, classesAttendance.userId] })
      .returning({ userId: classesAttendance.userId });
    // Sorted, so two teachers marking overlapping classes lock students' reward rows in the same order.
    for (const { userId } of created.sort((a, b) => a.userId.localeCompare(b.userId))) await rewardAttendance(tx, userId, session.id, now);
    if (created.length > 0) {
      await record(tx, actor.id, "attendance_marked_all", klass, { title: session.title, date: clubDayKey(session.startsAt), students: created.length });
    }
    return { marked: created.length };
  });
}


// ---------------------------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------------------------

type AssignmentRow = typeof classesAssignments.$inferSelect;

async function lockAssignment(tx: Database, classId: string, assignmentId: string, mode: "share" | "update" = "update"): Promise<AssignmentRow> {
  const [row] = await tx
    .select()
    .from(classesAssignments)
    .where(and(eq(classesAssignments.id, assignmentId), eq(classesAssignments.classId, classId)))
    .for(mode);
  if (!row) throw new UserFacingError("That assignment isn't in this class anymore.");
  return row;
}

async function assertSessionInClass(tx: Database, classId: string, sessionId: string | null): Promise<void> {
  if (!sessionId) return;
  const [row] = await tx
    .select({ id: classesSessions.id })
    .from(classesSessions)
    .where(and(eq(classesSessions.id, sessionId), eq(classesSessions.classId, classId)))
    .limit(1);
  if (!row) throw new UserFacingError("That session isn't in this class anymore. Pick another one.");
}

function assignmentValues(data: Omit<AssignmentDetails, "classId">) {
  return {
    title: data.title,
    instructions: data.instructions,
    kind: data.kind,
    points: data.points,
    dueAt: data.dueDate ? clubDateTime(data.dueDate, data.dueTime) : null,
    allowLate: data.allowLate,
    allowResubmit: data.allowResubmit,
    sessionId: data.sessionId,
  };
}

const assignmentHref = (classId: string, assignmentId: string) => `/classes/${classId}/assignments/${assignmentId}`;

async function announceAssignment(tx: Database, klass: Target, actor: SessionUser, assignment: Pick<AssignmentRow, "id" | "title" | "dueAt" | "points">) {
  return notifyStudents(tx, klass, actor, {
    type: "class_assignment",
    title: `New assignment: ${assignment.title}`,
    body: [klass.title, dueText(assignment.dueAt), assignment.points ? plural(assignment.points, "point") : null].filter(Boolean).join(" · "),
    href: assignmentHref(klass.id, assignment.id),
    emoji: "bookmark-tabs",
  });
}

const DUE_PASSED = "The due date has already passed. Pick a later one before you publish.";

export async function createAssignment(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ id: string; published: boolean; notified: number }> {
  const { classId, publish, ...data } = validated(createAssignmentSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ title: data.title, instructions: data.instructions });
  const values = assignmentValues(data);
  if (publish && isPastDue(values, now)) throw new UserFacingError(DUE_PASSED);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: true });
    await assertSessionInClass(tx, klass.id, values.sessionId);
    const [existing] = await tx.select({ n: count() }).from(classesAssignments).where(eq(classesAssignments.classId, klass.id));
    if (Number(existing?.n ?? 0) >= STAFF_LIMITS.assignmentsPerClass) {
      throw new UserFacingError(`A class can have up to ${STAFF_LIMITS.assignmentsPerClass} assignments.`);
    }
    const [assignment] = await tx
      .insert(classesAssignments)
      .values({ ...values, classId: klass.id, status: publish ? "published" : "draft", publishedAt: publish ? now : null, createdBy: actor.id })
      .returning();
    const notified = publish ? await announceAssignment(tx, klass, actor, assignment) : 0;
    await record(tx, actor.id, "assignment_created", klass, { title: assignment.title });
    if (publish) await record(tx, actor.id, "assignment_published", klass, { title: assignment.title, notified });
    return { id: assignment.id, published: publish, notified };
  });
}

/** Edit an assignment. Students are told when a published assignment gets a new due date. */
export async function updateAssignment(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ changed: string[]; notified: number }> {
  const { classId, assignmentId, ...data } = validated(updateAssignmentSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ title: data.title, instructions: data.instructions });
  const values = assignmentValues(data);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: true });
    const assignment = await lockAssignment(tx, klass.id, assignmentId);
    await assertSessionInClass(tx, klass.id, values.sessionId);
    const dueChanged = (values.dueAt?.getTime() ?? null) !== (assignment.dueAt?.getTime() ?? null);
    const changed = (Object.keys(values) as (keyof typeof values)[]).filter((key) => (key === "dueAt" ? dueChanged : values[key] !== assignment[key]));
    if (changed.length === 0) return { changed, notified: 0 };
    if (dueChanged && assignment.status === "published" && isPastDue(values, now)) throw new UserFacingError("Pick a due date that is still ahead.");
    if (changed.includes("points")) await assertPointsFit(tx, assignment.id, values.points);

    await tx.update(classesAssignments).set(values).where(eq(classesAssignments.id, assignment.id));
    if (dueChanged) {
      // Work that is on time under the new date isn't late anymore. An earlier date never makes work late afterwards. A
      // revision keeps the mark of the first version, whose time isn't stored; but it was in before it was returned.
      const cutoff = values.dueAt && dueCutoff(values.dueAt);
      await tx
        .update(classesSubmissions)
        .set({ late: false, updatedAt: sql`${classesSubmissions.updatedAt}` })
        .where(
          and(
            eq(classesSubmissions.assignmentId, assignment.id),
            eq(classesSubmissions.late, true),
            cutoff ? or(lt(classesSubmissions.submittedAt, cutoff), lt(classesSubmissions.returnedAt, cutoff)) : undefined,
          ),
        );
    }
    const notified =
      dueChanged && assignment.status === "published"
        ? await notifyStudents(tx, klass, actor, {
            type: "class_assignment_due",
            title: `New due date: ${values.title}`,
            body: `${klass.title} · ${dueText(values.dueAt)}`,
            href: assignmentHref(klass.id, assignment.id),
            emoji: "alarm-clock",
          })
        : 0;
    await record(tx, actor.id, "assignment_updated", klass, { title: values.title, changed, notified });
    return { changed, notified };
  });
}

async function assertPointsFit(tx: Database, assignmentId: string, points: number | null): Promise<void> {
  const [scores] = await tx
    .select({ highest: max(classesSubmissions.score), n: count() })
    .from(classesSubmissions)
    .where(and(eq(classesSubmissions.assignmentId, assignmentId), isNotNull(classesSubmissions.score)));
  if (Number(scores?.n ?? 0) === 0) return;
  if (points === null) throw new UserFacingError("Some work already has a score, so this assignment needs points.");
  const highest = Number(scores.highest);
  if (highest > points) throw new UserFacingError(`Someone already has ${scoreText(highest)} points. Set the points to at least ${Math.ceil(highest)}.`);
}

/** Publish a draft, close a published assignment, or reopen a closed one. Publishing tells the class. */
export async function setAssignmentStatus(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ action: "published" | "closed" | "reopened"; notified: number }> {
  const { classId, assignmentId, to } = validated(assignmentStatusSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId, { writesText: to === "published" });
    const assignment = await lockAssignment(tx, klass.id, assignmentId);
    if (assignment.status === to) throw new UserFacingError(to === "published" ? "This assignment is already open." : "This assignment is already closed.");
    if (to === "closed" && assignment.status === "draft") throw new UserFacingError("Publish this assignment before you close it, or delete it.");
    const action = to === "closed" ? "closed" : assignment.status === "draft" ? "published" : "reopened";
    if (action === "published" && isPastDue(assignment, now)) throw new UserFacingError(DUE_PASSED);
    // With revisions on, reopening still helps the students whose work was returned.
    if (action === "reopened" && isPastDue(assignment, now) && !assignment.allowLate && !assignment.allowResubmit) {
      throw new UserFacingError("The due date has passed, and late work and revisions are off, so students still couldn't turn anything in. Change one of those first.");
    }
    await tx
      .update(classesAssignments)
      .set({ status: to, publishedAt: assignment.publishedAt ?? now })
      .where(eq(classesAssignments.id, assignment.id));
    const notified = action === "published" ? await announceAssignment(tx, klass, actor, assignment) : 0;
    await record(tx, actor.id, `assignment_${action}`, klass, { title: assignment.title, notified });
    return { action, notified };
  });
}

export async function deleteAssignment(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const { classId, assignmentId } = validated(assignmentRefSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const assignment = await lockAssignment(tx, klass.id, assignmentId);
    const { hasWork, drafts } = await lockUnusedAssignments(tx, eq(classesAssignments.id, assignment.id));
    if (hasWork) throw new UserFacingError("Students have turned in work, so this assignment can't be deleted. Close it instead.");
    await tx.delete(classesAssignments).where(eq(classesAssignments.id, assignment.id));
    await record(tx, actor.id, "assignment_deleted", klass, { title: assignment.title, started: drafts });
    return { title: assignment.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Grading
// ---------------------------------------------------------------------------------------------

export type GradeResult = { status: "saved" | "returned" | "updated"; displayName: string; notified: boolean };

/** The work or its grade changed since the teacher opened it. */
export class StaleWorkError extends UserFacingError {}

const tookItBack = (name: string) =>
  new StaleWorkError(`${name} took this back to change it. Nothing was saved: you can grade it once it's turned in again, and what you typed stays here.`);

/**
 * Save a score and feedback privately, or return them to the student. The input says what the teacher was looking at:
 * the version, its grade, and whether the student had it back. If any of that changed in the meantime, nothing is
 * written. A private save only ever touches turned-in work, so it can't change what the student sees. Work that was
 * already returned is updated in place, and the student is told. Sending the same grade again after a lost answer is fine.
 */
export async function gradeWork(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<GradeResult> {
  const data = validated(gradeSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText({ feedback: data.feedback });
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, data.classId, { writesText: true, whenArchived: true });
    const assignment = await lockAssignment(tx, klass.id, data.assignmentId, "share");
    const student = await requireStudent(tx, klass.id, data.userId);
    const [work] = await tx
      .select()
      .from(classesSubmissions)
      .where(and(eq(classesSubmissions.assignmentId, assignment.id), eq(classesSubmissions.userId, student.id)))
      .for("update");
    if (!work || (work.status === "draft" && work.attempt === 0)) throw new UserFacingError(`${student.name} hasn't turned anything in yet.`);
    if (work.status === "draft") throw tookItBack(student.name);
    if (work.attempt !== data.attempt) {
      throw new StaleWorkError(`${student.name} turned in a newer version while you were grading. Nothing was saved: load it first, and what you typed stays here.`);
    }
    const { shown = work } = data;
    if ((work.gradedAt?.toISOString() ?? null) !== data.gradedAt || work.score !== shown.score || work.feedback !== shown.feedback) {
      const own = work.gradedBy === actor.id;
      const stored = work.status === (data.intent === "return" ? "returned" : "submitted") && work.score === data.score && work.feedback === data.feedback;
      // This very grade was stored before, but the answer got lost on the way.
      if (own && stored) return { status: data.intent === "save" ? "saved" : data.returned ? "updated" : "returned", displayName: student.name, notified: false };
      throw new StaleWorkError(
        own
          ? "You already saved a grade for this after you opened it, maybe in another tab. Nothing was saved this time: load it first, and what you typed stays here."
          : "Another teacher graded this after you opened it. Nothing was saved: load their grade first, and what you typed stays here.",
      );
    }
    // Nobody graded it since, so a revision that isn't turned in anymore is back with the student, who sees the old grade.
    const returned = work.status === "returned";
    if (returned !== data.returned) throw tookItBack(student.name);
    if (returned && data.intent === "save") {
      throw new UserFacingError(`${student.name} already has this back, so a change can't stay private. Use “Update returned work” instead.`);
    }
    if (assignment.points === null && data.score !== null) throw new UserFacingError("This assignment is feedback only, so it has no score.");
    if (assignment.points !== null && data.score !== null && data.score > assignment.points) {
      throw new UserFacingError(`The most points for this assignment is ${assignment.points}.`);
    }
    const returning = data.intent === "return";
    if (returning && data.score === null && !data.feedback) {
      throw new UserFacingError(assignment.points === null ? "Write some feedback before you return it." : "Add a score or some feedback before you return it.");
    }

    const status = returned ? "updated" : returning ? "returned" : "saved";
    const unchanged = work.score === data.score && work.feedback === data.feedback && (returned || isGradeCurrent(work));
    if (unchanged && status !== "returned") return { status, displayName: student.name, notified: false };
    // A private grade is always newer than the last return, whatever the servers' clocks say: that's how taking a
    // revision back tells it from a grade the student has already seen.
    const savedAt = new Date(Math.max(now.getTime(), (work.returnedAt?.getTime() ?? 0) + 1));
    // While the student revises returned work, its times mark the stored text as unfinished: leave them alone.
    const times = isRevising(work)
      ? { updatedAt: work.updatedAt }
      : returning
        ? { gradedAt: now, returnedAt: now, updatedAt: now }
        : { gradedAt: savedAt, updatedAt: work.updatedAt };
    await tx
      .update(classesSubmissions)
      .set({ score: data.score, feedback: data.feedback, gradedBy: actor.id, ...(returning ? { status: "returned" as const } : {}), ...times })
      .where(eq(classesSubmissions.id, work.id));

    const notified = returning && student.id !== actor.id && (await activeStudentIds(klass.id, tx)).includes(student.id);
    if (notified) {
      await sendNotice(tx, [student.id], {
        type: "class_work_returned",
        title: status === "updated" ? `Updated feedback: ${assignment.title}` : `Returned: ${assignment.title}`,
        body: `${klass.title} · Open it to see what your teacher wrote.`,
        href: assignmentHref(klass.id, assignment.id),
        emoji: "check-mark",
      });
    }
    await record(tx, actor.id, status === "saved" ? "work_graded" : status === "returned" ? "work_returned" : "work_updated", klass, {
      title: assignment.title,
      userId: student.id,
      username: student.username,
      attempt: work.attempt,
    });
    return { status, displayName: student.name, notified };
  });
}

/** Scores for a spreadsheet: names, usernames and returned scores only, never emails. Every export is audited. */
export async function exportGradebook(viewer: Viewer, classId: string, opts: Opts = {}): Promise<{ filename: string; csv: string }> {
  const { actor } = await requireClassManager(viewer, classId);
  const book = await getGradebook(viewer, classId, opts);
  const header = [
    "Name",
    "Username",
    ...book.assignments.map((assignment) => `${assignment.title} (${assignment.points ? plural(assignment.points, "point") : "feedback only"})`),
    "Average (%)",
    "Missing",
    "Present",
    "Late",
    "Excused",
    "Absent",
  ];
  const rows = book.rows.map((row) => [
    row.displayName,
    row.username,
    ...row.cells.map((cell, index) =>
      cell.state !== "returned" ? "" : book.assignments[index].points === null ? "Returned" : scoreText(cell.score),
    ),
    row.average,
    row.missing,
    row.attendance.present,
    row.attendance.late,
    row.attendance.excused,
    row.attendance.absent,
  ]);
  await record(db, actor.id, "gradebook_exported", book.klass, { students: rows.length });
  return { filename: `gradebook-${slugify(book.klass.title, "class")}-${clubDayKey(opts.now ?? new Date())}.csv`, csv: toCsv([header, ...rows]) };
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

/** Add a handout, a link, or something published on the site. A course can bring its lessons along. */
export async function createMaterial(viewer: Viewer, input: unknown): Promise<{ ids: string[]; title: string }> {
  const data = validated(createMaterialSchema, input);
  assertCleanText({ title: data.title, description: data.description, handout: data.kind === "page" ? data.body : "" });
  const withLessons = data.kind === "course" && data.withLessons;
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, data.classId, { writesText: true, lock: withLessons ? "update" : "share" });
    await assertSessionInClass(tx, klass.id, data.sessionId);

    let rows: Pick<typeof classesMaterials.$inferInsert, "kind" | "title" | "description" | "href" | "url" | "body">[];
    if (data.kind === "page") rows = [{ kind: "page", title: data.title, description: data.description, body: data.body }];
    else if (data.kind === "link") rows = [{ kind: "link", title: data.title, description: data.description, url: data.url }];
    else {
      const item = await findLibraryItem(data.kind, data.itemId!, tx);
      if (!item) throw new UserFacingError("That isn't published anymore. Pick another one.");
      const material = toMaterial(data.kind, item);
      const own = { ...material, title: data.title || material.title, description: data.description || material.description };
      const lessons = withLessons ? ((await courseMaterials(item.id, tx)) ?? []).slice(1) : [];
      rows = [own, ...lessons];
      const existing = await tx
        .select({ href: classesMaterials.href })
        .from(classesMaterials)
        .where(and(eq(classesMaterials.classId, klass.id), isNotNull(classesMaterials.href)));
      const added = new Set(existing.map((row) => row.href));
      rows = rows.filter((row) => !added.has(row.href ?? null));
      if (rows.length === 0) throw new UserFacingError(`“${own.title}” is already in this class's materials.`);
      if (withLessons && !klass.courseId) await tx.update(classesClasses).set({ courseId: item.id }).where(eq(classesClasses.id, klass.id));
    }

    const [last] = await tx
      .select({ position: max(classesMaterials.position), n: count() })
      .from(classesMaterials)
      .where(eq(classesMaterials.classId, klass.id));
    if (Number(last?.n ?? 0) + rows.length > STAFF_LIMITS.materialsPerClass) {
      throw new UserFacingError(`A class can have up to ${STAFF_LIMITS.materialsPerClass} materials.`);
    }
    const start = Number(last?.position ?? 0) + 1;
    const created = await tx
      .insert(classesMaterials)
      .values(rows.map((row, index) => ({ ...row, classId: klass.id, sessionId: data.sessionId, position: start + index, createdBy: actor.id })))
      .returning({ id: classesMaterials.id });
    await record(tx, actor.id, "material_added", klass, { title: rows[0].title, kind: data.kind, materials: rows.length });
    return { ids: created.map((row) => row.id), title: rows[0].title };
  });
}

async function lockMaterial(tx: Database, classId: string, materialId: string) {
  const [row] = await tx
    .select()
    .from(classesMaterials)
    .where(and(eq(classesMaterials.id, materialId), eq(classesMaterials.classId, classId)))
    .for("update");
  if (!row) throw new UserFacingError("That material isn't in this class anymore.");
  return row;
}

export async function updateMaterial(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const data = validated(updateMaterialSchema, input);
  assertCleanText({ title: data.title, description: data.description, handout: data.body });
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, data.classId, { writesText: true });
    const material = await lockMaterial(tx, klass.id, data.materialId);
    await assertSessionInClass(tx, klass.id, data.sessionId);
    if (material.kind === "page" && !data.body) throw new UserFacingError("Write the handout first.");
    if (material.kind === "link" && !data.url) throw new UserFacingError("Paste the web address.");
    await tx
      .update(classesMaterials)
      .set({
        title: data.title,
        description: data.description,
        sessionId: data.sessionId,
        ...(material.kind === "page" ? { body: data.body } : material.kind === "link" ? { url: data.url } : {}),
      })
      .where(eq(classesMaterials.id, material.id));
    await record(tx, actor.id, "material_updated", klass, { title: data.title });
    return { title: data.title };
  });
}

/** Swap a material with its neighbour in the same group (the whole class, or one session). */
export async function moveMaterial(viewer: Viewer, input: unknown): Promise<{ moved: boolean; title: string }> {
  const { classId, materialId, direction } = validated(moveMaterialSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const rows = await tx
      .select({ id: classesMaterials.id, title: classesMaterials.title, sessionId: classesMaterials.sessionId, position: classesMaterials.position })
      .from(classesMaterials)
      .where(eq(classesMaterials.classId, klass.id))
      .orderBy(asc(classesMaterials.position), asc(classesMaterials.createdAt), asc(classesMaterials.id))
      .for("update");
    const material = rows.find((row) => row.id === materialId);
    if (!material) throw new UserFacingError("That material isn't in this class anymore.");
    const group = rows.filter((row) => row.sessionId === material.sessionId);
    const other = group[group.indexOf(material) + (direction === "up" ? -1 : 1)];
    if (!other) return { moved: false, title: material.title };
    const order = [...rows];
    order[rows.indexOf(material)] = other;
    order[rows.indexOf(other)] = material;
    for (const [index, row] of order.entries()) {
      if (row.position !== index + 1) await tx.update(classesMaterials).set({ position: index + 1 }).where(eq(classesMaterials.id, row.id));
    }
    await record(tx, actor.id, "material_moved", klass, { title: material.title });
    return { moved: true, title: material.title };
  });
}

export async function deleteMaterial(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const { classId, materialId } = validated(materialRefSchema, input);
  return db.transaction(async (tx) => {
    const { klass, actor } = await manageClass(tx, viewer, classId);
    const material = await lockMaterial(tx, klass.id, materialId);
    await tx.delete(classesMaterials).where(eq(classesMaterials.id, material.id));
    await record(tx, actor.id, "material_deleted", klass, { title: material.title });
    return { title: material.title };
  });
}

