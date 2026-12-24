"use server";

import "server-only";
import { redirect } from "next/navigation";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import { rateLimit } from "@/lib/rate-limit";
import {
  askForFeedback,
  createDraft,
  deleteDraft,
  deleteReview,
  finishDraft,
  FlaggedTextError,
  markFeedbackSeen,
  NewerVersionError,
  reopenDraft,
  resolveConflict,
  restoreVersion,
  saveReview,
  saveVersion,
  sendToBlog,
  StaleDraftError,
  takeBack,
  type ReplacedText,
  type SharedResult,
} from "./mutations";
import { revalidateWriting } from "./revalidate";
import { draftHref } from "./service";
import type { DraftSnapshot } from "./types";
import {
  draftRevisionSchema,
  newDraftSchema,
  resolveConflictSchema,
  restoreVersionSchema,
  reviewInputSchema,
  saveVersionSchema,
  shareDraftSchema,
  writingIdSchema,
  type ResolveConflictInput,
  type ReviewInput,
} from "./validation";

/** What a refused action can carry back, so the page can explain it and nothing typed gets lost. */
type Refusal = {
  /** The newer stored text: another tab or device saved it. */
  current?: DraftSnapshot;
  /** Automatic text-check hits to look at before sharing. */
  flags?: string[];
  /** The writer shared a newer version while this reader was typing. */
  newer?: boolean;
};
export type EditorResult<T = undefined> = ActionResult<T> & Refusal;
export type NewDraftState = ActionResult<{ id: string }> | null;

const NOT_FOUND = "That piece could not be found.";

/** Rate-limit, run, and turn expected failures into friendly results. */
async function guarded<T>(actor: SessionUser, scope: string, limit: number, task: () => Promise<ActionResult<T>>): Promise<EditorResult<T>> {
  try {
    const rate = await rateLimit(`writing:${scope}:${actor.id}`, { limit, windowSec: 600 });
    if (!rate.ok) return fail(`You're going fast. Please try again in ${rate.retryAfterSec}s.`);
    return await task();
  } catch (error) {
    if (error instanceof StaleDraftError) return { ...fail(error.message), current: error.current };
    if (error instanceof FlaggedTextError) return { ...fail(error.message), flags: error.flags };
    if (error instanceof NewerVersionError) return { ...fail(error.message), newer: true };
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

const value = (form: FormData, name: string) => {
  const entry = form.get(name);
  return typeof entry === "string" && entry !== "" ? entry : undefined;
};

/** Start a draft and open it in the editor. */
export async function createDraftAction(_previous: NewDraftState, form: FormData): Promise<NewDraftState> {
  const actor = await requireUser();
  const parsed = parseForm(newDraftSchema, {
    id: value(form, "id"),
    promptId: value(form, "promptId"),
    title: value(form, "title"),
    genre: value(form, "genre"),
    wordTarget: value(form, "wordTarget"),
  });
  if (!parsed.success) return parsed.result;
  const result = await guarded(actor, "create", 20, async () => {
    const draft = await createDraft(actor, parsed.data);
    revalidateWriting();
    return ok(draft);
  });
  if (result.ok) redirect(draftHref(result.data.id));
  return result;
}

export async function saveVersionAction(input: { id: string; revision: number; note?: string }): Promise<EditorResult<{ number: number; created: boolean }>> {
  const actor = await requireUser();
  const parsed = parseForm(saveVersionSchema, input);
  if (!parsed.success) return parsed.result;
  return guarded(actor, "version", 40, async () => {
    const saved = await saveVersion(actor, parsed.data);
    revalidateWriting(parsed.data.id);
    return ok(saved, saved.created ? `Saved as version ${saved.number}.` : `Nothing changed since version ${saved.number}, so that one still stands.`);
  });
}

export async function restoreVersionAction(input: { id: string; revision: number; number: number }): Promise<EditorResult<ReplacedText>> {
  const actor = await requireUser();
  const parsed = parseForm(restoreVersionSchema, input);
  if (!parsed.success) return parsed.result;
  return guarded(actor, "restore", 40, async () => {
    const restored = await restoreVersion(actor, parsed.data);
    revalidateWriting(parsed.data.id);
    return ok(
      restored,
      `Version ${parsed.data.number} is back.${restored.savedAs ? ` The text you had is saved as version ${restored.savedAs}.` : ""}`,
    );
  });
}

/** Two tabs changed the same piece: keep one text, save the other as a version. */
export async function resolveConflictAction(input: ResolveConflictInput): Promise<EditorResult<ReplacedText>> {
  const actor = await requireUser();
  const parsed = parseForm(resolveConflictSchema, input);
  if (!parsed.success) return parsed.result;
  return guarded(actor, "restore", 40, async () => {
    const resolved = await resolveConflict(actor, parsed.data);
    revalidateWriting(parsed.data.id);
    return ok(resolved, resolved.savedAs ? `Done. The other text is saved as version ${resolved.savedAs}.` : "Done. Both copies say the same now.");
  });
}

export async function askForFeedbackAction(input: {
  id: string;
  revision: number;
  focus?: string;
  acknowledgeFlags?: boolean;
}): Promise<EditorResult<SharedResult>> {
  const actor = await requireUser();
  const parsed = parseForm(shareDraftSchema, input);
  if (!parsed.success) return parsed.result;
  return guarded(actor, "share", 15, async () => {
    const shared = await askForFeedback(actor, parsed.data);
    revalidateWriting(parsed.data.id);
    return ok(
      shared,
      shared.status === "published"
        ? `Version ${shared.version} is with readers. We'll tell you when feedback comes in.`
        : `Version ${shared.version} is ready. A moderator reads it first, then members can.`,
    );
  });
}

export async function takeBackAction(id: string): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return fail(NOT_FOUND);
  return guarded(actor, "share", 30, async () => {
    await takeBack(actor, parsed.data);
    revalidateWriting(parsed.data);
    return ok(undefined, "Taken back. Members can't read it any more.");
  });
}

export async function finishDraftAction(input: { id: string; revision: number }): Promise<EditorResult> {
  const actor = await requireUser();
  const parsed = parseForm(draftRevisionSchema, input);
  if (!parsed.success) return parsed.result;
  return guarded(actor, "stage", 30, async () => {
    await finishDraft(actor, parsed.data);
    revalidateWriting(parsed.data.id);
    return ok(undefined, "Finished. Well done!");
  });
}

export async function reopenDraftAction(id: string): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return fail(NOT_FOUND);
  return guarded(actor, "stage", 30, async () => {
    await reopenDraft(actor, parsed.data);
    revalidateWriting(parsed.data);
    return ok(undefined, "Reopened. You can keep editing.");
  });
}

export async function sendToBlogAction(id: string): Promise<ActionResult<{ href: string }>> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return fail(NOT_FOUND);
  return guarded(actor, "blog", 10, async () => {
    const { href, created } = await sendToBlog(actor, parsed.data);
    revalidateWriting(parsed.data);
    return ok({ href }, created ? "Your piece is a private draft in Blog Studio now." : "This piece is already in Blog Studio.");
  });
}

export async function deleteDraftAction(id: string): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return fail(NOT_FOUND);
  return guarded(actor, "delete", 40, async () => {
    await deleteDraft(actor, parsed.data);
    // No revalidation: it would re-render the page of the deleted draft as "not found" before the client moves on.
    return ok(undefined, "Deleted.");
  });
}

export async function saveReviewAction(input: ReviewInput): Promise<EditorResult<{ id: string; status: ContentStatus }>> {
  const actor = await requireUser();
  const parsed = parseForm(reviewInputSchema, input);
  if (!parsed.success) return parsed.result;
  const result = await guarded(actor, "review", 20, async () => {
    const saved = await saveReview(actor, parsed.data);
    revalidateWriting(parsed.data.draftId);
    return ok(
      saved,
      saved.status === "published"
        ? "Sent. The writer can read your feedback now."
        : "Thank you! A moderator checks it first, then the writer can read it.",
    );
  });
  // Sends the newer version back with the answer; the reader's notes stay in the form.
  if (result.newer) revalidateWriting(parsed.data.draftId);
  return result;
}

export async function deleteReviewAction(id: string): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return fail("That feedback could not be found.");
  return guarded(actor, "delete", 40, async () => {
    const { draftId } = await deleteReview(actor, parsed.data);
    revalidateWriting(draftId);
    return ok(undefined, "Your feedback was deleted.");
  });
}

/** Clears the "New" markers. Silent, and without revalidation so the markers stay visible while the writer reads. */
export async function markFeedbackSeenAction(id: string): Promise<void> {
  const actor = await requireUser();
  const parsed = writingIdSchema.safeParse(id);
  if (!parsed.success) return;
  await guarded(actor, "seen", 60, async () => {
    await markFeedbackSeen(actor, parsed.data);
    return ok(undefined);
  });
}
