"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { controlSession, createSession, joinSession, submitAnswer } from "./mutations";
import type { RoomReference } from "./types";
import { createSessionSchema, hostCommandSchema, joinSessionSchema, submitAnswerSchema } from "./validation";

export async function createSessionAction(formData: FormData): Promise<ActionResult<RoomReference>> {
  const viewer = await requireUser();
  if (!can(viewer, "live.host")) return fail("Only club hosts can create a live quiz.");
  const parsed = parseForm(createSessionSchema, formData);
  if (!parsed.success) return parsed.result;
  const limit = await rateLimit(`live:create:${viewer.id}`, { limit: 6, windowSec: 600 });
  if (!limit.ok) return fail(`Please wait ${limit.retryAfterSec}s before creating another room.`);
  try {
    const result = await createSession(viewer, parsed.data);
    revalidatePath("/live");
    return ok(result);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export async function joinSessionAction(formData: FormData): Promise<ActionResult<RoomReference>> {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) return fail("An active club account is required.");
  const parsed = parseForm(joinSessionSchema, formData);
  if (!parsed.success) return parsed.result;
  const limit = await rateLimit(`live:join:${viewer.id}`, { limit: 12, windowSec: 60 });
  if (!limit.ok) return fail(`Please wait ${limit.retryAfterSec}s before trying another PIN.`);
  try {
    const result = await joinSession(viewer, parsed.data);
    revalidatePath("/live");
    revalidatePath(`/live/${result.sessionId}`);
    return ok(result);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export async function controlSessionAction(input: unknown): Promise<ActionResult<RoomReference>> {
  const viewer = await requireUser();
  if (!can(viewer, "live.host")) return fail("Only this room's host can control the quiz.");
  const parsed = hostCommandSchema.safeParse(input);
  if (!parsed.success) return fail("That control is out of date. Refresh the room and try again.");
  const limit = await rateLimit(`live:control:${viewer.id}`, { limit: 90, windowSec: 60 });
  if (!limit.ok) return fail(`Please wait ${limit.retryAfterSec}s before using another control.`);
  try {
    const result = await controlSession(viewer, parsed.data);
    revalidatePath(`/live/${result.sessionId}`);
    revalidatePath("/live");
    return ok(result);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

export async function submitAnswerAction(input: unknown): Promise<ActionResult<{ accepted: true; questionId: string }>> {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) return fail("An active club account is required.");
  const parsed = submitAnswerSchema.safeParse(input);
  if (!parsed.success) return fail("Choose a valid answer for the current question.");
  const limit = await rateLimit(`live:answer:${viewer.id}`, { limit: 90, windowSec: 60 });
  if (!limit.ok) return fail(`Please wait ${limit.retryAfterSec}s before sending another answer.`);
  try {
    const result = await submitAnswer(viewer, parsed.data);
    revalidatePath(`/live/${parsed.data.sessionId}`);
    return ok(result);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}
