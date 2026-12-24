import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import type { Tone } from "@/lib/tones";
import { learnCourses, learnLessons } from "./schema";
import type { CourseSource, LEVELS, PILLARS } from "./types";
import { slugSchema } from "./validation";

/*
 * Courses for signed-out visitors. These queries select every column by name, so knowledge checks, drafts,
 * internal ids and member data can't reach a public page. Only published lessons of public courses count.
 */

/** Published, and put on the public website by the advisor. Every public read of a course needs this. */
export const isPublicCourse = sql<boolean>`(${learnCourses.status} = 'published' and ${learnCourses.publicListed})`;

export type PublicCourseSummary = {
  slug: string;
  title: string;
  summary: string;
  level: (typeof LEVELS)[number];
  pillar: (typeof PILLARS)[number];
  emoji: string;
  tone: Tone;
  lessonCount: number;
  minutes: number;
  /** Last change to the course or one of its published lessons (for the sitemap). */
  updatedAt: Date;
};

export type PublicLesson = { number: number; title: string; summary: string; minutes: number };

export type PublicCourse = PublicCourseSummary & {
  description: string;
  sources: CourseSource[];
  lessons: PublicLesson[];
};

const summaryColumns = {
  slug: learnCourses.slug, title: learnCourses.title, summary: learnCourses.summary,
  level: learnCourses.level, pillar: learnCourses.pillar, emoji: learnCourses.emoji, tone: learnCourses.tone,
  lessonCount: sql<number>`count(*)::int`,
  minutes: sql<number>`sum(${learnLessons.minutes})::int`,
  updatedAt: sql<Date>`greatest(${learnCourses.updatedAt}, max(${learnLessons.updatedAt}))`.mapWith(learnCourses.updatedAt),
};

const publishedLesson = and(eq(learnLessons.courseId, learnCourses.id), eq(learnLessons.status, "published"));

/** Every public course, in library order. */
export async function listPublicCourses(): Promise<PublicCourseSummary[]> {
  return db.select(summaryColumns).from(learnCourses).innerJoin(learnLessons, publishedLesson)
    .where(isPublicCourse).groupBy(learnCourses.id)
    .orderBy(asc(learnCourses.position), asc(learnCourses.slug));
}

/** One public course with its lesson outline (never lesson text or checks), or null. Deduplicated per request. */
export const getPublicCourse = cache(async (slug: string): Promise<PublicCourse | null> => {
  if (!slugSchema.safeParse(slug).success) return null;
  const isCourse = and(eq(learnCourses.slug, slug), isPublicCourse);
  const [[course], lessons] = await Promise.all([
    db.select({ ...summaryColumns, description: learnCourses.description, sources: learnCourses.sources })
      .from(learnCourses).innerJoin(learnLessons, publishedLesson).where(isCourse).groupBy(learnCourses.id),
    db.select({ title: learnLessons.title, summary: learnLessons.summary, minutes: learnLessons.minutes })
      .from(learnLessons).innerJoin(learnCourses, publishedLesson).where(isCourse)
      .orderBy(asc(learnLessons.position), asc(learnLessons.slug)),
  ]);
  return course ? { ...course, lessons: lessons.map((lesson, index) => ({ number: index + 1, ...lesson })) } : null;
});

export type PublicPreview = { course: PublicCourse; lesson: PublicLesson & { body: string } };

/** The first published lesson of a public course, to read without an account. Reading text only, no checks. */
export const getPublicPreview = cache(async (slug: string): Promise<PublicPreview | null> => {
  const course = await getPublicCourse(slug);
  if (!course) return null;
  const [lesson] = await db.select({
    title: learnLessons.title, summary: learnLessons.summary, minutes: learnLessons.minutes, body: learnLessons.body,
  }).from(learnLessons).innerJoin(learnCourses, publishedLesson)
    .where(and(eq(learnCourses.slug, slug), isPublicCourse))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug)).limit(1);
  return lesson ? { course, lesson: { number: 1, ...lesson } } : null;
});
