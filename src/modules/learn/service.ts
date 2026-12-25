import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db as defaultDb, type Database } from "@/db";
import { user } from "@/db/schema/auth";
import { isUniqueViolation } from "@/db/errors";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import type { BadgeId } from "@/lib/badges/catalog";
import { award, REWARDS } from "@/lib/economy";
import { assertCanPost, checkText, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { assertSameVersion, contentVersion } from "@/lib/moderation/version";
import {
  assertCanChangePublicText, assertCanListCourses, assertCanPublishCourse, assertCourseManager, assertLearner, canListCourses,
  isOnPublicWebsite, lockLearner,
} from "./access";
import { finishCourseIfDone } from "./completion";
import { gradeChecks } from "./grading";
import { learnCourseCompletions, learnCourses, learnLessons, learnProgress } from "./schema";
import type { CompletionResult, LessonCompletion, PublicationStatus } from "./types";
import {
  completionInputSchema, courseInputSchema, idSchema, lessonInputSchema, statusSchema,
  type CourseInput, type LessonInput,
} from "./validation";

type Options = { db?: Database };
/** `version`: what the advisor had on screen (`EditorVersion`). Text that changed since then doesn't go on the public website unread. */
type ReleaseOptions = Options & { version?: string };
type Course = typeof learnCourses.$inferSelect;
type Lesson = typeof learnLessons.$inferSelect;

function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserFacingError(result.error.issues[0]?.message ?? "Please check your entries.");
  return result.data;
}

async function checkManagerAccount(viewer: SessionUser, db: Database) {
  assertCourseManager(viewer);
  assertCanPost(viewer);
  const [account] = await db.select({ id: user.id, role: user.role, banned: user.banned, consentStatus: user.consentStatus })
    .from(user).where(eq(user.id, viewer.id)).for("share");
  if (!can(account, "courses.manage")) throw new UserFacingError("Only course managers can make this change.");
  assertCanPost(account);
  return account;
}

function assertSafeText(kind: "course" | "lesson", parts: string[]) {
  const result = checkText(parts.join("\n"));
  if (!result.ok) {
    const flags = result.flags.map((flag) => TEXT_FLAG_LABELS[flag]).join(", ");
    throw new UserFacingError(
      `This ${kind} contains flagged text (${flags}). Remove inappropriate language or personal contact details before saving or publishing. Course content cannot be sent to a moderation queue.`,
    );
  }
}

function assertSafeCourse(course: CourseInput) {
  assertSafeText("course", [
    course.slug, course.title, course.summary, course.description,
    ...course.sources.flatMap((source) => [source.title, source.url]),
  ]);
}

function assertSafeLesson(lesson: LessonInput) {
  assertSafeText("lesson", [
    lesson.slug, lesson.title, lesson.summary, lesson.body,
    ...lesson.checks.flatMap((check) => [check.id, check.prompt, ...check.choices, check.explanation]),
  ]);
}

async function lockCourse(db: Database, courseId: string) {
  const [course] = await db.select().from(learnCourses).where(eq(learnCourses.id, courseId)).for("update");
  if (!course) throw new UserFacingError("That course could not be found.");
  return course;
}

/** The published lessons in reading order. The first one is what visitors can read in full. */
async function publishedLessons(db: Database, courseId: string) {
  return db.select().from(learnLessons).where(and(eq(learnLessons.courseId, courseId), eq(learnLessons.status, "published")))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
}

/** Fingerprint of everything the course form edits. The public switch and publishing don't change it. */
export const courseTextVersion = (course: Course): string =>
  contentVersion(...courseInputSchema.keyof().options.map((field) => JSON.stringify(course[field])));

/** What the public website would show of a course: `<its own text>.<its published lessons>` (`EditorVersion` relies on the dot). */
export function courseVersion(course: Course, lessons: Pick<Lesson, "id" | "status" | "revision">[]): string {
  const shown = lessons.filter((lesson) => lesson.status === "published").map(lessonVersion);
  return `${courseTextVersion(course)}.${contentVersion(...shown.sort())}`;
}

/** Every edit of a lesson is a new revision. */
export const lessonVersion = (lesson: Pick<Lesson, "id" | "revision">): string => `${lesson.id}:${lesson.revision}`;

async function saveListing(tx: Database, actorId: string, course: Course, listed: boolean) {
  const [saved] = await tx.update(learnCourses).set({ publicListed: listed, updatedAt: new Date() })
    .where(eq(learnCourses.id, course.id)).returning();
  await audit(actorId, listed ? "learn.course_listed" : "learn.course_unlisted",
    { targetType: "learn_course", targetId: course.id, meta: { title: course.title } }, { db: tx });
  return saved;
}

async function slugConflict<T>(work: () => Promise<T>, kind: "course" | "lesson"): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const constraint = kind === "course" ? "learn_courses_slug_unique" : "learn_lessons_course_slug_unique";
    if (isUniqueViolation(error, constraint)) throw new UserFacingError(`That ${kind} address is already in use. Choose another one.`);
    throw error;
  }
}

export async function createCourse(viewer: SessionUser, input: unknown, opts: Options = {}) {
  assertCourseManager(viewer);
  const data = parse(courseInputSchema, input);
  return slugConflict(() => (opts.db ?? defaultDb).transaction(async (tx) => {
    await checkManagerAccount(viewer, tx);
    assertSafeCourse(data);
    const [course] = await tx.insert(learnCourses).values({ ...data, createdBy: viewer.id }).returning();
    await audit(viewer.id, "learn.course_created", { targetType: "learn_course", targetId: course.id, meta: { title: course.title } }, { db: tx });
    return course;
  }), "course");
}

export async function updateCourse(viewer: SessionUser, courseId: string, input: unknown, opts: Options = {}) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  const data = parse(courseInputSchema, input);
  return slugConflict(() => (opts.db ?? defaultDb).transaction(async (tx) => {
    const account = await checkManagerAccount(viewer, tx);
    assertCanChangePublicText(account, await lockCourse(tx, courseId));
    assertSafeCourse(data);
    const [course] = await tx.update(learnCourses).set({ ...data, updatedAt: new Date() })
      .where(eq(learnCourses.id, courseId)).returning();
    await audit(viewer.id, "learn.course_updated", { targetType: "learn_course", targetId: course.id, meta: { title: course.title } }, { db: tx });
    return course;
  }), "course");
}

/** Taking a course down is always possible. Publishing one that is set to be public is the advisor's decision. */
export async function setCoursePublication(viewer: SessionUser, courseId: string, status: PublicationStatus, opts: ReleaseOptions = {}) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  parse(statusSchema, status);
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    const account = await checkManagerAccount(viewer, tx);
    const course = await lockCourse(tx, courseId);
    if (status === "published") {
      assertCanPublishCourse(account, course);
      assertSafeCourse(parse(courseInputSchema, course));
      const lessons = await publishedLessons(tx, courseId);
      if (!lessons.length) throw new UserFacingError("Publish at least one lesson before publishing this course.");
      for (const lesson of lessons) assertSafeLesson(parse(lessonInputSchema, lesson));
      if (course.publicListed) assertSameVersion(opts.version, courseVersion(course, lessons));
    }
    if (course.status === status) return course;
    const [saved] = await tx.update(learnCourses).set({ status, updatedAt: new Date() })
      .where(eq(learnCourses.id, courseId)).returning();
    await audit(viewer.id, status === "published" ? "learn.course_published" : "learn.course_unpublished",
      { targetType: "learn_course", targetId: courseId }, { db: tx });
    return saved;
  });
}

/**
 * Put a course on the public website or take it off. That is the advisor's decision, apart from publishing the course
 * for members. On a draft it takes effect once the course is published.
 */
export async function setCourseListed(viewer: SessionUser, courseId: string, listed: boolean, opts: ReleaseOptions = {}) {
  assertCourseManager(viewer);
  assertCanListCourses(viewer);
  parse(idSchema, courseId);
  parse(z.boolean(), listed);
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    assertCanListCourses(await checkManagerAccount(viewer, tx));
    const course = await lockCourse(tx, courseId);
    if (course.publicListed === listed) return course;
    if (listed) assertSameVersion(opts.version, courseVersion(course, await publishedLessons(tx, courseId)));
    return saveListing(tx, viewer.id, course, listed);
  });
}

/** New lessons are drafts, so leaders can add them to public courses too. */
export async function createLesson(viewer: SessionUser, courseId: string, input: unknown, opts: Options = {}) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  const data = parse(lessonInputSchema, input);
  return slugConflict(() => (opts.db ?? defaultDb).transaction(async (tx) => {
    await checkManagerAccount(viewer, tx);
    await lockCourse(tx, courseId);
    assertSafeLesson(data);
    const [lesson] = await tx.insert(learnLessons).values({ ...data, courseId }).returning();
    await audit(viewer.id, "learn.lesson_created",
      { targetType: "learn_lesson", targetId: lesson.id, meta: { courseId, title: lesson.title } }, { db: tx });
    return lesson;
  }), "lesson");
}

export async function updateLesson(viewer: SessionUser, courseId: string, lessonId: string, input: unknown, opts: Options = {}) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  parse(idSchema, lessonId);
  const data = parse(lessonInputSchema, input);
  return slugConflict(() => (opts.db ?? defaultDb).transaction(async (tx) => {
    const account = await checkManagerAccount(viewer, tx);
    const course = await lockCourse(tx, courseId);
    const [current] = await tx.select({ status: learnLessons.status }).from(learnLessons)
      .where(and(eq(learnLessons.id, lessonId), eq(learnLessons.courseId, courseId)));
    if (current?.status === "published") assertCanChangePublicText(account, course);
    assertSafeLesson(data);
    const [lesson] = await tx.update(learnLessons)
      .set({ ...data, revision: sql`${learnLessons.revision} + 1`, updatedAt: new Date() })
      .where(and(eq(learnLessons.id, lessonId), eq(learnLessons.courseId, courseId))).returning();
    if (!lesson) throw new UserFacingError("That lesson could not be found in this course.");
    await audit(viewer.id, "learn.lesson_updated",
      { targetType: "learn_lesson", targetId: lesson.id, meta: { courseId, revision: lesson.revision } }, { db: tx });
    return lesson;
  }), "lesson");
}

/**
 * Taking a lesson down is always possible. Without the first lesson, though, visitors could read all of the next one,
 * which nobody agreed to. So when a leader takes the first lesson of a public course down, the course also leaves the
 * public website (`leftWebsite`) until the advisor puts it back.
 *
 * Returns the lesson with its course, which decides who sees it now.
 */
export async function setLessonPublication(
  viewer: SessionUser, courseId: string, lessonId: string, status: PublicationStatus, opts: ReleaseOptions = {},
) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  parse(idSchema, lessonId);
  parse(statusSchema, status);
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    const account = await checkManagerAccount(viewer, tx);
    let course = await lockCourse(tx, courseId);
    const [lesson] = await tx.select().from(learnLessons)
      .where(and(eq(learnLessons.id, lessonId), eq(learnLessons.courseId, courseId)));
    if (!lesson) throw new UserFacingError("That lesson could not be found in this course.");
    if (status === "published") {
      assertCanChangePublicText(account, course);
      assertSafeCourse(parse(courseInputSchema, course));
      assertSafeLesson(parse(lessonInputSchema, lesson));
    }
    let leftWebsite = false;
    if (lesson.status === status) return { ...lesson, course, leftWebsite };
    if (status === "published" && isOnPublicWebsite(course)) assertSameVersion(opts.version, lessonVersion(lesson));
    if (status === "draft" && course.status === "published") {
      const published = await publishedLessons(tx, courseId);
      if (published.length <= 1) throw new UserFacingError("This is the only published lesson, and a course can't be empty. Open the course and choose “Move course to draft” instead.");
      leftWebsite = isOnPublicWebsite(course) && published[0].id === lessonId && !canListCourses(account);
      if (leftWebsite) course = await saveListing(tx, viewer.id, course, false);
    }
    const [saved] = await tx.update(learnLessons).set({ status, updatedAt: new Date() })
      .where(eq(learnLessons.id, lessonId)).returning();
    await audit(viewer.id, status === "published" ? "learn.lesson_published" : "learn.lesson_unpublished",
      { targetType: "learn_lesson", targetId: lessonId, meta: { courseId } }, { db: tx });
    return { ...saved, course, leftWebsite };
  });
}

export function completionSnapshot(progress: typeof learnProgress.$inferSelect): LessonCompletion {
  return {
    lessonId: progress.lessonId,
    revision: progress.lessonRevision,
    correct: progress.correct,
    total: progress.total,
    completedAt: progress.completedAt.toISOString(),
    feedback: progress.feedback,
  };
}

export async function completeLesson(viewer: SessionUser, input: unknown, opts: Options = {}): Promise<CompletionResult> {
  assertLearner(viewer);
  const data = parse(completionInputSchema, input);
  if (data.account !== viewer.id) {
    throw new UserFacingError("This page was opened with another account, so nothing was saved. Reload it to see your own progress, or sign in with that account in another tab and try again.");
  }
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    await lockLearner(tx, viewer.id);
    const [location] = await tx.select({ courseId: learnLessons.courseId }).from(learnLessons)
      .where(eq(learnLessons.id, data.lessonId));
    if (!location) throw new UserFacingError("That lesson is not available.");

    // Editors always lock the course before changing lessons. Hold a shared lock for a consistent curriculum.
    const [course] = await tx.select().from(learnCourses).where(eq(learnCourses.id, location.courseId)).for("share");
    const [lesson] = await tx.select().from(learnLessons).where(eq(learnLessons.id, data.lessonId));
    if (!course || !lesson || course.status !== "published" || lesson.status !== "published") {
      throw new UserFacingError("That lesson is not available. Draft previews cannot be completed.");
    }
    const [existing] = await tx.select().from(learnProgress)
      .where(and(eq(learnProgress.userId, viewer.id), eq(learnProgress.lessonId, lesson.id)));
    const [courseMilestone] = await tx.select({ id: learnCourseCompletions.id }).from(learnCourseCompletions)
      .where(and(eq(learnCourseCompletions.userId, viewer.id), eq(learnCourseCompletions.courseId, course.id)));
    if (existing) {
      gradeChecks(existing.feedback, data.answers);
      return {
        completion: completionSnapshot(existing), alreadyCompleted: true,
        courseCompleted: !!courseMilestone, courseJustCompleted: false, rewards: { xp: 0, coins: 0 }, badges: [],
      };
    }
    if (data.revision !== lesson.revision) {
      throw new UserFacingError("This lesson was updated while you were reading. Refresh the page before answering the checks.");
    }
    const canonical = parse(lessonInputSchema, lesson);
    const graded = gradeChecks(canonical.checks, data.answers);
    const [progress] = await tx.insert(learnProgress).values({
      userId: viewer.id, lessonId: lesson.id, lessonRevision: lesson.revision, ...graded,
    }).returning();
    const lessonReward = await award(viewer.id, REWARDS.lesson_complete, "lesson_complete",
      { db: tx, once: true, refType: "lesson", refId: lesson.id });
    const badges: BadgeId[] = [];
    if (await awardBadge(viewer.id, "first-lesson", { db: tx })) badges.push("first-lesson");

    const finish = courseMilestone ? null : await finishCourseIfDone(tx, viewer.id, course);
    const courseJustCompleted = !!finish?.justCompleted;
    return {
      completion: completionSnapshot(progress), alreadyCompleted: false,
      courseCompleted: !!courseMilestone || courseJustCompleted, courseJustCompleted,
      rewards: { xp: lessonReward.xp + (finish?.rewards.xp ?? 0), coins: lessonReward.coins + (finish?.rewards.coins ?? 0) },
      badges: [...badges, ...(finish?.badges ?? [])],
    };
  });
}
