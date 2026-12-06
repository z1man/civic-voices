"use server";

import "server-only";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import type { LogStatus } from "./constants";
import { createLog, deleteLog, reviewLog, saveOpportunity, setOpportunityActive, updateLog } from "./mutations";
import { revalidateVolunteer } from "./revalidate";
import { hoursLabel } from "./service";
import { logIdSchema, logInputSchema, opportunityInputSchema, reviewInputSchema, setActiveSchema } from "./validation";

export type LogFormState = ActionResult<{ id: string; at: number }> | null;
export type OpportunityFormState = ActionResult<{ id: string; created: boolean }> | null;
export type ReviewActionResult = ActionResult<{ status: LogStatus }>;

const LOG_FIELDS = ["opportunityId", "organization", "activity", "servedOn", "hours", "reflection"];
const LISTING_FIELDS = [
  "org", "title", "description", "category", "ageRequirement", "minAge", "maxAge", "withAdultUnder", "location", "url", "verifiedAt", "notes",
];

async function perform<T>(
  scope: string,
  limit: number,
  windowSec: number,
  task: (actor: SessionUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    const rate = await rateLimit(`volunteer:${scope}:${actor.id}`, { limit, windowSec });
    if (!rate.ok) return fail(`That's a lot at once. Please try again in ${rate.retryAfterSec}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

function fields(form: FormData, names: string[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => [name, form.get(name) ?? undefined]));
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export async function logHoursAction(_previous: LogFormState, form: FormData): Promise<LogFormState> {
  const input = fields(form, LOG_FIELDS);
  const parsed = parseForm(logInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("log", 20, 60 * 60, async (actor) => {
    const { id } = await createLog(actor, input);
    revalidateVolunteer();
    return ok({ id, at: Date.now() }, `Logged ${hoursLabel(parsed.data.hours)}! The club advisor will review your entry soon.`);
  });
}

export async function updateLogAction(_previous: LogFormState, form: FormData): Promise<LogFormState> {
  const input = { ...fields(form, LOG_FIELDS), id: form.get("id") ?? undefined };
  const id = logIdSchema.safeParse(input.id);
  if (!id.success) return fail("That entry could not be found.");
  const parsed = parseForm(logInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("edit", 60, 10 * 60, async (actor) => {
    await updateLog(actor, input);
    revalidateVolunteer();
    return ok({ id: id.data, at: Date.now() }, "Saved. Your entry is still waiting for review.");
  });
}

export async function deleteLogAction(id: string): Promise<ActionResult> {
  const parsed = logIdSchema.safeParse(id);
  if (!parsed.success) return fail("That entry could not be found.");
  return perform("edit", 60, 10 * 60, async (actor) => {
    await deleteLog(actor, parsed.data);
    revalidateVolunteer();
    return ok(undefined, "Entry deleted.");
  });
}

// ---------------------------------------------------------------------------------------------
// Club advisor (`volunteer.approve`)
// ---------------------------------------------------------------------------------------------

export async function reviewLogAction(input: { id: string; decision: "approve" | "reject"; note?: string; version: string }): Promise<ReviewActionResult> {
  const parsed = reviewInputSchema.safeParse({ id: input?.id, decision: input?.decision, note: input?.note ?? "", version: input?.version });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the note.");
  // The review console always says which version of the entry it decided on.
  if (!parsed.data.version) return fail("Reload the page and try again.");
  return perform<{ status: LogStatus }>("review", 200, 10 * 60, async (actor) => {
    const result = await reviewLog(actor, parsed.data);
    revalidateVolunteer();
    if (result.status === "approved") {
      const earned = result.reward.xp > 0 ? ` (+${result.reward.xp} XP)` : "";
      return ok({ status: result.status }, `Approved ${hoursLabel(result.hours)}${earned}. The member was notified.`);
    }
    return ok({ status: result.status }, "Marked not approved. The member was notified with your note.");
  });
}

export async function saveOpportunityAction(_previous: OpportunityFormState, form: FormData): Promise<OpportunityFormState> {
  const id = form.get("id");
  const input = { ...fields(form, LISTING_FIELDS), id: typeof id === "string" && id ? id : undefined };
  const parsed = parseForm(opportunityInputSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("listing", 60, 10 * 60, async (actor) => {
    const saved = await saveOpportunity(actor, input);
    revalidateVolunteer();
    return ok(saved, saved.created ? "Listing added. Members can see it now." : "Changes saved.");
  });
}

export async function setOpportunityActiveAction(id: string, active: boolean): Promise<ActionResult<{ active: boolean }>> {
  const parsed = setActiveSchema.safeParse({ id, active });
  if (!parsed.success) return fail("That opportunity could not be found.");
  return perform("listing", 60, 10 * 60, async (actor) => {
    const result = await setOpportunityActive(actor, parsed.data);
    revalidateVolunteer();
    return ok({ active: result.active }, result.active ? "Restored. Members can see this listing again." : "Archived. Members won't see this listing anymore.");
  });
}
