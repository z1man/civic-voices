"use server";

import "server-only";
import { redirect } from "next/navigation";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { setContentStatus } from "@/lib/moderation/queue";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { writeDeniedReason } from "./access";
import {
  deletePost,
  FlaggedContentError,
  publishPost,
  requestTakedown,
  reviewPost,
  savePostDraft,
  submitPost,
  SUBMIT_TOO_SHORT,
  unpublishPost,
  updatePublishedPost,
  withdrawPost,
  type SavedPost,
} from "./mutations";
import { revalidateBlog } from "./revalidate";
import { hasEnoughToSubmit } from "./service";
import { postIdSchema, publishActionSchema, restoreActionSchema, reviewDecisionSchema, savePostSchema, staffEditSchema, unpublishSchema } from "./validation";

export type SavePostState = ActionResult<SavedPost> | null;
export type StaffEditState = ActionResult<{ id: string }> | null;

type Gate = (user: SessionUser) => string | null;

const anyMember: Gate = () => null;
const writers: Gate = (user) => writeDeniedReason(user);
const reviewers: Gate = (user) => (can(user, "blog.publish") ? null : "Only student leaders and the advisor can review blog posts.");
const moderators: Gate = (user) => (can(user, "content.moderate") ? null : "Only moderators can do that.");

/** requireUser → gate → per-user rate limit → task; expected failures become `fail(…)`. */
async function perform<T>(
  rule: { scope: string; limit: number; windowSec: number },
  gate: Gate,
  task: (user: SessionUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const user = await requireUser();
  try {
    const denied = gate(user);
    if (denied) return fail(denied);
    const rate = await rateLimit(`blog:${rule.scope}:${user.id}`, { limit: rule.limit, windowSec: rule.windowSec });
    if (!rate.ok) return fail(`You're moving fast — please try again in ${rate.retryAfterSec}s.`);
    return await task(user);
  } catch (error) {
    if (error instanceof FlaggedContentError) return fail(error.message, { acknowledgeFlags: [error.message] });
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

function postFields(form: FormData) {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : undefined;
  };
  return {
    id: text("id"),
    title: text("title"),
    excerpt: text("excerpt"),
    body: text("body"),
    coverEmoji: text("coverEmoji"),
    tone: text("tone"),
    tags: form.getAll("tags").filter((value): value is string => typeof value === "string"),
  };
}

// ---------------------------------------------------------------------------------------------
// Blog Studio (authors)
// ---------------------------------------------------------------------------------------------

/**
 * Save a draft (`intent=save`) or save + submit it for review (`intent=submit`). New posts and
 * submissions redirect to the post's studio page; saving an existing draft returns the result.
 */
export async function savePostAction(_previous: SavePostState, form: FormData): Promise<SavePostState> {
  const parsed = parseForm(savePostSchema, { ...postFields(form), intent: form.get("intent") ?? undefined });
  if (!parsed.success) return parsed.result;
  const { intent, ...input } = parsed.data;
  if (intent === "submit" && !hasEnoughToSubmit(input.body)) return fail(SUBMIT_TOO_SHORT, { body: [SUBMIT_TOO_SHORT] });

  const result = await perform(
    intent === "submit" ? { scope: "submit", limit: 10, windowSec: 60 * 60 } : { scope: "save", limit: 60, windowSec: 10 * 60 },
    writers,
    async (user) => {
      const saved = intent === "submit" ? await submitPost(user, input) : await savePostDraft(user, input);
      revalidateBlog({ id: saved.id });
      return ok(saved, intent === "submit" ? "Sent for review! We'll let you know when a reviewer replies." : "Draft saved.");
    },
  );
  if (result.ok && (intent === "submit" || form.get("isNew") === "1")) {
    redirect(`/studio/blog/${result.data.id}?${intent === "submit" ? "submitted" : "saved"}=1`);
  }
  return result;
}

export async function withdrawPostAction(id: string): Promise<ActionResult> {
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail("That post could not be found.");
  return perform({ scope: "withdraw", limit: 30, windowSec: 10 * 60 }, anyMember, async (user) => {
    await withdrawPost(user, parsed.data);
    revalidateBlog({ id: parsed.data });
    return ok(undefined, "Withdrawn — it's a draft again, so you can keep editing.");
  });
}

export async function deletePostAction(id: string): Promise<ActionResult> {
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail("That post could not be found.");
  return perform({ scope: "delete", limit: 30, windowSec: 10 * 60 }, anyMember, async (user) => {
    await deletePost(user, parsed.data);
    // No revalidation: only unpublished posts can be deleted (nothing public changes), and refreshing the
    // page the writer is on would flash "not found" before the client moves on to /studio/blog.
    return ok(undefined, "Post deleted.");
  });
}

export async function requestTakedownAction(id: string): Promise<ActionResult> {
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail("That post could not be found.");
  return perform({ scope: "takedown", limit: 5, windowSec: 60 * 60 }, anyMember, async (user) => {
    const { alreadyRequested } = await requestTakedown(user, parsed.data);
    revalidateBlog({ id: parsed.data });
    return ok(
      undefined,
      alreadyRequested ? "Your request is already with the reviewers." : "Request sent. A reviewer will take the post down soon.",
    );
  });
}

// ---------------------------------------------------------------------------------------------
// Review console (`blog.publish`)
// ---------------------------------------------------------------------------------------------

const REVIEW_RATE = { scope: "review", limit: 60, windowSec: 10 * 60 };

export async function publishPostAction(input: { id: string; acknowledgeFlags?: boolean; version: string }): Promise<ActionResult<{ slug: string }>> {
  const parsed = parseForm(publishActionSchema, input);
  if (!parsed.success) return parsed.result;
  return perform(REVIEW_RATE, reviewers, async (user) => {
    const { id, slug } = await publishPost(user, parsed.data);
    revalidateBlog({ id, slug });
    return ok({ slug }, "Published! It's live on the club blog.");
  });
}

export async function reviewPostAction(input: { id: string; decision: "changes_requested" | "declined"; note: string }): Promise<ActionResult> {
  const parsed = parseForm(reviewDecisionSchema, input);
  if (!parsed.success) return parsed.result;
  return perform(REVIEW_RATE, reviewers, async (user) => {
    const { id, status } = await reviewPost(user, parsed.data);
    revalidateBlog({ id });
    return ok(
      undefined,
      status === "changes_requested" ? "Note sent — the writer can edit and submit again." : "Declined — the writer will see your note.",
    );
  });
}

export async function unpublishPostAction(input: { id: string; note?: string }): Promise<ActionResult> {
  const parsed = parseForm(unpublishSchema, input);
  if (!parsed.success) return parsed.result;
  return perform(REVIEW_RATE, reviewers, async (user) => {
    const { id, slug, asked } = await unpublishPost(user, parsed.data);
    revalidateBlog({ id, slug });
    // It is the writer's private draft now, so the page the reviewer is on doesn't exist anymore.
    if (asked) redirect("/admin/blog?takendown=1");
    return ok(undefined, "Unpublished — the post is back with its writer.");
  });
}

/** Restore a post a moderator hid (e.g. after a report). Goes through the shared queue (audited, no self-moderation). */
export async function restorePostAction(input: { id: string; version: string }): Promise<ActionResult> {
  const parsed = parseForm(restoreActionSchema, input);
  if (!parsed.success) return parsed.result;
  return perform(REVIEW_RATE, moderators, async (user) => {
    const { id, version } = parsed.data;
    await setContentStatus(user, "blog_post", id, "published", "Restored from Blog review", { notifyAuthor: false, expectedVersion: version });
    revalidateBlog({ id });
    return ok(undefined, "Restored — moderators no longer hide this post.");
  });
}

/** Reviewers edit a published post (title, summary, body, cover, topics). Redirects back to the review page. */
export async function staffEditPostAction(_previous: StaffEditState, form: FormData): Promise<StaffEditState> {
  const parsed = parseForm(staffEditSchema, { ...postFields(form), acknowledgeFlags: form.get("acknowledgeFlags") ?? undefined });
  if (!parsed.success) return parsed.result;
  const result = await perform({ scope: "edit", limit: 30, windowSec: 10 * 60 }, reviewers, async (user) => {
    const { id, slug } = await updatePublishedPost(user, parsed.data);
    revalidateBlog({ id, slug });
    return ok({ id }, "Changes are live.");
  });
  if (result.ok) redirect(`/admin/blog/${result.data.id}?edited=1`);
  return result;
}
