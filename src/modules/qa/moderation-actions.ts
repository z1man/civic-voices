"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { QA_ANSWER_TYPE, QA_QUESTION_TYPE } from "./constants";
import { qaIdSchema } from "./validation";

// Separate from ./actions, and the queue is imported lazily: the shared registry loads every module's
// moderation sources, so Q&A pages only depend on it when a moderator actually approves or hides.

const moderateSchema = z.object({
  type: z.enum([QA_QUESTION_TYPE, QA_ANSWER_TYPE]),
  id: qaIdSchema,
  status: z.enum(["published", "hidden"]),
  version: z.string().max(100).optional(),
}).strict();

/** Inline moderator tools (approve / hide / restore) — the shared queue audits and notifies the author. */
export async function moderateQaAction(input: { type: string; id: string; status: "published" | "hidden"; version?: string }): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return fail("That item could not be found.");
  if (!can(actor, "content.moderate")) return fail("Only moderators can do that.");
  try {
    const rate = await rateLimit(`qa:moderate:${actor.id}`, { limit: 60, windowSec: 600 });
    if (!rate.ok) return fail(`You're going fast — please try again in ${rate.retryAfterSec}s.`);
    const { setContentStatus } = await import("@/lib/moderation/queue");
    const item = await setContentStatus(actor, parsed.data.type, parsed.data.id, parsed.data.status, undefined, {
      expectedVersion: parsed.data.version ?? "",
    });
    const questionId = item?.href.match(/^\/qa\/([0-9a-f-]{36})/i)?.[1];
    for (const path of ["/qa", "/hub", "/admin", "/admin/moderation"]) revalidatePath(path);
    if (questionId) revalidatePath(`/qa/${questionId}`);
    return ok(undefined, parsed.data.status === "hidden"
      ? "Hidden. Members no longer see it; the author sees a “Hidden” badge."
      : "Published. Members can see it now.");
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}
