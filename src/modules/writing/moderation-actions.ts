"use server";

import "server-only";
import { z } from "zod";
import { fail, ok, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { WRITING_REVIEW_TYPE, WRITING_SHARE_TYPE } from "./constants";
import { revalidateWriting } from "./revalidate";
import { writingIdSchema } from "./validation";

// Separate from ./actions, and the queue is imported lazily: the shared registry loads every module's moderation
// sources, so the Writing Lab only depends on it when a moderator decides something.

const moderateSchema = z
  .object({
    type: z.enum([WRITING_SHARE_TYPE, WRITING_REVIEW_TYPE]),
    id: writingIdSchema,
    status: z.enum(["published", "hidden"]),
    version: z.string().max(100).optional(),
  })
  .strict();

/** Approve, hide or restore from the reading page. The shared queue audits the decision and notifies the author. */
export async function moderateWritingAction(input: {
  type: string;
  id: string;
  status: "published" | "hidden";
  /** Fingerprint of the text on the moderator's screen: approving something that changed since is refused. */
  version?: string;
}): Promise<ActionResult> {
  const actor = await requireUser();
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return fail("That item could not be found.");
  if (!can(actor, "content.moderate")) return fail("Only moderators can do that.");
  try {
    const rate = await rateLimit(`writing:moderate:${actor.id}`, { limit: 60, windowSec: 600 });
    if (!rate.ok) return fail(`You're going fast — please try again in ${rate.retryAfterSec}s.`);
    const { setContentStatus } = await import("@/lib/moderation/queue");
    const item = await setContentStatus(actor, parsed.data.type, parsed.data.id, parsed.data.status, undefined, {
      expectedVersion: parsed.data.version ?? "",
    });
    revalidateWriting(item?.href.match(/^\/writing\/review\/([0-9a-f-]{36})/i)?.[1]);
    return ok(
      undefined,
      parsed.data.status === "hidden"
        ? "Hidden. The person who wrote it still sees it with a “Hidden” badge."
        : parsed.data.type === WRITING_SHARE_TYPE
          ? "Approved. Members can read it and give feedback now."
          : "Approved. The writer can read this feedback now.",
    );
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}
