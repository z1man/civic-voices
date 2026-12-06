"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { rateLimit } from "@/lib/rate-limit";
import {
  createAnswer, createQuestion, deleteAnswer, deleteQuestion, setAcceptedAnswer, setHelpful, updateAnswer, updateQuestion,
} from "./mutations";
import {
  acceptInputSchema, answerInputSchema, answerUpdateSchema, helpfulInputSchema, qaIdSchema, questionInputSchema,
  questionUpdateSchema,
} from "./validation";

export type QuestionFormState = ActionResult<{ id: string; status: ContentStatus }> | null;
/** `round` counts successful posts so the answer box can start fresh (it's only a UI key). */
export type AnswerFormState = (ActionResult<{ id: string; questionId: string; status: ContentStatus }> & { round?: number }) | null;

function revalidateQa(questionId?: string): void {
  for (const path of ["/qa", "/hub", "/admin", "/admin/moderation"]) revalidatePath(path);
  if (questionId) {
    revalidatePath(`/qa/${questionId}`);
    revalidatePath(`/qa/${questionId}/edit`);
  }
}

/** Rate-limit, run, and turn expected failures into friendly `ActionResult`s. */
async function guarded<T>(
  actor: SessionUser, scope: string, limit: number, posting: boolean, task: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    if (posting) assertCanPost(actor);
    const rate = await rateLimit(`qa:${scope}:${actor.id}`, { limit, windowSec: 600 });
    if (!rate.ok) return fail(`You're going fast — please try again in ${rate.retryAfterSec}s.`);
    return await task();
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

const value = (form: FormData, name: string) => {
  const entry = form.get(name);
  return entry === null || entry === "" ? undefined : entry;
};

function questionFields(form: FormData) {
  return {
    id: value(form, "id"),
    title: value(form, "title") ?? "",
    body: value(form, "body"),
    tags: form.getAll("tags").map(String),
    askAdvisor: value(form, "askAdvisor"),
  };
}

const pendingQuestion = "Thanks! A moderator will check your question soon — until then it shows “Awaiting approval” and only you can see it.";
const pendingAnswer = "Thanks! A moderator will check your answer soon — until then it shows “Awaiting approval” and only you can see it.";

export async function createQuestionAction(_previous: QuestionFormState, form: FormData): Promise<QuestionFormState> {
  const actor = await requireUser();
  const parsed = parseForm(questionInputSchema, questionFields(form));
  if (!parsed.success) return parsed.result;
  return guarded(actor, "ask", 5, true, async () => {
    const saved = await createQuestion(actor, parsed.data);
    revalidateQa(saved.id);
    return ok(saved, saved.status === "pending" ? pendingQuestion : "Your question is live. Classmates can answer it now!");
  });
}

export async function updateQuestionAction(_previous: QuestionFormState, form: FormData): Promise<QuestionFormState> {
  const actor = await requireUser();
  const parsed = parseForm(questionUpdateSchema, questionFields(form));
  if (!parsed.success) return parsed.result;
  return guarded(actor, "edit", 20, true, async () => {
    const saved = await updateQuestion(actor, parsed.data);
    revalidateQa(saved.id);
    return ok(saved, saved.status === "pending" ? "Changes saved. A moderator will check them before others can see the question again." : "Changes saved.");
  });
}

export async function deleteQuestionAction(id: string): Promise<ActionResult<{ removed: "soft" | "hard" }>> {
  const actor = await requireUser();
  const parsed = qaIdSchema.safeParse(id);
  if (!parsed.success) return fail("That question could not be found.");
  return guarded(actor, "delete", 20, false, async () => {
    const result = await deleteQuestion(actor, parsed.data);
    revalidateQa(parsed.data);
    return ok(result, result.removed === "soft"
      ? "Your question was removed. Classmates' answers stay so others can still learn from them."
      : "Your question was deleted.");
  });
}

export async function createAnswerAction(previous: AnswerFormState, form: FormData): Promise<AnswerFormState> {
  const actor = await requireUser();
  const round = typeof previous?.round === "number" && Number.isSafeInteger(previous.round) && previous.round >= 0 ? previous.round : 0;
  const parsed = parseForm(answerInputSchema, { id: value(form, "id"), questionId: value(form, "questionId") ?? "", body: value(form, "body") ?? "" });
  if (!parsed.success) return { ...parsed.result, round };
  const result = await guarded(actor, "answer", 10, true, async () => {
    const saved = await createAnswer(actor, parsed.data);
    revalidateQa(saved.questionId);
    return ok(saved, saved.status === "pending" ? pendingAnswer : "Thanks for helping! Your answer is posted.");
  });
  return { ...result, round: result.ok ? round + 1 : round };
}

export async function updateAnswerAction(_previous: AnswerFormState, form: FormData): Promise<AnswerFormState> {
  const actor = await requireUser();
  const parsed = parseForm(answerUpdateSchema, { id: value(form, "id") ?? "", body: value(form, "body") ?? "" });
  if (!parsed.success) return parsed.result;
  return guarded(actor, "edit", 20, true, async () => {
    const saved = await updateAnswer(actor, parsed.data);
    revalidateQa(saved.questionId);
    return ok(saved, saved.status === "pending" ? "Changes saved. A moderator will check them before others can see your answer again." : "Answer updated.");
  });
}

export async function deleteAnswerAction(id: string): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = qaIdSchema.safeParse(id);
  if (!parsed.success) return fail("That answer could not be found.");
  return guarded(actor, "delete", 20, false, async () => {
    const { questionId } = await deleteAnswer(actor, parsed.data);
    revalidateQa(questionId);
    return ok(undefined, "Your answer was deleted.");
  });
}

export async function setHelpfulAction(answerId: string, helpful: boolean): Promise<ActionResult<{ helpful: boolean; count: number }>> {
  const actor = await requireUser();
  const parsed = helpfulInputSchema.safeParse({ answerId, helpful });
  if (!parsed.success) return fail("That answer could not be found.");
  return guarded(actor, "helpful", 60, true, async () => {
    const result = await setHelpful(actor, parsed.data);
    revalidateQa(result.questionId);
    return ok({ helpful: result.helpful, count: result.count });
  });
}

export async function setAcceptedAnswerAction(questionId: string, answerId: string | null): Promise<ActionResult<{ answerId: string | null }>> {
  const actor = await requireUser();
  const parsed = acceptInputSchema.safeParse({ questionId, answerId });
  if (!parsed.success) return fail("That answer could not be found.");
  return guarded(actor, "accept", 30, true, async () => {
    const result = await setAcceptedAnswer(actor, parsed.data);
    revalidateQa(result.questionId);
    return ok({ answerId: result.answerId }, result.answerId ? "Marked as the accepted answer. Thank you for closing the loop!" : "The answer is no longer marked as accepted.");
  });
}
