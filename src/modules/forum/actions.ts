"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { moderationSources } from "./moderation";
import {
  createReply,
  createThread,
  deleteReply,
  deleteThread,
  setReaction,
  setThreadLocked,
  setThreadPinned,
  updateReply,
  updateThread,
  type Removal,
} from "./mutations";
import {
  forumIdSchema,
  lockInputSchema,
  moderateInputSchema,
  pinInputSchema,
  reactionInputSchema,
  replyEditSchema,
  replyInputSchema,
  threadEditSchema,
  threadInputSchema,
  type ModerateInput,
  type ReactionInput,
} from "./validation";

export type ThreadActionState = ActionResult<{ id: string; status: ContentStatus }> | null;
export type ReplyActionState = ActionResult<{ id: string; status: ContentStatus; threadId: string }> | null;

/** Forum pages, the hub widget and the admin queue/badges all show forum data. */
function revalidateForum(): void {
  revalidatePath("/forum", "layout");
  revalidatePath("/hub");
  revalidatePath("/admin", "layout");
}

/** requireUser → (posting gate) → per-user rate limit → task; expected errors become `fail()`. */
async function perform<T>(
  scope: string,
  limits: { limit: number; windowSec: number },
  posting: boolean,
  task: (actor: SessionUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    if (posting) assertCanPost(actor);
    const rate = await rateLimit(`forum:${scope}:${actor.id}`, limits);
    if (!rate.ok) return fail(`You're going a little fast — please try again in ${rate.retryAfterSec}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

const pick = (form: FormData, fields: string[]) => Object.fromEntries(fields.map((field) => [field, form.get(field) ?? undefined]));

function postedMessage(status: ContentStatus, noun: "discussion" | "reply"): string {
  return status === "pending"
    ? `Thanks! A moderator will review your ${noun} soon — until then only you can see it.`
    : noun === "discussion"
      ? "Your discussion is live!"
      : "Reply posted.";
}

export async function createThreadAction(_previous: ThreadActionState, form: FormData): Promise<ThreadActionState> {
  const parsed = parseForm(threadInputSchema, pick(form, ["category", "title", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("thread", { limit: 5, windowSec: 600 }, true, async (actor) => {
    const thread = await createThread(actor, parsed.data);
    revalidateForum();
    return ok({ id: thread.id, status: thread.status }, postedMessage(thread.status, "discussion"));
  });
}

export async function updateThreadAction(_previous: ThreadActionState, form: FormData): Promise<ThreadActionState> {
  const parsed = parseForm(threadEditSchema, pick(form, ["id", "title", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("edit", { limit: 20, windowSec: 600 }, true, async (actor) => {
    const thread = await updateThread(actor, parsed.data);
    revalidateForum();
    return ok(
      thread,
      thread.status === "pending" ? "Changes saved. A moderator will take a look before others see them." : "Changes saved.",
    );
  });
}

export async function deleteThreadAction(id: string): Promise<ActionResult<{ removal: Removal; categorySlug: string | null }>> {
  const parsed = forumIdSchema.safeParse(id);
  if (!parsed.success) return fail("That discussion couldn't be found.");
  return perform("delete", { limit: 20, windowSec: 600 }, false, async (actor) => {
    const result = await deleteThread(actor, parsed.data);
    revalidateForum();
    return ok(
      result,
      result.removal === "placeholder"
        ? "Your discussion was removed. Classmates' replies stay, under a “Removed by the author” note."
        : "Your discussion was deleted.",
    );
  });
}

export async function createReplyAction(_previous: ReplyActionState, form: FormData): Promise<ReplyActionState> {
  const parsed = parseForm(replyInputSchema, pick(form, ["threadId", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("reply", { limit: 10, windowSec: 600 }, true, async (actor) => {
    const reply = await createReply(actor, parsed.data);
    revalidateForum();
    return ok(reply, postedMessage(reply.status, "reply"));
  });
}

export async function updateReplyAction(_previous: ReplyActionState, form: FormData): Promise<ReplyActionState> {
  const parsed = parseForm(replyEditSchema, pick(form, ["id", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("edit", { limit: 20, windowSec: 600 }, true, async (actor) => {
    const reply = await updateReply(actor, parsed.data);
    revalidateForum();
    return ok(
      reply,
      reply.status === "pending" ? "Changes saved. A moderator will take a look before others see them." : "Reply updated.",
    );
  });
}

export async function deleteReplyAction(id: string): Promise<ActionResult<{ threadId: string; threadDeleted: boolean }>> {
  const parsed = forumIdSchema.safeParse(id);
  if (!parsed.success) return fail("That reply couldn't be found.");
  return perform("delete", { limit: 20, windowSec: 600 }, false, async (actor) => {
    const result = await deleteReply(actor, parsed.data);
    revalidateForum();
    return ok({ threadId: result.threadId, threadDeleted: result.threadDeleted }, "Your reply was removed.");
  });
}

export async function setReactionAction(input: ReactionInput): Promise<ActionResult<{ active: boolean; count: number }>> {
  const parsed = parseForm(reactionInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("react", { limit: 60, windowSec: 300 }, true, async (actor) => {
    const result = await setReaction(actor, parsed.data);
    revalidatePath(`/forum/t/${result.threadId}`);
    return ok({ active: result.active, count: result.count });
  });
}

export async function setThreadPinnedAction(input: { id: string; pinned: boolean }): Promise<ActionResult<undefined>> {
  const parsed = parseForm(pinInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("moderate", { limit: 60, windowSec: 600 }, false, async (actor) => {
    if (!can(actor, "content.moderate")) return fail("Only moderators can do that.");
    await setThreadPinned(actor, parsed.data);
    revalidateForum();
    return ok(undefined, parsed.data.pinned ? "Pinned to the top of the category." : "Unpinned.");
  });
}

export async function setThreadLockedAction(input: { id: string; locked: boolean }): Promise<ActionResult<undefined>> {
  const parsed = parseForm(lockInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("moderate", { limit: 60, windowSec: 600 }, false, async (actor) => {
    if (!can(actor, "content.moderate")) return fail("Only moderators can do that.");
    await setThreadLocked(actor, parsed.data);
    revalidateForum();
    return ok(undefined, parsed.data.locked ? "Replies are locked." : "Replies are open again.");
  });
}

const MODERATION_MESSAGES: Record<ContentStatus, string> = {
  published: "Approved — it's visible to members.",
  hidden: "Hidden from members.",
  rejected: "Marked as not approved.",
  pending: "Moved back to the review queue.",
};

/** Approve / hide / restore from the thread page — through the shared, audited `setContentStatus()`. */
export async function moderateForumItemAction(input: ModerateInput): Promise<ActionResult<undefined>> {
  const parsed = parseForm(moderateInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("moderate", { limit: 60, windowSec: 600 }, false, async (actor) => {
    if (!can(actor, "content.moderate")) return fail("Only moderators can do that.");
    // Loaded on demand: the shared queue imports every module's moderation sources, and the forum's
    // everyday actions (posting, replying, reacting) shouldn't depend on all of them loading.
    const { setContentStatus } = await import("@/lib/moderation/queue");
    await setContentStatus(actor, parsed.data.type, parsed.data.id, parsed.data.status, parsed.data.note, {
      sources: moderationSources,
      expectedVersion: parsed.data.version ?? "",
    });
    revalidateForum();
    return ok(undefined, MODERATION_MESSAGES[parsed.data.status]);
  });
}
