import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import type { SessionUser } from "@/lib/auth/types";
import { matchesAll } from "@/lib/search/match";
import type { SearchQuery } from "@/lib/search/types";
import { assertLearner, lockLearner } from "./access";
import { learnCourses, learnLessons, learnNotes } from "./schema";
import type { LessonNote, NoteSaveResult, SavedNote } from "./types";
import { noteInputSchema, noteRefSchema } from "./validation";

/*
 * Lesson notes. Every query here filters by the signed-in member's own id, managers included: there is
 * deliberately no function that reads someone else's notes.
 */

type Options = { db?: Database };

const toSaved = (note: { body: string; updatedAt: Date }): SavedNote => ({ body: note.body, savedAt: note.updatedAt.toISOString() });

const ownNote = (userId: string, lessonId: string) => and(eq(learnNotes.userId, userId), eq(learnNotes.lessonId, lessonId));

/** The viewer's note for one lesson, or null when they haven't written one. */
export async function getNote(viewer: SessionUser, lessonId: string): Promise<SavedNote | null> {
  assertLearner(viewer);
  const [note] = await defaultDb.select({ body: learnNotes.body, updatedAt: learnNotes.updatedAt }).from(learnNotes)
    .where(ownNote(viewer.id, lessonId)).limit(1);
  return note ? toSaved(note) : null;
}

/**
 * Save the viewer's note for a lesson; an empty note is removed. `basedOn` is the save the text was built on.
 * When the note has changed since then (another tab or device), nothing is written and the other version comes
 * back, so neither text is lost. A repeat of a save whose answer never arrived counts as saved. A page that was
 * opened with another account gets nothing at all: not a save, and not a look at this member's note.
 */
export async function saveNote(viewer: SessionUser, input: unknown, opts: Options = {}): Promise<NoteSaveResult> {
  assertLearner(viewer);
  const parsed = noteInputSchema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check your note.");
  const { lessonId, account, body, basedOn } = parsed.data;
  if (account !== viewer.id) return { status: "other-account" };
  const empty = !body.trim();

  return (opts.db ?? defaultDb).transaction(async (tx): Promise<NoteSaveResult> => {
    await lockLearner(tx, viewer.id);
    const [current] = await tx.select({ body: learnNotes.body, updatedAt: learnNotes.updatedAt }).from(learnNotes)
      .where(ownNote(viewer.id, lessonId)).limit(1);

    if (!current) {
      if (empty) return { status: "saved", savedAt: null };
      // Notes that exist can always be edited; new ones need a lesson members can open.
      const [open] = await tx.select({ id: learnLessons.id }).from(learnLessons)
        .innerJoin(learnCourses, and(eq(learnCourses.id, learnLessons.courseId), eq(learnCourses.status, "published")))
        .where(and(eq(learnLessons.id, lessonId), eq(learnLessons.status, "published")));
      if (!open) throw new UserFacingError("This lesson isn't available right now. Copy your note to keep it.");
      const updatedAt = new Date();
      await tx.insert(learnNotes).values({ userId: viewer.id, lessonId, body, updatedAt });
      return { status: "saved", savedAt: updatedAt.toISOString() };
    }

    if (current.body === body) return { status: "saved", savedAt: current.updatedAt.toISOString() };
    if (basedOn === null || current.updatedAt.getTime() !== new Date(basedOn).getTime()) {
      return { status: "conflict", note: toSaved(current) };
    }
    if (empty) {
      await tx.delete(learnNotes).where(ownNote(viewer.id, lessonId));
      return { status: "saved", savedAt: null };
    }
    const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
    await tx.update(learnNotes).set({ body, updatedAt }).where(ownNote(viewer.id, lessonId));
    return { status: "saved", savedAt: updatedAt.toISOString() };
  });
}

/** Delete the viewer's own note for a lesson. False when there was none. */
export async function deleteNote(viewer: SessionUser, input: unknown, opts: Options = {}): Promise<boolean> {
  assertLearner(viewer);
  const parsed = noteRefSchema.safeParse(input);
  if (!parsed.success) throw new UserFacingError("That note could not be found.");
  const { lessonId, account } = parsed.data;
  if (account !== viewer.id) {
    throw new UserFacingError("This page was opened with another account, so nothing was deleted. Reload it to see your own notes.");
  }
  return (opts.db ?? defaultDb).transaction(async (tx) => {
    await lockLearner(tx, viewer.id);
    const deleted = await tx.delete(learnNotes).where(ownNote(viewer.id, lessonId)).returning({ id: learnNotes.id });
    return deleted.length > 0;
  });
}

const isOpen = sql<boolean>`(${learnCourses.status} = 'published' and ${learnLessons.status} = 'published')`;
// Titles of hidden lessons stay hidden, so they must not be searchable either.
const openTitle = sql`case when ${isOpen} then ${learnLessons.title} || ' ' || ${learnCourses.title} else '' end`;

export type NoteListOptions = {
  query?: SearchQuery | null;
  /** `course` (default) follows the library; `recent` puts the latest edit first. */
  order?: "course" | "recent";
  limit?: number;
};

/** The notes `userId` wrote. Pass the signed-in member's own id, never one from a URL or form. */
export async function listNotesOf(userId: string, { query, order = "course", limit = 500 }: NoteListOptions = {}): Promise<LessonNote[]> {
  const rows = await defaultDb.select({
    lessonId: learnNotes.lessonId, body: learnNotes.body, updatedAt: learnNotes.updatedAt, isOpen,
    lessonSlug: learnLessons.slug, lessonTitle: learnLessons.title,
    courseId: learnCourses.id, courseSlug: learnCourses.slug, courseTitle: learnCourses.title,
    emoji: learnCourses.emoji, tone: learnCourses.tone,
  }).from(learnNotes)
    .innerJoin(learnLessons, eq(learnLessons.id, learnNotes.lessonId))
    .innerJoin(learnCourses, eq(learnCourses.id, learnLessons.courseId))
    .where(and(eq(learnNotes.userId, userId), query ? matchesAll(query, [learnNotes.body, openTitle]) : undefined))
    .orderBy(...(order === "recent"
      ? [desc(learnNotes.updatedAt)]
      : [desc(isOpen), asc(learnCourses.position), asc(learnCourses.slug), asc(learnLessons.position), asc(learnLessons.slug)]))
    .limit(limit);
  return rows.map((row) => ({
    lessonId: row.lessonId, body: row.body, updatedAt: row.updatedAt,
    lesson: row.isOpen ? { title: row.lessonTitle, href: `/learn/${row.courseSlug}/${row.lessonSlug}` } : null,
    course: row.isOpen ? { id: row.courseId, title: row.courseTitle, emoji: row.emoji, tone: row.tone } : null,
  }));
}

/** The viewer's own notes, in course order. */
export async function listNotes(viewer: SessionUser, options: NoteListOptions = {}): Promise<LessonNote[]> {
  assertLearner(viewer);
  return listNotesOf(viewer.id, options);
}
