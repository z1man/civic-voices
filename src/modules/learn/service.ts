import "server-only";
import { and, asc, count, eq, sql } from "drizzle-orm";
import type { z } from "zod";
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
import { assertCourseManager, assertLearner } from "./access";
import { gradeChecks } from "./grading";
import { learnCourseCompletions, learnCourses, learnLessons, learnProgress } from "./schema";
import type { CompletionResult, LessonCompletion, PublicationStatus } from "./types";
import {
  completionInputSchema, courseInputSchema, idSchema, lessonInputSchema, statusSchema,
  type CourseInput, type LessonInput,
} from "./validation";

type Options = { db?: Database };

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

async function slugConflict<T>(work: () => Promise<T>, kind: "course" | "lesson"): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const constraint = kind === "course" ? "learn_courses_slug_unique" : "learn_lessons_course_slug_unique";
    if (isUniqueViolation(error, constraint)) throw new UserFacingError(`That ${kind} URL is already in use. Choose another slug.`);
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
    await checkManagerAccount(viewer, tx);
    await lockCourse(tx, courseId);
    assertSafeCourse(data);
    const [course] = await tx.update(learnCourses).set({ ...data, updatedAt: new Date() })
      .where(eq(learnCourses.id, courseId)).returning();
    await audit(viewer.id, "learn.course_updated", { targetType: "learn_course", targetId: course.id, meta: { title: course.title } }, { db: tx });
    return course;
  }), "course");
}

export async function setCoursePublication(viewer: SessionUser, courseId: string, status: PublicationStatus, opts: Options = {}) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  parse(statusSchema, status);
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    await checkManagerAccount(viewer, tx);
    const course = await lockCourse(tx, courseId);
    if (status === "published") {
      assertSafeCourse(parse(courseInputSchema, course));
      const lessons = await tx.select().from(learnLessons)
        .where(and(eq(learnLessons.courseId, courseId), eq(learnLessons.status, "published")));
      if (!lessons.length) throw new UserFacingError("Publish at least one lesson before publishing this course.");
      for (const lesson of lessons) assertSafeLesson(parse(lessonInputSchema, lesson));
    }
    if (course.status === status) return course;
    const [saved] = await tx.update(learnCourses).set({ status, updatedAt: new Date() })
      .where(eq(learnCourses.id, courseId)).returning();
    await audit(viewer.id, status === "published" ? "learn.course_published" : "learn.course_unpublished",
      { targetType: "learn_course", targetId: courseId }, { db: tx });
    return saved;
  });
}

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
    await checkManagerAccount(viewer, tx);
    await lockCourse(tx, courseId);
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

export async function setLessonPublication(
  viewer: SessionUser, courseId: string, lessonId: string, status: PublicationStatus, opts: Options = {},
) {
  assertCourseManager(viewer);
  parse(idSchema, courseId);
  parse(idSchema, lessonId);
  parse(statusSchema, status);
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    await checkManagerAccount(viewer, tx);
    const course = await lockCourse(tx, courseId);
    const [lesson] = await tx.select().from(learnLessons)
      .where(and(eq(learnLessons.id, lessonId), eq(learnLessons.courseId, courseId)));
    if (!lesson) throw new UserFacingError("That lesson could not be found in this course.");
    if (status === "published") {
      assertSafeCourse(parse(courseInputSchema, course));
      assertSafeLesson(parse(lessonInputSchema, lesson));
    }
    if (lesson.status === status) return lesson;
    if (status === "draft" && course.status === "published") {
      const [published] = await tx.select({ total: count() }).from(learnLessons)
        .where(and(eq(learnLessons.courseId, courseId), eq(learnLessons.status, "published")));
      if (published.total <= 1) throw new UserFacingError("Unpublish the course before hiding its last published lesson.");
    }
    const [saved] = await tx.update(learnLessons).set({ status, updatedAt: new Date() })
      .where(eq(learnLessons.id, lessonId)).returning();
    await audit(viewer.id, status === "published" ? "learn.lesson_published" : "learn.lesson_unpublished",
      { targetType: "learn_lesson", targetId: lessonId, meta: { courseId } }, { db: tx });
    return saved;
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
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    // Serialize this learner's completions (including the third-course badge) without blocking FK key-share locks.
    const [account] = await tx.select({ role: user.role, banned: user.banned, consentStatus: user.consentStatus })
      .from(user).where(eq(user.id, viewer.id)).for("no key update");
    if (!can(account, "learn.use")) throw new UserFacingError("You don't have access to learning right now.");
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

    const publishedLessons = await tx.select({ id: learnLessons.id, progressId: learnProgress.id })
      .from(learnLessons).leftJoin(learnProgress,
        and(eq(learnProgress.lessonId, learnLessons.id), eq(learnProgress.userId, viewer.id)))
      .where(and(eq(learnLessons.courseId, course.id), eq(learnLessons.status, "published")))
      .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
    const allDone = publishedLessons.length > 0 && publishedLessons.every((item) => item.progressId !== null);
    let courseJustCompleted = false;
    const rewards = { xp: lessonReward.xp, coins: lessonReward.coins };
    if (allDone && !courseMilestone) {
      const milestones = await tx.insert(learnCourseCompletions)
        .values({ userId: viewer.id, courseId: course.id, lessonIds: publishedLessons.map((item) => item.id) })
        .onConflictDoNothing({ target: [learnCourseCompletions.userId, learnCourseCompletions.courseId] })
        .returning({ id: learnCourseCompletions.id });
      courseJustCompleted = milestones.length > 0;
      if (courseJustCompleted) {
        const reward = await award(viewer.id, REWARDS.course_complete, "course_complete",
          { db: tx, once: true, refType: "course", refId: course.id });
        rewards.xp += reward.xp;
        rewards.coins += reward.coins;
        if (await awardBadge(viewer.id, "course-complete", { db: tx })) badges.push("course-complete");
        const [finished] = await tx.select({ total: count() }).from(learnCourseCompletions)
          .where(eq(learnCourseCompletions.userId, viewer.id));
        if (finished.total >= 3 && await awardBadge(viewer.id, "three-courses", { db: tx })) badges.push("three-courses");
      }
    }
    return {
      completion: completionSnapshot(progress), alreadyCompleted: false,
      courseCompleted: !!courseMilestone || courseJustCompleted, courseJustCompleted, rewards, badges,
    };
  });
}
