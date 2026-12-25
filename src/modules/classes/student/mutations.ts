import "server-only";
import { and, count, eq, inArray, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { notifications, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can, rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge, type BadgeId } from "@/lib/badges";
import { shortCodeHelp } from "@/lib/codes";
import { award, REWARDS } from "@/lib/economy";
import { checkText } from "@/lib/moderation";
import { notifyMany } from "@/lib/notifications";
import { checkRateLimit, recordRateLimitHit } from "@/lib/rate-limit";
import { activeTeacherIds, loadActor, requireClassStudent, type ClassRow } from "../access";
import { classesAssignments, classesClasses, classesMembers, classesSubmissions } from "../schema";
import { joinGate, submissionGate, toJoinCode } from "../service";
import { loadClassPreview, type ClassPreview } from "./queries";
import { countsAsLate, gradeHref, isRevising, takeBackGate, takeBackStatus, workVersion } from "./service";
import { classRefSchema, workRefSchema, workSchema } from "./validation";

/**
 * What students can do: join and leave classes, write drafts, turn work in and take it back. Every function
 * validates its input, reloads the account and authorizes inside the transaction that writes. Server Actions
 * (`actions.ts`) add rate limits and revalidation; DB tests call these directly.
 */

type Viewer = Pick<SessionUser, "id">;
type Opts = { now?: Date };

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

// ---------------------------------------------------------------------------------------------
// Joining
// ---------------------------------------------------------------------------------------------

/** Wrong codes per account. */
export const CODE_ATTEMPTS = { limit: 10, windowSec: 10 * 60 } as const;

const enterCode = (input: unknown) => shortCodeHelp(input, "your teacher");
/** The same answer for a code nobody uses and for a class that doesn't take it. */
const WRONG_CODE = "That code doesn't match a class you can join. Check it with your teacher and try again.";
const NOT_OPEN = "That class isn't available.";

function tooManyCodes(retryAfterSec: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `That's a lot of tries. Wait ${minutes} ${minutes === 1 ? "minute" : "minutes"}, then check the code with your teacher.`;
}

/** Members, leaders and alumni can study in a class. The advisor already runs every class. */
async function requireLearner(viewer: Viewer, database: Database = db): Promise<SessionUser> {
  const actor = await loadActor(viewer, database);
  if (!can(actor, "rewards.earn")) throw new UserFacingError("Guests can look around, but classes are for club members.");
  if (can(actor, "classes.manage_all")) throw new UserFacingError("You run every class as the advisor, so there's no need to join one.");
  return actor;
}

type CodeLookup = { status: "found"; klass: ClassRow } | { status: "unknown" } | { status: "limited"; retryAfterSec: number };

/**
 * The class that takes this code. Only wrong codes count toward the limit. Locking the account row makes one
 * person's attempts run one after another, so sending many at once doesn't buy extra guesses.
 */
async function lookUpCode(actor: Viewer, code: string): Promise<CodeLookup> {
  const key = `classes:join-code:${actor.id}`;
  return db.transaction(async (tx): Promise<CodeLookup> => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, actor.id)).for("no key update");
    const limit = await checkRateLimit(key, CODE_ATTEMPTS, { db: tx });
    if (!limit.ok) return { status: "limited", retryAfterSec: limit.retryAfterSec };
    const [klass] = await tx
      .select()
      .from(classesClasses)
      .where(and(eq(classesClasses.joinCode, code), eq(classesClasses.status, "active"), ne(classesClasses.enrollment, "closed")))
      .limit(1);
    if (klass) return { status: "found", klass };
    await recordRateLimitHit(key, CODE_ATTEMPTS, { db: tx });
    return { status: "unknown" };
  });
}

export type JoinPreview =
  | { status: "found"; preview: ClassPreview; member: "student" | "teacher" | null }
  /** Not a usable code, too many tries, or an account that can't join: show the message, nothing about any class. */
  | { status: "refused"; reason: string };

/** The class behind a code, shown before joining. */
export async function previewClassByCode(viewer: Viewer, input: unknown): Promise<JoinPreview> {
  try {
    const actor = await requireLearner(viewer);
    const code = toJoinCode(input);
    if (!code) return { status: "refused", reason: enterCode(input) };
    const found = await lookUpCode(actor, code);
    if (found.status === "limited") return { status: "refused", reason: tooManyCodes(found.retryAfterSec) };
    if (found.status === "unknown") return { status: "refused", reason: WRONG_CODE };
    const [preview, membership] = await Promise.all([loadClassPreview(found.klass), findMembership(db, found.klass.id, actor)]);
    return { status: "found", preview, member: membership };
  } catch (error) {
    if (error instanceof UserFacingError) return { status: "refused", reason: error.message };
    throw error;
  }
}

/** What the account is in this class. Teachers who lost the permission count as outsiders, like in `getClassAccess`. */
async function findMembership(database: Database, classId: string, actor: SessionUser): Promise<"student" | "teacher" | null> {
  const [row] = await database
    .select({ role: classesMembers.role })
    .from(classesMembers)
    .where(and(eq(classesMembers.classId, classId), eq(classesMembers.userId, actor.id)))
    .limit(1);
  if (row?.role === "teacher") return can(actor, "classes.manage") ? "teacher" : null;
  return row?.role ?? null;
}

export type JoinResult = {
  classId: string;
  title: string;
  /** False when the account was already in the class. */
  joined: boolean;
};

/** Join with the code a teacher shared. */
export async function joinClassWithCode(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<JoinResult> {
  const actor = await requireLearner(viewer);
  const code = toJoinCode(input);
  if (!code) throw new UserFacingError(enterCode(input));
  const found = await lookUpCode(actor, code);
  if (found.status === "limited") throw new UserFacingError(tooManyCodes(found.retryAfterSec));
  if (found.status === "unknown") throw new UserFacingError(WRONG_CODE);
  return enroll(viewer, found.klass.id, code, opts);
}

/** Join a class that is open to every member. */
export async function joinOpenClass(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<JoinResult> {
  const { classId } = validated(classRefSchema, input);
  return enroll(viewer, classId, null, opts);
}

async function enroll(viewer: Viewer, classId: string, code: string | null, { now = new Date() }: Opts): Promise<JoinResult> {
  return db.transaction(async (tx) => {
    const actor = await requireLearner(viewer, tx);
    // Joins of one class run one after another, so the size limit is exact.
    const [klass] = await tx.select().from(classesClasses).where(eq(classesClasses.id, classId)).for("update");
    const membership = klass ? await findMembership(tx, klass.id, actor) : null;
    if (klass && membership && klass.status !== "draft") return { classId: klass.id, title: klass.title, joined: false };

    const takes = code ? klass?.joinCode === code && klass.enrollment !== "closed" : klass?.enrollment === "open";
    if (!klass || klass.status !== "active" || !takes) throw new UserFacingError(code ? WRONG_CODE : NOT_OPEN);
    const [students] = await tx
      .select({ n: count() })
      .from(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.role, "student")));
    const gate = joinGate(klass, Number(students?.n ?? 0));
    if (!gate.ok) throw new UserFacingError(gate.reason);

    await tx
      .insert(classesMembers)
      .values({ classId: klass.id, userId: actor.id, role: "student", joinedAt: now })
      // The leftover row of a teacher who lost the leader role.
      .onConflictDoUpdate({ target: [classesMembers.classId, classesMembers.userId], set: { role: "student", joinedAt: now } });
    await audit(
      actor.id,
      "class.joined",
      { targetType: "class", targetId: klass.id, meta: { title: klass.title, via: code ? "code" : "open" } },
      { db: tx },
    );
    return { classId: klass.id, title: klass.title, joined: true };
  });
}

/** Leave a running class. Work and attendance stay with the class and come back on rejoining. */
export async function leaveClass(viewer: Viewer, input: unknown): Promise<{ classId: string; title: string }> {
  const { classId } = validated(classRefSchema, input);
  return db.transaction(async (tx) => {
    const { actor, klass } = await requireClassStudent(viewer, classId, tx);
    if (klass.status === "archived") throw new UserFacingError("This class has ended. It stays with your past classes so you can look back.");
    await tx
      .delete(classesMembers)
      .where(and(eq(classesMembers.classId, klass.id), eq(classesMembers.userId, actor.id), eq(classesMembers.role, "student")));
    await audit(actor.id, "class.left", { targetType: "class", targetId: klass.id, meta: { title: klass.title } }, { db: tx });
    return { classId: klass.id, title: klass.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------------------------

type AssignmentRow = typeof classesAssignments.$inferSelect;
type SubmissionRow = typeof classesSubmissions.$inferSelect;

const OTHER_ACCOUNT = "Someone else is signed in on this device now, so nothing was changed. Sign in with your own account and try again.";

/**
 * The assignment and this student's row, both locked. The row is created first when it is missing, so two devices
 * saving for the first time end up on the same one; `existing` is null then, and a refused change rolls it back.
 */
async function lockWork(
  tx: Database,
  viewer: Viewer,
  ref: { classId: string; assignmentId: string; account: string },
  now: Date,
): Promise<{ actor: SessionUser; klass: ClassRow; assignment: AssignmentRow; row: SubmissionRow; existing: SubmissionRow | null }> {
  if (ref.account !== viewer.id) throw new UserFacingError(OTHER_ACCOUNT);
  const { actor, klass } = await requireClassStudent(viewer, ref.classId, tx, { working: true });
  const [assignment] = await tx
    .select()
    .from(classesAssignments)
    .where(and(eq(classesAssignments.id, ref.assignmentId), eq(classesAssignments.classId, klass.id), ne(classesAssignments.status, "draft")))
    .for("share");
  if (!assignment) throw new UserFacingError("That assignment isn't available anymore.");
  const created = await tx
    .insert(classesSubmissions)
    .values({ assignmentId: assignment.id, userId: actor.id, createdAt: now, updatedAt: now })
    .onConflictDoNothing({ target: [classesSubmissions.assignmentId, classesSubmissions.userId] })
    .returning({ id: classesSubmissions.id });
  const [row] = await tx
    .select()
    .from(classesSubmissions)
    .where(and(eq(classesSubmissions.assignmentId, assignment.id), eq(classesSubmissions.userId, actor.id)))
    .for("update");
  return { actor, klass, assignment, row, existing: created.length ? null : row };
}

type Work = { body: string; linkUrl: string | null };

/** Nothing was changed: other text is stored than the one this edit builds on, and the student has to choose. */
export type Conflict = { status: "conflict"; stored: Work & { version: string; savedAt: string } };

/**
 * Newer work from another tab or device, which must not be replaced unseen. Repeating a save is fine, also one whose
 * answer got lost, and so is writing where nothing is stored.
 */
function findConflict(stored: SubmissionRow | null, incoming: Work, basedOn: readonly string[]): Conflict | null {
  if (!stored || (!stored.body.trim() && !stored.linkUrl)) return null;
  const version = workVersion(stored);
  if (basedOn.includes(version) || version === workVersion(incoming)) return null;
  return { status: "conflict", stored: { body: stored.body, linkUrl: stored.linkUrl, version, savedAt: stored.updatedAt.toISOString() } };
}

export type SavedDraft = {
  status: "saved";
  version: string;
  savedAt: string;
  /** The first save of a draft or a revision, or a draft that was emptied: pages show another state now. */
  stateChanged: boolean;
};

/** Autosave. Only replaces text the edit builds on. */
export async function saveDraft(viewer: Viewer, input: unknown, { now = new Date() }: Opts = {}): Promise<SavedDraft | Conflict> {
  const data = validated(workSchema, input);
  return db.transaction(async (tx): Promise<SavedDraft | Conflict> => {
    const { assignment, row, existing } = await lockWork(tx, viewer, data, now);
    const gate = submissionGate(assignment, existing, now);
    if (!gate.ok) throw new UserFacingError(gate.reason);

    const work = { body: data.body, linkUrl: data.linkUrl };
    const conflict = findConflict(existing, work, data.basedOn);
    if (conflict) return conflict;

    const version = workVersion(work);
    // An emptied draft that was never turned in isn't a draft: the assignment goes back to "To do".
    if (row.attempt === 0 && !work.body.trim() && !work.linkUrl) {
      await tx.delete(classesSubmissions).where(eq(classesSubmissions.id, row.id));
      return { status: "saved", version, savedAt: now.toISOString(), stateChanged: existing !== null };
    }
    if (workVersion(row) === version) return { status: "saved", version, savedAt: row.updatedAt.toISOString(), stateChanged: existing === null };
    await tx
      .update(classesSubmissions)
      .set({ ...work, updatedAt: now })
      .where(eq(classesSubmissions.id, row.id));
    const revisionStarted = !isRevising(row) && isRevising({ ...row, updatedAt: now });
    return { status: "saved", version, savedAt: now.toISOString(), stateChanged: existing === null || revisionStarted };
  });
}

export type TurnedIn = {
  status: "turned_in";
  late: boolean;
  /** 1 for the first version, 2 for the first revision… */
  attempt: number;
  xp: number;
  coins: number;
  badges: BadgeId[];
};

/** Hand the work to the teachers. The first time earns XP and a badge. */
export async function turnInWork(viewer: Viewer, input: unknown, { now = new Date() }: Opts = {}): Promise<TurnedIn | Conflict> {
  const data = validated(workSchema, input);
  if (!data.body.trim() && !data.linkUrl) throw new UserFacingError("Add your work first: write something or paste a link.");
  return db.transaction(async (tx): Promise<TurnedIn | Conflict> => {
    const { actor, klass, assignment, row, existing } = await lockWork(tx, viewer, data, now);
    const gate = submissionGate(assignment, existing, now);
    if (!gate.ok) throw new UserFacingError(gate.reason);
    const work = { body: data.body, linkUrl: data.linkUrl };
    const conflict = findConflict(existing, work, data.basedOn);
    if (conflict) return conflict;

    const late = countsAsLate(assignment, existing, now);
    const attempt = row.attempt + 1;
    await tx
      .update(classesSubmissions)
      .set({
        ...work,
        status: "submitted",
        attempt,
        submittedAt: now,
        late,
        flags: checkText(`${work.body}\n${work.linkUrl ?? ""}`).flags,
        updatedAt: now,
      })
      .where(eq(classesSubmissions.id, row.id));

    const reward = await award(actor.id, REWARDS.assignment_submitted, "assignment_submitted", {
      refType: "assignment",
      refId: assignment.id,
      once: true,
      db: tx,
      now,
    });
    const firstEver = await awardBadge(actor.id, "first-assignment", { db: tx });
    await notifyTeachers(tx, { actor, klass, assignment, attempt, late });
    await audit(
      actor.id,
      "class.work_turned_in",
      { targetType: "class_assignment", targetId: assignment.id, meta: { title: assignment.title, class: klass.title, classId: klass.id, attempt, late } },
      { db: tx },
    );
    return { status: "turned_in", late, attempt, xp: reward.xp, coins: reward.coins, badges: firstEver ? ["first-assignment"] : [] };
  });
}

const TURNED_IN = "class_turned_in";

/** Tell the class's teachers, or the advisor when a class has none. One unread notice per piece of work is enough. */
async function notifyTeachers(
  tx: Database,
  { actor, klass, assignment, attempt, late }: { actor: SessionUser; klass: ClassRow; assignment: AssignmentRow; attempt: number; late: boolean },
): Promise<void> {
  const teachers = await activeTeacherIds(klass.id, tx);
  const recipients = teachers.length
    ? teachers
    : (
        await tx
          .select({ id: user.id })
          .from(user)
          .where(and(inArray(user.role, [...rolesWith("classes.manage_all")]), eq(user.banned, false)))
      ).map((row) => row.id);
  if (recipients.length === 0) return;
  const href = gradeHref(klass.id, assignment.id, actor.id);
  const waiting = await tx
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        inArray(notifications.userId, recipients),
        eq(notifications.type, TURNED_IN),
        eq(notifications.href, href),
        isNull(notifications.readAt),
      ),
    );
  const told = new Set(waiting.map((row) => row.userId));
  await notifyMany(
    recipients.filter((id) => !told.has(id)),
    {
      type: TURNED_IN,
      title: `${actor.displayName} turned in "${assignment.title}"`,
      body: [klass.title, attempt > 1 ? "Revised" : null, late ? "Late" : null].filter(Boolean).join(" · "),
      href,
      emoji: "bookmark-tabs",
    },
    { db: tx },
  );
}

/** Take turned-in work back to change it, as long as the teacher hasn't returned it and it can be turned in again. */
export async function takeBackWork(viewer: Viewer, input: unknown, { now = new Date() }: Opts = {}): Promise<{ status: "draft" | "returned" }> {
  const data = validated(workRefSchema, input);
  return db.transaction(async (tx) => {
    const { actor, klass, assignment, row, existing } = await lockWork(tx, viewer, data, now);
    const gate = takeBackGate(assignment, existing, now);
    if (!gate.ok) throw new UserFacingError(gate.reason);
    const status = takeBackStatus(row);
    await tx.update(classesSubmissions).set({ status, updatedAt: now }).where(eq(classesSubmissions.id, row.id));
    await audit(
      actor.id,
      "class.work_taken_back",
      {
        targetType: "class_assignment",
        targetId: assignment.id,
        meta: { title: assignment.title, class: klass.title, classId: klass.id, attempt: row.attempt },
      },
      { db: tx },
    );
    return { status };
  });
}
