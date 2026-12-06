"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { Permission, SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import { answerQuestion, saveQuiz, startAttempt } from "./service";
import type { PracticeAttemptView } from "./types";
import { quizAnswerSchema, quizDefinitionSchema } from "./validation";

async function run<T>(
  permission: Permission,
  scope: string,
  limit: number,
  work: (viewer: SessionUser) => Promise<T>,
): Promise<ActionResult<T>> {
  const viewer = await requireUser();
  if (!can(viewer, permission)) return fail("Your account cannot do that right now.");
  const rate = await rateLimit(`practice:${scope}:${viewer.id}`, { limit, windowSec: 600 });
  if (!rate.ok) return fail(`Please wait ${rate.retryAfterSec} seconds before trying again.`);
  try {
    return ok(await work(viewer));
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

const startSchema = z.object({
  quizId: z.string().min(1).max(100).optional(),
  mode: z.enum(["practice", "daily"]).default("practice"),
});

export async function startAttemptAction(input: unknown): Promise<ActionResult<{ attemptId: string }>> {
  return run("learn.use", "start", 20, async (viewer) => {
    const parsed = startSchema.safeParse(input);
    if (!parsed.success) throw new UserFacingError("Choose a valid quiz to begin.");
    return startAttempt(viewer, parsed.data);
  });
}

const answerSchema = z.object({
  attemptId: z.string().min(1).max(100),
  questionId: z.string().min(1).max(100),
  answer: quizAnswerSchema,
});

export async function answerQuestionAction(input: unknown): Promise<ActionResult<PracticeAttemptView>> {
  return run("learn.use", "answer", 150, async (viewer) => {
    const parsed = answerSchema.safeParse(input);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Choose or write an answer.");
    const result = await answerQuestion(viewer, parsed.data);
    revalidatePath(`/practice/attempt/${result.id}`);
    if (result.completedAt) revalidatePath("/", "layout");
    return result;
  });
}

export async function saveQuizAction(input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  const viewer = await requireUser();
  if (!can(viewer, "quizzes.manage")) return fail("Only quiz editors can change the question bank.");
  const parsed = quizDefinitionSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Please check the quiz details and questions.", z.flattenError(parsed.error).fieldErrors);
  }
  const rate = await rateLimit(`practice:edit:${viewer.id}`, { limit: 30, windowSec: 600 });
  if (!rate.ok) return fail(`Please wait ${rate.retryAfterSec} seconds before saving again.`);
  try {
    const result = await saveQuiz(viewer, parsed.data);
    revalidatePath("/", "layout");
    return ok(result, parsed.data.published ? "Quiz published." : "Draft saved.");
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}
