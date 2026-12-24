import { asc, eq } from "drizzle-orm";
import { auditLog, notifications } from "@/db/schema";
import type { Role } from "@/lib/auth/types";
import type { TestDatabase } from "@/test/db";
import { createTestUser, type TestUserOptions } from "@/test/factories";
import type { ClassStatus } from "../../constants";
import { classesAssignments, classesClasses, classesMembers, classesSessions, classesSubmissions } from "../../schema";

/** Tuesday, January 12, 2027, noon in Bellevue. */
export const NOW = new Date("2027-01-12T20:00:00Z");
export const hours = (n: number, from: Date = NOW) => new Date(from.getTime() + n * 3_600_000);

const person = (db: TestDatabase, displayName: string, role: Role = "member", opts: TestUserOptions = {}) => createTestUser(db, { displayName, role, ...opts });

/** A class with two teachers and two students, plus a leader and a member who have nothing to do with it. */
export async function setupClass(db: TestDatabase, opts: { status?: ClassStatus; capacity?: number; joinCode?: string } = {}) {
  const admin = await person(db, "Ms. Advisor", "admin");
  const teacher = await person(db, "Leo K.", "leader");
  const coTeacher = await person(db, "Nia P.", "leader");
  const otherLeader = await person(db, "Omar S.", "leader");
  const student = await person(db, "Maya R.");
  const classmate = await person(db, "Theo B.");
  const outsider = await person(db, "Zoe L.");
  const [klass] = await db
    .insert(classesClasses)
    .values({
      title: "Speech lab",
      summary: "Practice short talks.",
      status: opts.status ?? "active",
      capacity: opts.capacity ?? null,
      joinCode: opts.joinCode ?? "K7Q2M9",
      location: "Room 12",
      createdBy: teacher.id,
    })
    .returning();
  await db.insert(classesMembers).values([
    { classId: klass.id, userId: teacher.id, role: "teacher" },
    { classId: klass.id, userId: coTeacher.id, role: "teacher" },
    { classId: klass.id, userId: student.id, role: "student" },
    { classId: klass.id, userId: classmate.id, role: "student" },
  ]);
  return { klass, admin, teacher, coTeacher, otherLeader, student, classmate, outsider };
}

export async function addSession(db: TestDatabase, classId: string, values: Partial<typeof classesSessions.$inferInsert> = {}) {
  const startsAt = values.startsAt ?? hours(48);
  const [row] = await db
    .insert(classesSessions)
    .values({ classId, title: "Workshop", startsAt, endsAt: hours(1, startsAt), ...values })
    .returning();
  return row;
}

export async function addAssignment(db: TestDatabase, classId: string, values: Partial<typeof classesAssignments.$inferInsert> = {}) {
  const [row] = await db
    .insert(classesAssignments)
    .values({ classId, title: "Two-minute talk", points: 10, dueAt: hours(72), status: "published", publishedAt: hours(-24), ...values })
    .returning();
  return row;
}

export async function addWork(db: TestDatabase, assignmentId: string, userId: string, values: Partial<typeof classesSubmissions.$inferInsert> = {}) {
  const at = values.submittedAt ?? hours(-2);
  const [row] = await db
    .insert(classesSubmissions)
    .values({ assignmentId, userId, body: "My talk is about bike lanes.", status: "submitted", attempt: 1, submittedAt: at, updatedAt: at, ...values })
    .returning();
  return row;
}

export async function submissionOf(db: TestDatabase, id: string) {
  const [row] = await db.select().from(classesSubmissions).where(eq(classesSubmissions.id, id));
  return row;
}

/** What someone was told, oldest first. Badge and level notices come from the reward system. */
export async function inbox(db: TestDatabase, userId: string) {
  const rows = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(asc(notifications.createdAt));
  return rows.filter((row) => row.type.startsWith("class_"));
}

export async function auditActions(db: TestDatabase) {
  const rows = await db.select({ action: auditLog.action }).from(auditLog).orderBy(asc(auditLog.createdAt));
  return rows.map((row) => row.action);
}
