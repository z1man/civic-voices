import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema/auth";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { assertCourseManager, assertLearner } from "./access";
import { weeklyActivity } from "./activity";
import { publicChecks } from "./grading";
import { listNotesOf } from "./notes";
import { learnCourseCompletions, learnCourses, learnLessons, learnProgress } from "./schema";
import { completionSnapshot } from "./service";
import type { ContinueLearning, CourseProgress, LearningProgress, LearningSummary } from "./types";

export { getPublicCourse, getPublicPreview, listPublicCourses } from "./public";
export type { PublicCourse, PublicCourseSummary, PublicPreview } from "./public";
export type { ContinueLearning, LearningProgress, LearningSummary } from "./types";
export type Course = typeof learnCourses.$inferSelect;
export type Lesson = typeof learnLessons.$inferSelect;
export type LessonOutline = Pick<Lesson, "id" | "slug" | "title" | "summary" | "minutes" | "position" | "status"> & {
  completedAt: Date | null;
};
export type CourseOverview = Course & {
  lessons: LessonOutline[];
  completedLessons: number;
  totalLessons: number;
  totalMinutes: number;
};

const outlineSelection = {
  id: learnLessons.id, slug: learnLessons.slug, title: learnLessons.title,
  summary: learnLessons.summary, minutes: learnLessons.minutes,
  position: learnLessons.position, status: learnLessons.status, completedAt: learnProgress.completedAt,
};

async function publishedLibrary(userId: string): Promise<CourseOverview[]> {
  const courses = await db.select().from(learnCourses).where(eq(learnCourses.status, "published"))
    .orderBy(asc(learnCourses.position), asc(learnCourses.slug));
  if (!courses.length) return [];
  const lessons = await db.select({ ...outlineSelection, courseId: learnLessons.courseId })
    .from(learnLessons).innerJoin(learnCourses,
      and(eq(learnCourses.id, learnLessons.courseId), eq(learnCourses.status, "published")))
    .leftJoin(learnProgress, and(eq(learnProgress.lessonId, learnLessons.id), eq(learnProgress.userId, userId)))
    .where(eq(learnLessons.status, "published"))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
  return courses.map((course) => overview(course, lessons.filter((lesson) => lesson.courseId === course.id)));
}

function overview(course: Course, lessons: LessonOutline[]): CourseOverview {
  const published = lessons.filter((lesson) => lesson.status === "published");
  return {
    ...course, lessons,
    completedLessons: published.filter((lesson) => lesson.completedAt !== null).length,
    totalLessons: published.length,
    totalMinutes: published.reduce((sum, lesson) => sum + lesson.minutes, 0),
  };
}

export async function listPublishedCourses(viewer: SessionUser) {
  assertLearner(viewer);
  return publishedLibrary(viewer.id);
}

/** Deduplicated per request, like `getLesson`: a page and its metadata both ask for it. */
export const getCourse = cache(async (viewer: SessionUser, courseSlug: string): Promise<CourseOverview | null> => {
  assertLearner(viewer);
  const staff = can(viewer, "courses.manage");
  const [course] = await db.select().from(learnCourses).where(and(
    eq(learnCourses.slug, courseSlug), staff ? undefined : eq(learnCourses.status, "published"),
  )).limit(1);
  if (!course) return null;
  const lessons = await db.select(outlineSelection).from(learnLessons)
    .leftJoin(learnProgress, and(eq(learnProgress.lessonId, learnLessons.id), eq(learnProgress.userId, viewer.id)))
    .where(and(eq(learnLessons.courseId, course.id), staff ? undefined : eq(learnLessons.status, "published")))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
  return overview(course, lessons);
});

export const getLesson = cache(async (viewer: SessionUser, courseSlug: string, lessonSlug: string) => {
  assertLearner(viewer);
  const course = await getCourse(viewer, courseSlug);
  if (!course) return null;
  const outline = course.lessons.find((lesson) => lesson.slug === lessonSlug);
  if (!outline) return null;
  const staff = can(viewer, "courses.manage");
  const [current] = await db.select({ lesson: learnLessons }).from(learnLessons)
    .innerJoin(learnCourses, eq(learnCourses.id, learnLessons.courseId))
    .where(and(eq(learnLessons.id, outline.id),
      staff ? undefined : and(eq(learnCourses.status, "published"), eq(learnLessons.status, "published"))));
  if (!current) return null;
  const row = current.lesson;
  const [progress] = await db.select().from(learnProgress)
    .where(and(eq(learnProgress.userId, viewer.id), eq(learnProgress.lessonId, row.id)));
  // Never let a canonical check object cross the reader's client-component boundary.
  const { checks, ...lesson } = row;
  return {
    course,
    lesson: { ...lesson, checks: publicChecks(checks) },
    completion: progress ? completionSnapshot(progress) : null,
    preview: course.status !== "published" || lesson.status !== "published",
  };
});

/** When the viewer completed a course and how many lessons it had then, or null if they haven't. */
export async function getCourseCompletion(viewer: SessionUser, courseId: string): Promise<{ completedAt: Date; lessonCount: number } | null> {
  assertLearner(viewer);
  const [row] = await db.select({ completedAt: learnCourseCompletions.completedAt, lessonIds: learnCourseCompletions.lessonIds })
    .from(learnCourseCompletions)
    .where(and(eq(learnCourseCompletions.userId, viewer.id), eq(learnCourseCompletions.courseId, courseId))).limit(1);
  return row ? { completedAt: row.completedAt, lessonCount: row.lessonIds.length } : null;
}

async function canReadLearningFor(userId: string) {
  const [account] = await db.select({ role: user.role, banned: user.banned, consentStatus: user.consentStatus })
    .from(user).where(eq(user.id, userId)).limit(1);
  return can(account, "learn.use");
}

/**
 * Server-only integration API. Pass the authenticated viewer's ID, never a URL/form-supplied ID.
 * No public/profile endpoint exposes this private progress.
 */
export async function getContinueLearning(userId: string): Promise<ContinueLearning | null> {
  if (!await canReadLearningFor(userId)) return null;
  const available = (await publishedLibrary(userId)).filter((course) => course.completedLessons < course.totalLessons);
  const started = available.filter((course) => course.completedLessons > 0);
  const latestActivity = (course: CourseOverview) => Math.max(0, ...course.lessons.map((lesson) => lesson.completedAt?.getTime() ?? 0));
  started.sort((a, b) => latestActivity(b) - latestActivity(a));
  const course = started[0] ?? available[0];
  if (!course) return null;
  const index = course.lessons.findIndex((lesson) => !lesson.completedAt);
  const lesson = course.lessons[index];
  return {
    course: { id: course.id, slug: course.slug, title: course.title, emoji: course.emoji, tone: course.tone },
    lesson: { id: lesson.id, slug: lesson.slug, title: lesson.title, minutes: lesson.minutes, number: index + 1 },
    completedLessons: course.completedLessons, totalLessons: course.totalLessons,
    href: `/learn/${course.slug}/${lesson.slug}`,
    mode: course.completedLessons > 0 ? "continue" : "start",
  };
}

/** Same trusted-caller contract as getContinueLearning; totals cover only the current published library. */
export async function getLearningSummary(userId: string): Promise<LearningSummary> {
  const courses = await canReadLearningFor(userId) ? await publishedLibrary(userId) : [];
  return {
    totalCourses: courses.length,
    completedCourses: courses.filter((course) => course.totalLessons > 0 && course.completedLessons === course.totalLessons).length,
    inProgressCourses: courses.filter((course) => course.completedLessons > 0 && course.completedLessons < course.totalLessons).length,
    totalLessons: courses.reduce((sum, course) => sum + course.totalLessons, 0),
    completedLessons: courses.reduce((sum, course) => sum + course.completedLessons, 0),
  };
}

/**
 * Everything on "My learning". Private: same trusted-caller contract as getContinueLearning. Unlike the summary,
 * the totals keep lessons and courses that staff have hidden since the member finished them.
 */
export async function getLearningProgress(userId: string, now: Date = new Date()): Promise<LearningProgress> {
  const allowed = await canReadLearningFor(userId);
  const [library, lessons, completions, recentNotes] = allowed ? await Promise.all([
    publishedLibrary(userId),
    db.select({ completedAt: learnProgress.completedAt, minutes: learnLessons.minutes }).from(learnProgress)
      .innerJoin(learnLessons, eq(learnLessons.id, learnProgress.lessonId)).where(eq(learnProgress.userId, userId)),
    db.select({
      courseId: learnCourses.id, slug: learnCourses.slug, status: learnCourses.status, courseTitle: learnCourses.title,
      certificateTitle: learnCourseCompletions.certificateTitle, completedAt: learnCourseCompletions.completedAt,
    }).from(learnCourseCompletions).innerJoin(learnCourses, eq(learnCourses.id, learnCourseCompletions.courseId))
      .where(eq(learnCourseCompletions.userId, userId)).orderBy(desc(learnCourseCompletions.completedAt)),
    listNotesOf(userId, { order: "recent", limit: 3 }),
  ]) : [[], [], [], []];

  const started = library.flatMap((course): CourseProgress[] => {
    if (!course.completedLessons) return [];
    const next = course.lessons.find((lesson) => !lesson.completedAt);
    return [{
      id: course.id, slug: course.slug, title: course.title, emoji: course.emoji, tone: course.tone,
      completedLessons: course.completedLessons, totalLessons: course.totalLessons,
      lastActivityAt: new Date(Math.max(...course.lessons.map((lesson) => lesson.completedAt?.getTime() ?? 0))),
      next: next ? { title: next.title, href: `/learn/${course.slug}/${next.slug}` } : null,
    }];
  }).sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
  // A hidden course's current title may be an unpublished edit, so only the printed title counts there.
  const certificates = completions.flatMap((row) => {
    const title = row.certificateTitle ?? (row.status === "published" ? row.courseTitle : null);
    return title ? [{ courseId: row.courseId, title, completedAt: row.completedAt, href: `/learn/${row.slug}/certificate` }] : [];
  });
  return {
    totals: {
      lessons: lessons.length, minutes: lessons.reduce((sum, lesson) => sum + lesson.minutes, 0),
      courses: completions.length, certificates: certificates.length,
    },
    courses: started, coursesLeft: library.length - started.length,
    weeks: weeklyActivity(lessons, now), certificates, recentNotes,
  };
}

export async function listManagedCourses(viewer: SessionUser) {
  assertCourseManager(viewer);
  const courses = await db.select().from(learnCourses).orderBy(asc(learnCourses.position), asc(learnCourses.slug));
  const lessons = await db.select({ courseId: learnLessons.courseId, status: learnLessons.status }).from(learnLessons);
  return courses.map((course) => ({
    ...course,
    lessonCount: lessons.filter((lesson) => lesson.courseId === course.id).length,
    publishedLessonCount: lessons.filter((lesson) => lesson.courseId === course.id && lesson.status === "published").length,
  }));
}

export async function getManagedCourse(viewer: SessionUser, courseId: string) {
  assertCourseManager(viewer);
  const [course] = await db.select().from(learnCourses).where(eq(learnCourses.id, courseId)).limit(1);
  if (!course) return null;
  const lessons = await db.select({
    id: learnLessons.id, courseId: learnLessons.courseId, slug: learnLessons.slug, title: learnLessons.title,
    summary: learnLessons.summary, status: learnLessons.status, position: learnLessons.position,
    minutes: learnLessons.minutes, revision: learnLessons.revision, updatedAt: learnLessons.updatedAt,
  }).from(learnLessons).where(eq(learnLessons.courseId, courseId))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
  return { course, lessons };
}

export async function getManagedLesson(viewer: SessionUser, courseId: string, lessonId: string) {
  assertCourseManager(viewer);
  const [lesson] = await db.select().from(learnLessons)
    .where(and(eq(learnLessons.courseId, courseId), eq(learnLessons.id, lessonId))).limit(1);
  return lesson ?? null;
}
