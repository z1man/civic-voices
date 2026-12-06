"use server";

import "server-only";
import { headers } from "next/headers";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import type { FeedbackStatus } from "./constants";
import {
  addMemberReply, addTeamReply, createFeedback, deleteFeedback, deleteUpdate, publishUpdate, saveUpdate,
  setFeedbackStatus, setReplyHidden, unpublishUpdate,
} from "./mutations";
import { revalidateFeedback } from "./revalidate";
import { createFeedbackSchema, memberReplySchema, statusChangeSchema, teamReplySchema, updateInputSchema } from "./validation";

export type CreateFeedbackState = ActionResult<{ number: number }> | null;
export type ReplyState = ActionResult<{ number: number; at: number }> | null;
export type StatusState = ActionResult<{ number: number; status: FeedbackStatus }> | null;
export type UpdateFormState = ActionResult<{ id: string }> | null;

async function perform<T>(scope: string, limit: number, windowSec: number, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    const rate = await rateLimit(`feedback:${scope}:${actor.id}`, { limit, windowSec });
    if (!rate.ok) return fail(`Please take a short break and try again in ${rate.retryAfterSec}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

function fields(form: FormData, names: string[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => [name, form.get(name) ?? undefined]));
}

export async function createFeedbackAction(_previous: CreateFeedbackState, form: FormData): Promise<CreateFeedbackState> {
  const parsed = parseForm(createFeedbackSchema, fields(form, ["kind", "title", "body", "includeContext", "pagePath", "viewport", "theme", "reducedMotion"]));
  if (!parsed.success) return parsed.result;
  return perform("create", 6, 60 * 60, async (actor) => {
    const userAgent = (await headers()).get("user-agent");
    const item = await createFeedback(actor, parsed.data, { userAgent, appVersion: process.env.APP_VERSION ?? null });
    revalidateFeedback(item.number);
    return ok({ number: item.number }, `Thanks! Your feedback is #${item.number}. We'll reply here.`);
  });
}

export async function memberReplyAction(_previous: ReplyState, form: FormData): Promise<ReplyState> {
  const parsed = parseForm(memberReplySchema, fields(form, ["number", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("follow-up", 20, 60 * 60, async (actor) => {
    const reply = await addMemberReply(actor, parsed.data);
    revalidateFeedback(reply.number);
    return ok({ number: reply.number, at: Date.now() }, "Sent. The team will see your follow-up.");
  });
}

export async function teamReplyAction(_previous: ReplyState, form: FormData): Promise<ReplyState> {
  const parsed = parseForm(teamReplySchema, fields(form, ["number", "body", "internal"]));
  if (!parsed.success) return parsed.result;
  return perform("team-reply", 60, 10 * 60, async (actor) => {
    const reply = await addTeamReply({ kind: "staff", user: actor }, parsed.data);
    revalidateFeedback(reply.number);
    return ok({ number: reply.number, at: Date.now() }, parsed.data.internal ? "Internal note saved." : "Reply sent. The member was notified.");
  });
}

export async function setStatusAction(_previous: StatusState, form: FormData): Promise<StatusState> {
  const parsed = parseForm(statusChangeSchema, fields(form, ["number", "status", "note"]));
  if (!parsed.success) return parsed.result;
  return perform("status", 60, 10 * 60, async (actor) => {
    const result = await setFeedbackStatus({ kind: "staff", user: actor }, parsed.data);
    revalidateFeedback(result.number);
    return ok(result, "Status updated. The member was notified.");
  });
}

export async function setReplyHiddenAction(replyId: string, hidden: boolean): Promise<ActionResult> {
  return perform("hide", 60, 10 * 60, async (actor) => {
    const { number } = await setReplyHidden(actor, { replyId, hidden: hidden === true });
    revalidateFeedback(number);
    return ok(undefined, hidden ? "Reply hidden from the member." : "Reply restored.");
  });
}

export async function deleteFeedbackAction(number: number): Promise<ActionResult> {
  return perform("delete", 30, 10 * 60, async (actor) => {
    await deleteFeedback(actor, number);
    revalidateFeedback(number);
    return ok(undefined, `Feedback #${number} was deleted.`);
  });
}

export async function saveUpdateAction(_previous: UpdateFormState, form: FormData): Promise<UpdateFormState> {
  const parsed = parseForm(updateInputSchema, {
    ...fields(form, ["title", "body", "kind"]),
    id: form.get("id") || undefined,
    items: form.getAll("items").map(String),
  });
  if (!parsed.success) return parsed.result;
  return perform("update-save", 40, 10 * 60, async (actor) => {
    const saved = await saveUpdate({ kind: "staff", user: actor }, parsed.data);
    revalidateFeedback();
    return ok({ id: saved.id }, saved.status === "published" ? "Changes are live." : "Draft saved.");
  });
}

export async function publishUpdateAction(id: string): Promise<ActionResult<{ notified: number }>> {
  return perform("update-publish", 30, 10 * 60, async (actor) => {
    const { notified } = await publishUpdate(actor, id);
    revalidateFeedback();
    return ok({ notified }, notified ? `Published. ${notified} member${notified === 1 ? " was" : "s were"} told their feedback shipped.` : "Published.");
  });
}

export async function unpublishUpdateAction(id: string): Promise<ActionResult> {
  return perform("update-publish", 30, 10 * 60, async (actor) => {
    await unpublishUpdate(actor, id);
    revalidateFeedback();
    return ok(undefined, "Moved back to drafts.");
  });
}

export async function deleteUpdateAction(id: string): Promise<ActionResult> {
  return perform("update-delete", 30, 10 * 60, async (actor) => {
    await deleteUpdate(actor, id);
    revalidateFeedback();
    return ok(undefined, "Update deleted.");
  });
}
