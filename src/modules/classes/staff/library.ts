import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { truncate } from "@/lib/text";
import { learnCourses, learnLessons } from "../../learn/schema";
import { practiceQuizzes } from "../../practice/schema";
import { TOPIC_META } from "../../resources/constants";
import { resourcesItems } from "../../resources/schema";
import { CLASS_LIMITS, type LibraryKind } from "../constants";
import type { classesMaterials } from "../schema";

/**
 * What a teacher can add to a class from the rest of the site: published courses, lessons, quizzes and library
 * resources. The client only ever sends an item id; title and address are looked up here, so a material can't
 * point at a draft or at an address someone typed.
 */

export type LibraryItem = {
  id: string;
  title: string;
  description: string;
  href: string;
  /** Heading the item is listed under (a lesson's course, a resource's topic). */
  group: string | null;
};

const publishedLesson = and(eq(learnCourses.status, "published"), eq(learnLessons.status, "published"));

async function courses(database: Database, id?: string): Promise<LibraryItem[]> {
  const rows = await database
    .select({ id: learnCourses.id, slug: learnCourses.slug, title: learnCourses.title, summary: learnCourses.summary })
    .from(learnCourses)
    .where(and(eq(learnCourses.status, "published"), id ? eq(learnCourses.id, id) : undefined))
    .orderBy(asc(learnCourses.position), asc(learnCourses.slug));
  return rows.map((row) => ({ id: row.id, title: row.title, description: row.summary, href: `/learn/${row.slug}`, group: null }));
}

async function lessons(database: Database, filter: { id?: string; courseId?: string } = {}): Promise<LibraryItem[]> {
  const rows = await database
    .select({
      id: learnLessons.id,
      slug: learnLessons.slug,
      title: learnLessons.title,
      summary: learnLessons.summary,
      courseSlug: learnCourses.slug,
      courseTitle: learnCourses.title,
    })
    .from(learnLessons)
    .innerJoin(learnCourses, eq(learnCourses.id, learnLessons.courseId))
    .where(
      and(
        publishedLesson,
        filter.id ? eq(learnLessons.id, filter.id) : undefined,
        filter.courseId ? eq(learnLessons.courseId, filter.courseId) : undefined,
      ),
    )
    .orderBy(asc(learnCourses.position), asc(learnCourses.slug), asc(learnLessons.position), asc(learnLessons.slug));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.summary,
    href: `/learn/${row.courseSlug}/${row.slug}`,
    group: row.courseTitle,
  }));
}

async function quizzes(database: Database, id?: string): Promise<LibraryItem[]> {
  const rows = await database
    .select({ id: practiceQuizzes.id, slug: practiceQuizzes.slug, title: practiceQuizzes.title, description: practiceQuizzes.description })
    .from(practiceQuizzes)
    .where(and(eq(practiceQuizzes.published, true), id ? eq(practiceQuizzes.id, id) : undefined))
    .orderBy(asc(practiceQuizzes.title), asc(practiceQuizzes.id));
  return rows.map((row) => ({ id: row.id, title: row.title, description: row.description, href: `/practice/${row.slug}`, group: null }));
}

async function resources(database: Database, id?: string): Promise<LibraryItem[]> {
  const rows = await database
    .select({ id: resourcesItems.id, title: resourcesItems.title, description: resourcesItems.description, topic: resourcesItems.topic })
    .from(resourcesItems)
    .where(and(eq(resourcesItems.status, "published"), id ? eq(resourcesItems.id, id) : undefined))
    .orderBy(asc(resourcesItems.topic), asc(resourcesItems.title), asc(resourcesItems.id));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    href: `/resources/${row.id}`,
    group: TOPIC_META[row.topic]?.label ?? null,
  }));
}

/** Everything published, by kind, for the "Add material" form. Callers authorize. */
export async function listLibrary(database: Database = defaultDb): Promise<Record<LibraryKind, LibraryItem[]>> {
  const [course, lesson, quiz, resource] = await Promise.all([courses(database), lessons(database), quizzes(database), resources(database)]);
  return { course, lesson, quiz, resource };
}

/** One published item, or null when it doesn't exist or isn't published (anymore). */
export async function findLibraryItem(kind: LibraryKind, id: string, database: Database = defaultDb): Promise<LibraryItem | null> {
  const find: Record<LibraryKind, () => Promise<LibraryItem[]>> = {
    course: () => courses(database, id),
    lesson: () => lessons(database, { id }),
    quiz: () => quizzes(database, id),
    resource: () => resources(database, id),
  };
  return (await find[kind]())[0] ?? null;
}

type NewMaterial = Pick<typeof classesMaterials.$inferInsert, "kind" | "title" | "description" | "href">;

export function toMaterial(kind: LibraryKind, item: LibraryItem): NewMaterial {
  return {
    kind,
    title: truncate(item.title, CLASS_LIMITS.materialTitle),
    description: truncate(item.description, CLASS_LIMITS.materialDescription),
    href: item.href,
  };
}

/** The materials of a class that follows a course: the course itself, then each published lesson in order. */
export async function courseMaterials(courseId: string, database: Database = defaultDb): Promise<NewMaterial[] | null> {
  const [course] = await courses(database, courseId);
  if (!course) return null;
  const outline = await lessons(database, { courseId });
  return [toMaterial("course", course), ...outline.map((lesson) => toMaterial("lesson", lesson))];
}
