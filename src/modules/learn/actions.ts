"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import {
  completeLesson, createCourse, createLesson, setCoursePublication, setLessonPublication, updateCourse, updateLesson,
} from "./service";
import type { CompletionResult, PublicationStatus } from "./types";
import { completionInputSchema, courseInputSchema, idSchema, lessonInputSchema, statusSchema } from "./validation";

export type EditorState = ActionResult<{ id: string }> | null;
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
  revalidatePath("/learn");
  revalidatePath("/learn/[courseSlug]", "page");
  revalidatePath("/learn/[courseSlug]/[lessonSlug]", "page");
  revalidatePath("/admin/courses");
  revalidatePath("/admin/courses/[courseId]", "page");
  revalidatePath("/admin/courses/[courseId]/lessons/[lessonId]", "page");
  revalidatePath("/hub");
}

async function manage<S extends z.ZodType>(
  schema: S,
  input: Record<string, unknown>,
  save: (viewer: SessionUser, data: z.infer<S>) => Promise<{ id: string }>,
  message: string,
): Promise<EditorState> {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) return fail("Only course managers can make this change.");
  const parsed = parseForm(schema, input);
  if (!parsed.success) return parsed.result;
  const limit = await rateLimit(`learn:manage:${viewer.id}`, { limit: 40, windowSec: 600 });
  if (!limit.ok) return fail(`You've made a lot of edits. Try again in ${limit.retryAfterSec}s.`);
  try {
    const saved = await save(viewer, parsed.data);
    refreshCurriculum();
    return ok({ id: saved.id }, message);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export async function createCourseAction(_previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(courseInputSchema, courseFields(form), createCourse, "Course draft created. Add and publish its lessons next.");
}

export async function updateCourseAction(courseId: string, _previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(courseInputSchema.extend({ courseId: idSchema }), { ...courseFields(form), courseId },
    (viewer, data) => updateCourse(viewer, data.courseId, data), "Course details saved.");
}

export async function createLessonAction(courseId: string, _previous: EditorState, form: FormData): Promise<EditorState> {
  return manage(lessonInputSchema.extend({ courseId: idSchema }), { ...lessonFields(form), courseId },
    (viewer, data) => createLesson(viewer, data.courseId, data), "Lesson draft created. Review it, then publish when you're ready.");
}

export async function updateLessonAction(
  courseId: string, lessonId: string, _previous: EditorState, form: FormData,
): Promise<EditorState> {
  return manage(lessonInputSchema.extend({ courseId: idSchema, lessonId: idSchema }), { ...lessonFields(form), courseId, lessonId },
    (viewer, data) => updateLesson(viewer, data.courseId, data.lessonId, data), "Lesson and knowledge checks saved.");
}

export async function setCoursePublicationAction(
  courseId: string, status: PublicationStatus, _previous: EditorState, _form: FormData,
): Promise<EditorState> {
  void _previous;
  void _form;
  return manage(z.object({ courseId: idSchema, status: statusSchema }), { courseId, status },
    (viewer, data) => setCoursePublication(viewer, data.courseId, data.status),
    status === "published" ? "Course published." : "Course moved to draft; it is now hidden from members.");
}

export async function setLessonPublicationAction(
  courseId: string, lessonId: string, status: PublicationStatus, _previous: EditorState, _form: FormData,
): Promise<EditorState> {
  void _previous;
  void _form;
  return manage(z.object({ courseId: idSchema, lessonId: idSchema, status: statusSchema }), { courseId, lessonId, status },
    (viewer, data) => setLessonPublication(viewer, data.courseId, data.lessonId, data.status),
    status === "published" ? "Lesson published. It is visible when its course is published too." : "Lesson moved to draft.");
}

export async function completeLessonAction(_previous: CompletionState, form: FormData): Promise<CompletionState> {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) return fail("You don't have access to learning right now.");
  const parsed = parseForm(completionInputSchema, {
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
