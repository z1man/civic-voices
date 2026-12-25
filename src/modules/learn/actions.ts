"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CLUB } from "@/config/club";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { deleteNote, saveNote } from "./notes";
import {
  completeLesson, courseTextVersion, createCourse, createLesson, lessonVersion, setCourseListed, setCoursePublication,
  setLessonPublication, updateCourse, updateLesson,
} from "./service";
import type { CompletionResult, NoteSaveResult, PublicationStatus } from "./types";
import { completionInputSchema, courseInputSchema, idSchema, lessonInputSchema, statusSchema } from "./validation";

/** `version`: after a save, the version of the text that is now on screen (`EditorVersion`). */
export type EditorState = ActionResult<{ id: string; version?: string }> | null;
export type CompletionState = ActionResult<CompletionResult> | null;

function numericField(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
}

function courseFields(form: FormData) {
  const titles = form.getAll("sourceTitle");
  const urls = form.getAll("sourceUrl");
  return {
    ...Object.fromEntries(form),
    position: numericField(form, "position"),
    sources: Array.from({ length: Math.max(titles.length, urls.length) }, (_, index) => ({
      title: titles[index], url: urls[index],
    })),
  };
}

function lessonFields(form: FormData) {
  return {
    ...Object.fromEntries(form),
    minutes: numericField(form, "minutes"),
    position: numericField(form, "position"),
    checks: Array.from({ length: 3 }, (_, index) => ({
      id: form.get(`check-${index}-id`),
      prompt: form.get(`check-${index}-prompt`),
      choices: form.getAll(`check-${index}-choice`),
      answerIndex: numericField(form, `check-${index}-answer`),
      explanation: form.get(`check-${index}-explanation`),
    })),
  };
}

function refreshCurriculum() {
  revalidatePath("/courses");
  revalidatePath("/courses/[courseSlug]", "page");
  revalidatePath("/courses/[courseSlug]/preview", "page");
  revalidatePath("/learn");
  revalidatePath("/learn/progress");
  revalidatePath("/learn/notes");
  revalidatePath("/learn/[courseSlug]", "page");
  revalidatePath("/learn/[courseSlug]/certificate", "page");
  revalidatePath("/learn/[courseSlug]/[lessonSlug]", "page");
  revalidatePath("/admin/courses");
  revalidatePath("/admin/courses/[courseId]", "page");
  revalidatePath("/admin/courses/[courseId]/lessons/[lessonId]", "page");
  revalidatePath("/hub");
}

async function manage<S extends z.ZodType, R extends { id: string }>(
  schema: S,
  input: Record<string, unknown>,
  save: (viewer: SessionUser, data: z.infer<S>) => Promise<R>,
  message: string | ((saved: R) => string),
  version?: (saved: R) => string,
): Promise<ActionResult<{ id: string; version?: string }>> {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) return fail("Only course managers can make this change.");
  const parsed = parseForm(schema, input);
  if (!parsed.success) return parsed.result;
  const limit = await rateLimit(`learn:manage:${viewer.id}`, { limit: 40, windowSec: 600 });
  if (!limit.ok) return fail(`You've made a lot of edits. Try again in ${limit.retryAfterSec}s.`);
  try {
    const saved = await save(viewer, parsed.data);
    refreshCurriculum();
    revalidatePath("/sitemap.xml");
    return ok({ id: saved.id, version: version?.(saved) }, typeof message === "string" ? message : message(saved));
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

export async function createCourseAction(_previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(courseInputSchema, courseFields(form), createCourse, "Course draft created. Add and publish its lessons next.");
}

export async function updateCourseAction(courseId: string, _previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(courseInputSchema.extend({ courseId: idSchema }), { ...courseFields(form), courseId },
    (viewer, data) => updateCourse(viewer, data.courseId, data), "Course details saved.", courseTextVersion);
}

export async function createLessonAction(courseId: string, _previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(lessonInputSchema.extend({ courseId: idSchema }), { ...lessonFields(form), courseId },
    (viewer, data) => createLesson(viewer, data.courseId, data), "Lesson draft created. Members can't see it until it's published.");
}

export async function updateLessonAction(
  courseId: string, lessonId: string, _previous: EditorState, form: FormData,
): Promise<EditorState> {
  return manage(lessonInputSchema.extend({ courseId: idSchema, lessonId: idSchema }), { ...lessonFields(form), courseId, lessonId },
    (viewer, data) => updateLesson(viewer, data.courseId, data.lessonId, data), "Lesson and knowledge checks saved.", lessonVersion);
}

const visibleTo = (course: { publicListed: boolean }) => course.publicListed ? "to members and on the public website" : "to members";

/** `version` is what was on screen (`courseVersion`), so the advisor never puts a later edit on the public website unread. */
export async function setCoursePublicationAction(
  courseId: string, status: PublicationStatus, version: string, _previous: EditorState, _form: FormData,
): Promise<EditorState> {
  void _previous;
  void _form;
  return manage(z.object({ courseId: idSchema, status: statusSchema, version: z.string() }), { courseId, status, version },
    (viewer, data) => setCoursePublication(viewer, data.courseId, data.status, { version: data.version }),
    (course) => course.status === "published" ? `Course published. It is now visible ${visibleTo(course)}.`
      : `Course moved to draft. It is now hidden from members${course.publicListed ? " and the public website" : ""}.`);
}

/** The advisor's switch "Show on the public website". It saves at once. */
export async function setCourseListedAction(courseId: string, listed: boolean, version: string): Promise<ActionResult<{ id: string }>> {
  return manage(z.object({ courseId: idSchema, listed: z.boolean(), version: z.string() }), { courseId, listed, version },
    (viewer, data) => setCourseListed(viewer, data.courseId, data.listed, { version: data.version }),
    ({ status, publicListed }) => {
      if (status === "draft") return publicListed ? "Saved. The course goes on the public website once it's published." : "Saved. The course will be for members only.";
      return publicListed ? "The course is now on the public website." : "The course is no longer on the public website. Members still see it.";
    });
}

/** `version` is what was on screen (`lessonVersion`). */
export async function setLessonPublicationAction(
  courseId: string, lessonId: string, status: PublicationStatus, version: string, _previous: EditorState, _form: FormData,
): Promise<EditorState> {
  void _previous;
  void _form;
  return manage(z.object({ courseId: idSchema, lessonId: idSchema, status: statusSchema, version: z.string() }),
    { courseId, lessonId, status, version },
    (viewer, data) => setLessonPublication(viewer, data.courseId, data.lessonId, data.status, { version: data.version }),
    ({ status, course, leftWebsite }) => {
      if (leftWebsite) return `Lesson moved to draft. It was the one everyone could read, so the course is off the public website until ${CLUB.advisor.name} puts it back.`;
      if (status === "draft") return "Lesson moved to draft.";
      return course.status === "published" ? `Lesson published. It is now visible ${visibleTo(course)}.`
        : `Lesson published. It will be visible ${visibleTo(course)} once its course is published too.`;
    });
}

export async function completeLessonAction(_previous: CompletionState, form: FormData): Promise<CompletionState> {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) return fail("You don't have access to learning right now.");
  const parsed = parseForm(completionInputSchema, {
    account: form.get("account"),
    lessonId: form.get("lessonId"),
    revision: numericField(form, "revision"),
    answers: form.getAll("checkId").map((checkId) => ({
      checkId,
      choiceIndex: typeof checkId === "string" ? numericField(form, `answer:${checkId}`) : Number.NaN,
    })),
  });
  if (!parsed.success) return parsed.result;
  const limit = await rateLimit(`learn:complete:${viewer.id}`, { limit: 30, windowSec: 600 });
  if (!limit.ok) return fail(`Take a little reading break. You can try again in ${limit.retryAfterSec}s.`);
  try {
    const result = await completeLesson(viewer, parsed.data);
    refreshCurriculum();
    revalidatePath("/", "layout");
    return ok(result, result.alreadyCompleted ? "Your original completion is safely saved." : "Lesson complete. Every answer is a chance to learn.");
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

/** The pages that list notes. The lesson page keeps its own copy, so it never needs this while someone types. */
function refreshNoteLists() {
  revalidatePath("/learn/notes");
  revalidatePath("/learn/progress");
}

/**
 * Autosave for a lesson note. `leaving` is true for the last save, when the member closes the lesson: only then
 * are the pages that list notes refreshed, because that also re-renders the page the member is on. `account` is
 * whose page the text comes from (see `pageAccountSchema`).
 */
export async function saveNoteAction(
  note: { lessonId: string; account: string; body: string; basedOn: string | null }, leaving = false,
): Promise<ActionResult<NoteSaveResult>> {
  // Not requireUser(): its redirect to the sign-in page would throw away what the member just typed.
  const viewer = await getCurrentUser();
  if (!viewer || viewer.mustChangePassword) return ok({ status: "signed-out" });
  const limit = await rateLimit(`learn:note:${viewer.id}`, { limit: 300, windowSec: 600 });
  if (!limit.ok) return fail("That's a lot of saves in a short time. We'll try again soon.");
  try {
    const result = await saveNote(viewer, note);
    if (leaving) refreshNoteLists();
    return ok(result);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export async function deleteNoteAction(note: { lessonId: string; account: string }): Promise<ActionResult> {
  const viewer = await requireUser();
  const limit = await rateLimit(`learn:note-delete:${viewer.id}`, { limit: 60, windowSec: 600 });
  if (!limit.ok) return fail(`Please try again in ${limit.retryAfterSec}s.`);
  try {
    await deleteNote(viewer, note);
    refreshNoteLists();
    return ok(undefined, "Note deleted.");
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}
