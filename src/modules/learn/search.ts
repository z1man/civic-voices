import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { can } from "@/lib/auth/permissions";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { plural } from "@/lib/text";
import { LEVEL_LABELS } from "./constants";
import { listNotes } from "./notes";
import { learnCourses, learnLessons } from "./schema";
import { PILLAR_LABELS } from "./types";

const courses: SearchSource = {
  type: "course",
  label: "Courses",
  tone: "teal",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const rows = await db
      .select()
      .from(learnCourses)
      .where(and(eq(learnCourses.status, "published"), matchesAll(query, [learnCourses.title, learnCourses.summary, learnCourses.description])))
      .orderBy(titleRank(learnCourses.title, query), asc(learnCourses.position))
      .limit(limit);
    return rows.map((course) => ({
      id: course.id,
      title: course.title,
      excerpt: course.summary,
      href: `/learn/${course.slug}`,
      meta: `${PILLAR_LABELS[course.pillar]} · ${LEVEL_LABELS[course.level]}`,
      emoji: course.emoji,
    }));
  },
};

const lessons: SearchSource = {
  type: "lesson",
  label: "Lessons",
  tone: "teal",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const rows = await db
      .select({
        id: learnLessons.id,
        slug: learnLessons.slug,
        title: learnLessons.title,
        summary: learnLessons.summary,
        body: learnLessons.body,
        minutes: learnLessons.minutes,
        courseSlug: learnCourses.slug,
        courseTitle: learnCourses.title,
        emoji: learnCourses.emoji,
      })
      .from(learnLessons)
      .innerJoin(learnCourses, eq(learnCourses.id, learnLessons.courseId))
      .where(
        and(
          eq(learnCourses.status, "published"),
          eq(learnLessons.status, "published"),
          matchesAll(query, [learnLessons.title, learnLessons.summary, learnLessons.body]),
        ),
      )
      .orderBy(titleRank(learnLessons.title, query), asc(learnCourses.position), asc(learnLessons.position))
      .limit(limit);
    return rows.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      excerpt: matchExcerpt(`${lesson.summary}\n\n${lesson.body}`, query),
      href: `/learn/${lesson.courseSlug}/${lesson.slug}`,
      meta: `${lesson.courseTitle} · ${plural(lesson.minutes, "minute")}`,
      emoji: lesson.emoji,
    }));
  },
};

/** The viewer's own lesson notes. Nobody else's notes are ever searched, whatever the viewer's role. */
const notes: SearchSource = {
  type: "lesson_note",
  label: "Your lesson notes",
  tone: "sun",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const found = await listNotes(viewer, { query, order: "recent", limit });
    return found.map((note) => ({
      id: note.lessonId,
      title: note.lesson ? `Note: ${note.lesson.title}` : "Note on a lesson that isn't available right now",
      excerpt: matchExcerpt(note.body, query),
      href: note.lesson?.href ?? "/learn/notes",
      meta: note.course?.title ?? null,
      emoji: "spiral-notepad",
    }));
  },
};

export const searchSources: SearchSource[] = [courses, lessons, notes];
