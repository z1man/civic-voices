"use server";

import "server-only";
import { redirect } from "next/navigation";
import { fail, ok, UserFacingError, type ActionResult } from "@/lib/actions";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import {
  joinClassWithCode,
  joinOpenClass,
  leaveClass,
  saveDraft,
  takeBackWork,
  turnInWork,
  type Conflict,
  type SavedDraft,
  type TurnedIn,
} from "./mutations";
import { revalidateStudentClass } from "./revalidate";
import { classHref } from "./service";
import type { WorkInput, WorkRef } from "./validation";

/** Rate limits per member: [limit, window seconds]. Wrong class codes have their own limit in `mutations.ts`. */
const LIMITS = {
  join: [20, 10 * 60],
  leave: [20, 10 * 60],
  /** Autosave while typing: about one save per second at most. */
  save: [600, 10 * 60],
  turnIn: [30, 10 * 60],
} as const satisfies Record<string, readonly [number, number]>;

async function limited(scope: keyof typeof LIMITS, actor: SessionUser): Promise<number> {
  const [limit, windowSec] = LIMITS[scope];
  const rate = await rateLimit(`classes:${scope}:${actor.id}`, { limit, windowSec });
  return rate.ok ? 0 : rate.retryAfterSec;
}

async function perform<T>(scope: keyof typeof LIMITS, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    const wait = await limited(scope, actor);
    if (wait) return fail(`You're going fast. Please try again in ${wait}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// Joining & leaving
// ---------------------------------------------------------------------------------------------

/** Join an open class from its "About this class" page. The page turns into the class once it re-renders. */
export async function joinOpenClassAction(classId: string): Promise<ActionResult<{ classId: string }>> {
  return perform("join", async (actor) => {
    const result = await joinOpenClass(actor, { classId });
    revalidateStudentClass();
    return ok({ classId: result.classId }, result.joined ? `You're in! Welcome to ${result.title}.` : `You're already in ${result.title}.`);
  });
}

/** Join with a class code, then open the class (`?joined=1` shows a one-time welcome). */
export async function joinWithCodeAction(code: string): Promise<ActionResult<{ classId: string }>> {
  const result = await perform("join", async (actor) => {
    const { classId } = await joinClassWithCode(actor, code);
    revalidateStudentClass();
    return ok({ classId });
  });
  if (result.ok) redirect(`${classHref(result.data.classId)}?joined=1`);
  return result;
}

/** Leave a class, then go back to the list (`?left=1` shows a one-time message). */
export async function leaveClassAction(classId: string): Promise<ActionResult<{ classId: string }>> {
  const result = await perform("leave", async (actor) => {
    const left = await leaveClass(actor, { classId });
    revalidateStudentClass();
    return ok({ classId: left.classId });
  });
  if (result.ok) redirect("/classes?left=1");
  return result;
}

// ---------------------------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------------------------

export type SaveDraftResult =
  | { ok: true; data: SavedDraft | Conflict }
  /** `retryAfterSec`: worth trying again by itself after that long. `signedOut`: the session ended. */
  | { ok: false; error: string; retryAfterSec?: number; signedOut?: boolean };

/**
 * Autosave. Unlike the other actions it never redirects: a student whose session ended keeps the page and the text
 * they are writing, and sees how to sign in again.
 */
export async function saveDraftAction(input: WorkInput): Promise<SaveDraftResult> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "You're signed out, so this isn't being saved.", signedOut: true };
  try {
    const wait = await limited("save", actor);
    if (wait) return { ok: false, error: "Saving is paused for a moment.", retryAfterSec: wait };
    const saved = await saveDraft(actor, input);
    // Later saves change nothing other pages show, so they skip re-rendering the page under the student's cursor.
    if (saved.status === "saved" && saved.stateChanged) revalidateStudentClass();
    return { ok: true, data: saved };
  } catch (error) {
    if (error instanceof UserFacingError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function turnInWorkAction(input: WorkInput): Promise<ActionResult<TurnedIn | Conflict>> {
  return perform("turnIn", async (actor) => {
    const result = await turnInWork(actor, input);
    if (result.status === "turned_in") revalidateStudentClass();
    return ok(result);
  });
}

export async function takeBackWorkAction(ref: WorkRef): Promise<ActionResult<{ status: "draft" | "returned" }>> {
  return perform("turnIn", async (actor) => {
    const result = await takeBackWork(actor, ref);
    revalidateStudentClass();
    return ok(result, "Your work is back with you. Turn it in again when it's ready.");
  });
}
