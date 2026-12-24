import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import { classesClasses, classesMembers } from "./schema";

/**
 * Who may do what in a class. Every query and mutation in this module starts here.
 *
 * - The advisor (`classes.manage_all`) runs every class.
 * - A student leader (`classes.manage`) runs the classes they teach, and only those. In someone else's class
 *   they are an ordinary student: grades, submissions and attendance of others stay private.
 * - Members, leaders and alumni (`rewards.earn`) can enroll as students. Guests can't.
 * - Under-13 members waiting for parent consent can enroll and read, but not turn in work (`content.post`).
 */

const accountColumns = {
  id: user.id,
  name: user.name,
  username: user.username,
  role: user.role,
  grade: user.grade,
  ageBand: user.ageBand,
  consentStatus: user.consentStatus,
  avatar: user.avatar,
  banned: user.banned,
  banExpires: user.banExpires,
  mustChangePassword: user.mustChangePassword,
};

type Viewer = Pick<SessionUser, "id">;
export type ClassRow = typeof classesClasses.$inferSelect;

/** Reload the account so a stale session can't bypass a new ban, role or consent change. */
export async function loadActor(viewer: Viewer, database: Database = db): Promise<SessionUser> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, viewer.id)).limit(1);
  const account = row ? toSessionUser(row) : null;
  if (!account || account.banned || account.mustChangePassword) throw new UserFacingError("Please sign in again to continue.");
  return account;
}

export type ClassAccess = {
  klass: ClassRow;
  /** The acting account, freshly loaded. */
  actor: SessionUser;
  /** `admin` runs every class, `teacher` runs this one, `student` is enrolled, null is neither. */
  role: "admin" | "teacher" | "student" | null;
  /** May run the class: roster, sessions, materials, assignments, grades, updates. */
  canManage: boolean;
};

/** The class and what the viewer may do in it, or null when there is no such class. */
export async function getClassAccess(viewer: Viewer, classId: string, database: Database = db): Promise<ClassAccess | null> {
  const actor = await loadActor(viewer, database);
  const [row] = await database
    .select({ klass: classesClasses, memberRole: classesMembers.role })
    .from(classesClasses)
    .leftJoin(classesMembers, and(eq(classesMembers.classId, classesClasses.id), eq(classesMembers.userId, actor.id)))
    .where(eq(classesClasses.id, classId))
    .limit(1);
  if (!row) return null;
  // A teacher who lost the permission (role change) keeps no access to the class's private records.
  const teaches = row.memberRole === "teacher" && can(actor, "classes.manage");
  // Nor does a student whose account became a guest. The enrollment stays, so changing the role back restores the class.
  const studies = row.memberRole === "student" && can(actor, "rewards.earn");
  const role = can(actor, "classes.manage_all") ? "admin" : teaches ? "teacher" : studies ? "student" : null;
  return { klass: row.klass, actor, role, canManage: role === "admin" || role === "teacher" };
}

const NO_CLASS = "That class isn't available.";

/**
 * The class for someone who runs it. Throws a friendly error otherwise. Pass `writesText` for anything students
 * will read (titles, plans, feedback, updates): that also needs posting permission.
 */
export async function requireClassManager(
  viewer: Viewer,
  classId: string,
  database: Database = db,
  opts: { writesText?: boolean } = {},
): Promise<ClassAccess> {
  const access = await getClassAccess(viewer, classId, database);
  if (!access || (!access.canManage && access.role !== "student")) throw new UserFacingError(NO_CLASS);
  if (!access.canManage) throw new UserFacingError("Only this class's teachers can do that.");
  if (opts.writesText) assertCanPost(access.actor);
  return access;
}

/**
 * The class for an enrolled student (never a draft class). Pass `working` for anything that turns in work: the
 * class must be active and the student needs posting permission.
 */
export async function requireClassStudent(
  viewer: Viewer,
  classId: string,
  database: Database = db,
  opts: { working?: boolean } = {},
): Promise<ClassAccess> {
  const access = await getClassAccess(viewer, classId, database);
  if (!access || access.role !== "student" || access.klass.status === "draft") throw new UserFacingError(NO_CLASS);
  if (opts.working) {
    if (access.klass.status !== "active") throw new UserFacingError("This class has ended, so work can't be turned in anymore.");
    assertCanPost(access.actor);
  }
  return access;
}

/** May this account create classes? (They become its teacher.) */
export function assertCanCreateClasses(actor: SessionUser): void {
  if (!can(actor, "classes.manage")) throw new UserFacingError("Only club leaders and the advisor can create classes.");
  assertCanPost(actor);
}

/** Active accounts enrolled as students (notifications, rosters). */
export async function activeStudentIds(classId: string, database: Database = db): Promise<string[]> {
  const rows = await database
    .select({ id: user.id })
    .from(classesMembers)
    .innerJoin(user, eq(user.id, classesMembers.userId))
    .where(
      and(
        eq(classesMembers.classId, classId),
        eq(classesMembers.role, "student"),
        eq(user.banned, false),
        inArray(user.role, [...rolesWith("rewards.earn")]),
      ),
    );
  return rows.map((row) => row.id);
}

/** Active teachers of a class (notifications about turned-in work). */
export async function activeTeacherIds(classId: string, database: Database = db): Promise<string[]> {
  const rows = await database
    .select({ id: user.id })
    .from(classesMembers)
    .innerJoin(user, eq(user.id, classesMembers.userId))
    .where(
      and(
        eq(classesMembers.classId, classId),
        eq(classesMembers.role, "teacher"),
        eq(user.banned, false),
        inArray(user.role, [...rolesWith("classes.manage")]),
      ),
    );
  return rows.map((row) => row.id);
}
