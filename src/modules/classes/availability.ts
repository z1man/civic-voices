import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { learnCourses, learnLessons } from "../learn/schema";
import { practiceQuizzes } from "../practice/schema";
import { resourcesItems } from "../resources/schema";
import type { MaterialKind } from "./constants";

/**
 * A material keeps the address of the course, lesson, quiz or library resource it points to, and that can be unpublished,
 * renamed or removed later. These are the addresses that still open for members; handouts and outside links aren't checked.
 */
export async function openLibraryHrefs(materials: readonly { kind: MaterialKind; href: string | null }[]): Promise<Set<string>> {
  const last = (kind: MaterialKind, segment: number) => [
    ...new Set(materials.flatMap((material) => (material.kind === kind && material.href ? (material.href.split("/")[segment] ?? []) : []))),
  ];
  const courseSlugs = last("course", 2);
  const lessonCourses = last("lesson", 2);
  const quizSlugs = last("quiz", 2);
  const resourceIds = last("resource", 2);
  const [courses, lessons, quizzes, resources] = await Promise.all([
    courseSlugs.length > 0
      ? db.select({ slug: learnCourses.slug }).from(learnCourses).where(and(eq(learnCourses.status, "published"), inArray(learnCourses.slug, courseSlugs)))
      : [],
    lessonCourses.length > 0
      ? db
          .select({ course: learnCourses.slug, slug: learnLessons.slug })
          .from(learnLessons)
          .innerJoin(learnCourses, eq(learnCourses.id, learnLessons.courseId))
          .where(and(eq(learnCourses.status, "published"), eq(learnLessons.status, "published"), inArray(learnCourses.slug, lessonCourses)))
      : [],
    quizSlugs.length > 0
      ? db.select({ slug: practiceQuizzes.slug }).from(practiceQuizzes).where(and(eq(practiceQuizzes.published, true), inArray(practiceQuizzes.slug, quizSlugs)))
      : [],
    resourceIds.length > 0
      ? db.select({ id: resourcesItems.id }).from(resourcesItems).where(and(eq(resourcesItems.status, "published"), inArray(resourcesItems.id, resourceIds)))
      : [],
  ]);
  return new Set([
    ...courses.map((course) => `/learn/${course.slug}`),
    ...lessons.map((lesson) => `/learn/${lesson.course}/${lesson.slug}`),
    ...quizzes.map((quiz) => `/practice/${quiz.slug}`),
    ...resources.map((resource) => `/resources/${resource.id}`),
  ]);
}
