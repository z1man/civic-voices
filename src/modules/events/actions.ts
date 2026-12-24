"use server";

import "server-only";
import { redirect } from "next/navigation";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import type { BadgeId } from "@/lib/badges/catalog";
import type { ContentStatus } from "@/lib/moderation/types";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import { EVENT_IDEA_TYPE, type CheckInDuration, type IdeaOutcome } from "./constants";
import { createIdea, deleteIdea, setIdeaOutcome, updateIdea, voteForIdea } from "./idea-mutations";
import { moderationSources } from "./moderation";
import { cancelSignUp, checkInWithCode, setHelping, signUp, type CancelResult, type HelpingResult, type SignUpResult } from "./mutations";
import { revalidateEvents } from "./revalidate";
import { eventWhen, staffHref } from "./service";
import {
  assignHelper,
  cancelEvent,
  closeCheckIn,
  createEvent,
  deleteDraft,
  deleteRole,
  duplicateEvent,
  EditConflictError,
  giveSpot,
  openCheckIn,
  publishEvent,
  removeHelper,
  removeSignUp,
  restoreEvent,
  saveRecap,
  saveRole,
  sendReminder,
  setAttendance,
  updateEvent,
  type AttendanceChange,
  type UpdateResult,
} from "./staff-mutations";
import {
  createEventSchema,
  createIdeaSchema,
  ideaModerationSchema,
  recapSchema,
  roleSchema,
  updateEventSchema,
  updateIdeaSchema,
  type EventFormValues,
} from "./validation";

/** Rate limits per person: [limit, window seconds]. Check-in attempts are limited inside `checkInWithCode`. */
const LIMITS = {
  signUp: [20, 10 * 60],
  helping: [40, 10 * 60],
  idea: [5, 60 * 60],
  ideaEdit: [30, 10 * 60],
  vote: [60, 10 * 60],
  create: [20, 60 * 60],
  edit: [120, 10 * 60],
  people: [200, 10 * 60],
  checkIn: [40, 10 * 60],
  attendance: [400, 10 * 60],
  moderate: [60, 10 * 60],
} as const satisfies Record<string, readonly [number, number]>;

/** Signed-in user → rate limit → task. Expected failures become `fail()`; an edit conflict marks the `version` field. */
async function perform<T>(scope: keyof typeof LIMITS | null, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    if (scope) {
      const [limit, windowSec] = LIMITS[scope];
      const rate = await rateLimit(`events:${scope}:${actor.id}`, { limit, windowSec });
      if (!rate.ok) return fail(`You're going fast. Please try again in ${rate.retryAfterSec}s.`);
    }
    return await task(actor);
  } catch (error) {
    if (error instanceof EditConflictError) return fail(error.message, { version: ["conflict"] });
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

function fields(form: FormData, names: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => [name, form.get(name) ?? undefined]));
}

/** " 3 people were told." */
const told = (count: number) => (count > 0 ? ` ${plural(count, "person was", "people were")} told.` : "");

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export async function signUpAction(eventId: string): Promise<ActionResult<SignUpResult>> {
  return perform("signUp", async (actor) => {
    const result = await signUp(actor, { eventId });
    revalidateEvents(result.slug);
    const place = `number ${result.position} on the waitlist`;
    const message =
      result.status === "waitlisted"
        ? result.already
          ? `You're already ${place}.`
          : `The event is full, so you're ${place}. We'll tell you if a spot opens up.`
        : result.already
          ? "You already have a spot."
          : `You're signed up.${result.xp > 0 ? ` +${result.xp} XP` : ""}`;
    return ok(result, message);
  });
}

export async function cancelSignUpAction(eventId: string): Promise<ActionResult<CancelResult>> {
  return perform("signUp", async (actor) => {
    const result = await cancelSignUp(actor, { eventId });
    revalidateEvents(result.slug);
    const message =
      result.gaveUp === "spot"
        ? `Your spot is cancelled.${result.roles.length > 0 ? " You're off the helper list, too." : ""}`
        : result.gaveUp === "place"
          ? "You left the waitlist."
          : "You weren't signed up.";
    return ok(result, message);
  });
}

export async function setHelpingAction(eventId: string, roleId: string, helping: boolean): Promise<ActionResult<HelpingResult>> {
  return perform("helping", async (actor) => {
    const result = await setHelping(actor, { eventId, roleId, helping: helping === true });
    revalidateEvents(result.slug);
    return ok(result, result.helping ? `Thank you! You're helping with “${result.role}”.` : `You gave back “${result.role}”.`);
  });
}

export type CheckInSuccess = {
  slug: string;
  title: string;
  when: string;
  already: boolean;
  xp: number;
  levelUp: boolean;
  newLevel: number;
  badges: BadgeId[];
};
export type CheckInState = ActionResult<CheckInSuccess> | null;

export async function checkInAction(_previous: CheckInState, form: FormData): Promise<CheckInState> {
  return perform(null, async (actor) => {
    const { event, ...result } = await checkInWithCode(actor, { code: String(form.get("code") ?? "") });
    if (!result.already) revalidateEvents(event.slug);
    return ok(
      { slug: event.slug, title: event.title, when: eventWhen(event), ...result },
      result.already ? "You're already checked in." : "You're checked in.",
    );
  });
}

// ---------------------------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------------------------

export type IdeaFormState = ActionResult<{ id: string; status: ContentStatus }> | null;

export async function createIdeaAction(_previous: IdeaFormState, form: FormData): Promise<IdeaFormState> {
  const parsed = parseForm(createIdeaSchema, fields(form, ["title", "details"]));
  if (!parsed.success) return parsed.result;
  return perform("idea", async (actor) => {
    const idea = await createIdea(actor, parsed.data);
    revalidateEvents();
    return ok(idea, idea.status === "pending" ? "Thank you! A moderator reads it first. Until then, only you can see it." : "Thank you! Your idea is on the board.");
  });
}

export async function updateIdeaAction(_previous: IdeaFormState, form: FormData): Promise<IdeaFormState> {
  const parsed = parseForm(updateIdeaSchema, fields(form, ["ideaId", "title", "details"]));
  if (!parsed.success) return parsed.result;
  return perform("ideaEdit", async (actor) => {
    const idea = await updateIdea(actor, parsed.data);
    revalidateEvents();
    return ok(idea, idea.status === "pending" ? "Saved. A moderator reads the new version before others see it." : "Your idea is updated.");
  });
}

export async function deleteIdeaAction(ideaId: string): Promise<ActionResult<undefined>> {
  return perform("ideaEdit", async (actor) => {
    await deleteIdea(actor, { ideaId });
    revalidateEvents();
    return ok(undefined, "Your idea is deleted.");
  });
}

export async function voteForIdeaAction(ideaId: string, voted: boolean): Promise<ActionResult<{ voted: boolean; votes: number }>> {
  return perform("vote", async (actor) => {
    const result = await voteForIdea(actor, { ideaId, voted: voted === true });
    revalidateEvents();
    return ok(result);
  });
}

export async function setIdeaOutcomeAction(ideaId: string, outcome: Exclude<IdeaOutcome, "planned">, note = ""): Promise<ActionResult<undefined>> {
  return perform("edit", async (actor) => {
    await setIdeaOutcome(actor, { ideaId, outcome, note });
    revalidateEvents();
    return ok(undefined, outcome === "declined" ? "Your answer is on the board." : "The idea is open for votes again.");
  });
}

const MODERATED: Record<ContentStatus, string> = {
  published: "Approved. It's on the board now.",
  hidden: "Hidden from members.",
  rejected: "Marked as not approved.",
  pending: "Moved back to review.",
};

/**
 * Approve or hide an idea from the board, through the shared, audited queue. `version` is the text the moderator
 * read: approving is refused when the author changed it since.
 */
export async function moderateIdeaAction(ideaId: string, status: ContentStatus, version?: string): Promise<ActionResult<undefined>> {
  const parsed = parseForm(ideaModerationSchema, { ideaId, status, version });
  if (!parsed.success) return parsed.result;
  return perform("moderate", async (actor) => {
    // Loaded on demand: the shared queue imports every module's moderation sources.
    const { setContentStatus } = await import("@/lib/moderation/queue");
    await setContentStatus(actor, EVENT_IDEA_TYPE, parsed.data.ideaId, parsed.data.status, undefined, {
      sources: moderationSources,
      expectedVersion: parsed.data.version ?? "",
    });
    revalidateEvents();
    return ok(undefined, MODERATED[parsed.data.status]);
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: the event (each service checks the permission again)
// ---------------------------------------------------------------------------------------------

/** The console's forms send their values as plain data. Like any input, it is validated here and again in the service. */
export async function createEventAction(input: EventFormValues & { ideaId?: string }): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(createEventSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("create", async (actor) => {
    const event = await createEvent(actor, input);
    revalidateEvents(event.slug);
    return ok({ id: event.id });
  });
}

export async function updateEventAction(input: EventFormValues & { eventId: string; version: number }): Promise<ActionResult<UpdateResult>> {
  const parsed = parseForm(updateEventSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("edit", async (actor) => {
    const result = await updateEvent(actor, input);
    revalidateEvents(result.slug);
    const promoted = result.promoted > 0 ? ` ${plural(result.promoted, "person", "people")} moved off the waitlist.` : "";
    return ok(result, `Changes saved.${told(result.notified)}${promoted}`);
  });
}

/** `version` is the one on the organizer's screen, here and in `restoreEventAction`. */
export async function publishEventAction(input: { eventId: string; version: number; notify: boolean }): Promise<ActionResult<{ slug: string }>> {
  return perform("edit", async (actor) => {
    const result = await publishEvent(actor, input);
    revalidateEvents(result.slug);
    return ok({ slug: result.slug }, `The event is published.${told(result.notified)}`);
  });
}

export async function cancelEventAction(eventId: string, reason: string): Promise<ActionResult<{ slug: string }>> {
  return perform("edit", async (actor) => {
    const result = await cancelEvent(actor, { eventId, reason });
    revalidateEvents(result.slug);
    return ok({ slug: result.slug }, `The event is cancelled.${told(result.notified)}`);
  });
}

export async function restoreEventAction(input: { eventId: string; version: number }): Promise<ActionResult<{ slug: string }>> {
  return perform("edit", async (actor) => {
    const result = await restoreEvent(actor, input);
    revalidateEvents(result.slug);
    return ok({ slug: result.slug }, `The event is back on.${told(result.notified)}`);
  });
}

/** Copies the event, then opens the new draft (`?copied=1` adds a note to check the date). */
export async function duplicateEventAction(eventId: string): Promise<ActionResult<{ id: string }>> {
  const result = await perform("create", async (actor) => {
    const copy = await duplicateEvent(actor, { eventId });
    revalidateEvents();
    return ok(copy);
  });
  if (result.ok) redirect(`${staffHref(result.data.id)}?copied=1`);
  return result;
}

/** Deletes a draft, then returns to the drafts (redirecting on the server avoids a flash of "not found"). */
export async function deleteDraftAction(eventId: string): Promise<ActionResult<{ title: string }>> {
  const result = await perform("edit", async (actor) => {
    const deleted = await deleteDraft(actor, { eventId });
    revalidateEvents();
    return ok(deleted);
  });
  if (result.ok) redirect("/admin/events?view=drafts&deleted=1");
  return result;
}

export async function saveRecapAction(input: { eventId: string; version: number; recap: string }): Promise<ActionResult<{ version: number }>> {
  const parsed = parseForm(recapSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("edit", async (actor) => {
    const result = await saveRecap(actor, parsed.data);
    revalidateEvents(result.slug);
    return ok({ version: result.version }, parsed.data.recap ? "The recap is on the event page." : "The recap is taken down.");
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: people
// ---------------------------------------------------------------------------------------------

export async function giveSpotAction(eventId: string, registrationId: string, addSpot: boolean): Promise<ActionResult<undefined>> {
  return perform("people", async (actor) => {
    const result = await giveSpot(actor, { eventId, registrationId, addSpot: addSpot === true });
    revalidateEvents(result.slug);
    return ok(undefined, `${result.name} has a spot now, and knows about it.`);
  });
}

export async function removeSignUpAction(eventId: string, registrationId: string): Promise<ActionResult<undefined>> {
  return perform("people", async (actor) => {
    const result = await removeSignUp(actor, { eventId, registrationId });
    revalidateEvents(result.slug);
    const promoted = result.promoted > 0 ? " The next person on the waitlist got the spot." : "";
    return ok(undefined, `${result.name} is off the list.${promoted}`);
  });
}

export async function sendReminderAction(eventId: string): Promise<ActionResult<{ notified: number }>> {
  return perform("edit", async (actor) => {
    const result = await sendReminder(actor, { eventId });
    revalidateEvents(result.slug);
    return ok({ notified: result.notified }, `Reminder sent to ${plural(result.notified, "person", "people")}.`);
  });
}

export type RoleValues = { eventId: string; roleId?: string; title: string; description: string; slots: string };

export async function saveRoleAction(input: RoleValues): Promise<ActionResult<{ title: string }>> {
  const parsed = parseForm(roleSchema, input);
  if (!parsed.success) return parsed.result;
  return perform("edit", async (actor) => {
    const result = await saveRole(actor, parsed.data);
    revalidateEvents(result.slug);
    return ok({ title: result.title }, result.created ? `“${result.title}” is added.` : `“${result.title}” is updated.`);
  });
}

export async function deleteRoleAction(eventId: string, roleId: string): Promise<ActionResult<undefined>> {
  return perform("edit", async (actor) => {
    const result = await deleteRole(actor, { eventId, roleId });
    revalidateEvents(result.slug);
    return ok(undefined, `“${result.title}” is removed.${told(result.notified)}`);
  });
}

export async function assignHelperAction(eventId: string, roleId: string, userId: string): Promise<ActionResult<undefined>> {
  return perform("people", async (actor) => {
    const result = await assignHelper(actor, { eventId, roleId, userId });
    revalidateEvents(result.slug);
    return ok(undefined, `${result.name} is down for “${result.role}”.`);
  });
}

export async function removeHelperAction(eventId: string, roleId: string, userId: string): Promise<ActionResult<undefined>> {
  return perform("people", async (actor) => {
    const result = await removeHelper(actor, { eventId, roleId, userId });
    revalidateEvents(result.slug);
    return ok(undefined, `${result.name} is no longer down for “${result.role}”.`);
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: check-in
// ---------------------------------------------------------------------------------------------

export async function openCheckInAction(eventId: string, minutes: CheckInDuration): Promise<ActionResult<{ closesAt: string }>> {
  return perform("checkIn", async (actor) => {
    const result = await openCheckIn(actor, { eventId, minutes });
    revalidateEvents(result.slug);
    return ok({ closesAt: result.closesAt.toISOString() }, `Check-in is open for ${minutes} minutes.`);
  });
}

export async function closeCheckInAction(eventId: string): Promise<ActionResult<undefined>> {
  return perform("checkIn", async (actor) => {
    const result = await closeCheckIn(actor, { eventId });
    revalidateEvents(result.slug);
    return ok(undefined, "Check-in is closed.");
  });
}

export async function setAttendanceAction(eventId: string, userId: string, present: boolean): Promise<ActionResult<AttendanceChange>> {
  return perform("attendance", async (actor) => {
    const result = await setAttendance(actor, { eventId, userId, present: present === true });
    revalidateEvents(result.slug);
    const message = result.present
      ? result.changed
        ? `${result.name} is marked present.`
        : `${result.name} was already present.`
      : result.changed
        ? `${result.name} is marked absent.`
        : `${result.name} wasn't checked in.`;
    return ok(result, message);
  });
}
