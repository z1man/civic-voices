"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { rateLimit } from "@/lib/rate-limit";
import { CRITERION_IDS } from "./content";
import {
  createSpeechLog, deleteSpeechFeedback, deleteSpeechLog, requestSpeechFeedback,
  revokeSpeechFeedbackRequest, saveSpeechFeedback, updateSpeechLog,
} from "./mutations";
import { feedbackInputSchema, logInputSchema, requestIdSchema, requestInputSchema, speechIdSchema } from "./validation";

export type LogActionState = ActionResult<{ id: string; status: ContentStatus }> | null;
export type RequestActionState = ActionResult<{ id: string }> | null;

function revalidateSpeech(logId?: string) {
  for (const path of ["/speech", "/speech/log", "/speech/feedback", "/hub", "/admin", "/admin/moderation"]) revalidatePath(path);
  if (logId) {
    revalidatePath(`/speech/log/${logId}`);
    revalidatePath(`/speech/log/${logId}/edit`);
  }
}

async function perform<T>(
  scope: string, limit: number, posting: boolean, task: (actor: SessionUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    if (!can(actor, "learn.use")) return fail("Your account can't use Speech Studio right now.");
    if (posting) assertCanPost(actor);
    const rate = await rateLimit(`speech:${scope}:${actor.id}`, { limit, windowSec: 600 });
    if (!rate.ok) return fail(`Please take a short break and try again in ${rate.retryAfterSec}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

function logFields(form: FormData) {
  return Object.fromEntries(["id", "title", "speechTypeId", "spokenOn", "durationSec", "reflection"].map((field) => [field, form.get(field)]));
}

export async function createSpeechLogAction(_previous: LogActionState, form: FormData): Promise<LogActionState> {
  const parsed = parseForm(logInputSchema, logFields(form));
  if (!parsed.success) return parsed.result;
  return perform("create", 5, true, async (actor) => {
    const saved = await createSpeechLog(actor, parsed.data);
    revalidateSpeech(saved.id);
    return ok(saved, saved.status === "pending" ? "Saved privately. A moderator will review it before you invite feedback." : "Your private speech log is saved.");
  });
}

export async function updateSpeechLogAction(_previous: LogActionState, form: FormData): Promise<LogActionState> {
  const parsed = parseForm(logInputSchema, logFields(form));
  if (!parsed.success) return parsed.result;
  return perform("edit", 20, true, async (actor) => {
    const saved = await updateSpeechLog(actor, parsed.data);
    revalidateSpeech(saved.id);
    return ok(saved, saved.status === "pending" ? "Changes saved. Reviewers can read them after moderator approval." : "Changes saved.");
  });
}

export async function deleteSpeechLogAction(id: string): Promise<ActionResult> {
  const parsed = speechIdSchema.safeParse(id);
  if (!parsed.success) return fail("That speech could not be found.");
  return perform("delete", 20, false, async (actor) => {
    await deleteSpeechLog(actor, parsed.data);
    revalidateSpeech(parsed.data);
    return ok(undefined, "The speech, invitations, and feedback were deleted.");
  });
}

export async function requestSpeechFeedbackAction(_previous: RequestActionState, form: FormData): Promise<RequestActionState> {
  const parsed = parseForm(requestInputSchema, { logId: form.get("logId"), reviewerId: form.get("reviewerId") });
  if (!parsed.success) return parsed.result;
  return perform("invite", 10, true, async (actor) => {
    const request = await requestSpeechFeedback(actor, parsed.data);
    revalidateSpeech(parsed.data.logId);
    return ok(request, "Invitation saved. Only this reviewer can open your speech and write their review.");
  });
}

export async function revokeSpeechFeedbackRequestAction(input: { logId: string; requestId: string }): Promise<ActionResult> {
  const parsed = parseForm(requestIdSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("revoke", 20, false, async (actor) => {
    await revokeSpeechFeedbackRequest(actor, parsed.data);
    revalidateSpeech(parsed.data.logId);
    return ok(undefined, "Invitation revoked. This invitation no longer grants access.");
  });
}

export async function saveSpeechFeedbackAction(_previous: LogActionState, form: FormData): Promise<LogActionState> {
  const parsed = parseForm(feedbackInputSchema, {
    logId: form.get("logId"),
    ratings: Object.fromEntries(CRITERION_IDS.map((id) => [id, form.get(`rating:${id}`)])),
    glow: form.get("glow"), grow: form.get("grow"), example: form.get("example"),
  });
  if (!parsed.success) return parsed.result;
  return perform("feedback", 10, true, async (actor) => {
    const saved = await saveSpeechFeedback(actor, parsed.data);
    revalidateSpeech(parsed.data.logId);
    return ok(saved, saved.status === "pending" ? "Thanks! Only you and moderators can see this until it is approved." : "Feedback saved for the speaker. Other reviewers cannot see it.");
  });
}

export async function deleteSpeechFeedbackAction(id: string): Promise<ActionResult> {
  const parsed = speechIdSchema.safeParse(id);
  if (!parsed.success) return fail("That feedback could not be found.");
  return perform("delete-feedback", 20, false, async (actor) => {
    const deleted = await deleteSpeechFeedback(actor, parsed.data);
    revalidateSpeech(deleted.logId);
    return ok(undefined, "Your feedback was deleted.");
  });
}
