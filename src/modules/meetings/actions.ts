"use server";

import "server-only";
import { redirect } from "next/navigation";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import type { BadgeId } from "@/lib/badges/catalog";
import { rateLimit } from "@/lib/rate-limit";
import { RSVP_META, type RsvpResponse } from "./constants";
import {
  cancelMeeting,
  checkInWithCode,
  closeCheckIn,
  createSpecialMeeting,
  deleteSpecialMeeting,
  openCheckIn,
  restoreMeeting,
  sendReminder,
  setAttendance,
  setRsvp,
  updateMeetingDetails,
  updateMeetingNotes,
  type AttendanceChange,
  type RsvpResult,
} from "./mutations";
import { revalidateMeetings } from "./revalidate";
import { formatMeetingDate, plural } from "./service";
import { meetingDetailsSchema, meetingNotesSchema, specialMeetingSchema } from "./validation";

/** Rate limits per member: [limit, window seconds]. Code attempts are limited inside `checkInWithCode`. */
const LIMITS = {
  rsvp: [30, 10 * 60],
  create: [10, 60 * 60],
  edit: [120, 10 * 60],
  checkIn: [40, 10 * 60],
  attendance: [400, 10 * 60],
} as const satisfies Record<string, readonly [number, number]>;

async function perform<T>(
  scope: keyof typeof LIMITS | null,
  task: (actor: SessionUser) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    if (scope) {
      const [limit, windowSec] = LIMITS[scope];
      const rate = await rateLimit(`meetings:${scope}:${actor.id}`, { limit, windowSec });
      if (!rate.ok) return fail(`You're going fast — please try again in ${rate.retryAfterSec}s.`);
    }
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

export async function setRsvpAction(meetingId: string, response: RsvpResponse): Promise<ActionResult<RsvpResult>> {
  return perform("rsvp", async (actor) => {
    const result = await setRsvp(actor, { meetingId, response });
    revalidateMeetings();
    const bonus = result.xp > 0 ? ` +${result.xp} XP` : "";
    const message =
      result.response === "going"
        ? `You're going!${bonus}`
        : result.response === "maybe"
          ? `Marked as maybe.${bonus}`
          : `${RSVP_META.not_going.label} — thanks for letting us know.`;
    return ok(result, message);
  });
}

export type CheckInSuccess = {
  date: string;
  title: string;
  dateLabel: string;
  alreadyCheckedIn: boolean;
  xp: number;
  coins: number;
  levelUp: boolean;
  newLevel: number;
  badges: BadgeId[];
};
export type CheckInState = ActionResult<CheckInSuccess> | null;

export async function checkInAction(_previous: CheckInState, form: FormData): Promise<CheckInState> {
  return perform(null, async (actor) => {
    const result = await checkInWithCode(actor, { code: String(form.get("code") ?? "") });
    if (!result.alreadyCheckedIn) revalidateMeetings(result.meeting.date);
    return ok(
      {
        date: result.meeting.date,
        title: result.meeting.title,
        dateLabel: formatMeetingDate(result.meeting.startsAt, "long"),
        alreadyCheckedIn: result.alreadyCheckedIn,
        xp: result.xp,
        coins: result.coins,
        levelUp: result.levelUp,
        newLevel: result.newLevel,
        badges: result.badges,
      },
      result.alreadyCheckedIn ? "You're already checked in." : "You're checked in!",
    );
  });
}

// ---------------------------------------------------------------------------------------------
// Staff (meetings.manage) — each service re-checks the permission
// ---------------------------------------------------------------------------------------------

export type MeetingFormState = ActionResult<{ date: string }> | null;

export async function createSpecialMeetingAction(_previous: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const parsed = parseForm(specialMeetingSchema, fields(form, ["date", "startTime", "endTime", "title", "location", "notify"]));
  if (!parsed.success) return parsed.result;
  return perform("create", async (actor) => {
    const created = await createSpecialMeeting(actor, parsed.data);
    revalidateMeetings(created.date);
    const note = created.notified > 0 ? ` ${plural(created.notified, "member")} notified.` : "";
    return ok({ date: created.date }, `Special meeting added.${note}`);
  });
}

export async function updateMeetingDetailsAction(_previous: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const parsed = parseForm(meetingDetailsSchema, fields(form, ["meetingId", "title", "startTime", "endTime", "location"]));
  if (!parsed.success) return parsed.result;
  return perform("edit", async (actor) => {
    const result = await updateMeetingDetails(actor, parsed.data);
    revalidateMeetings(result.date);
    const note = result.notified > 0 ? ` ${plural(result.notified, "member")} who RSVP'd ${result.notified === 1 ? "was" : "were"} told.` : "";
    return ok({ date: result.date }, `Details saved.${note}`);
  });
}

export async function updateMeetingNotesAction(_previous: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const parsed = parseForm(meetingNotesSchema, fields(form, ["meetingId", "field", "body"]));
  if (!parsed.success) return parsed.result;
  return perform("edit", async (actor) => {
    const result = await updateMeetingNotes(actor, parsed.data);
    revalidateMeetings(result.date);
    return ok({ date: result.date }, result.field === "agenda" ? "Agenda saved." : "Minutes saved.");
  });
}

export async function cancelMeetingAction(meetingId: string, reason: string): Promise<ActionResult<{ date: string }>> {
  return perform("edit", async (actor) => {
    const result = await cancelMeeting(actor, { meetingId, reason });
    revalidateMeetings(result.date);
    const note = result.notified > 0 ? ` ${plural(result.notified, "member")} who RSVP'd ${result.notified === 1 ? "was" : "were"} notified.` : "";
    return ok({ date: result.date }, `Meeting cancelled.${note}`);
  });
}

export async function restoreMeetingAction(meetingId: string): Promise<ActionResult<{ date: string }>> {
  return perform("edit", async (actor) => {
    const result = await restoreMeeting(actor, { meetingId });
    revalidateMeetings(result.date);
    const note = result.notified > 0 ? ` ${plural(result.notified, "member")} notified.` : "";
    return ok({ date: result.date }, `Meeting restored.${note}`);
  });
}

/**
 * Deletes a special meeting, then redirects to the term overview (`?deleted=1` shows a one-time toast).
 * Redirecting on the server avoids re-rendering the deleted meeting's page as a 404 first.
 */
export async function deleteSpecialMeetingAction(meetingId: string): Promise<ActionResult<{ date: string }>> {
  const result = await perform("edit", async (actor) => {
    const deleted = await deleteSpecialMeeting(actor, { meetingId });
    revalidateMeetings(deleted.date);
    return ok({ date: deleted.date }, "Special meeting deleted.");
  });
  if (result.ok) redirect("/admin/meetings?deleted=1");
  return result;
}

export async function openCheckInAction(meetingId: string, minutes: number): Promise<ActionResult<{ date: string; closesAt: string }>> {
  return perform("checkIn", async (actor) => {
    const result = await openCheckIn(actor, { meetingId, minutes });
    revalidateMeetings(result.date);
    return ok({ date: result.date, closesAt: result.closesAt.toISOString() }, `Check-in is open for ${minutes} minutes.`);
  });
}

export async function closeCheckInAction(meetingId: string): Promise<ActionResult<{ date: string }>> {
  return perform("checkIn", async (actor) => {
    const result = await closeCheckIn(actor, { meetingId });
    revalidateMeetings(result.date);
    return ok({ date: result.date }, "Check-in closed.");
  });
}

export async function setAttendanceAction(meetingId: string, userId: string, present: boolean): Promise<ActionResult<AttendanceChange>> {
  return perform("attendance", async (actor) => {
    const result = await setAttendance(actor, { meetingId, userId, present: present === true });
    revalidateMeetings(result.date);
    const message = result.present
      ? result.changed
        ? `${result.displayName} is marked present.`
        : `${result.displayName} was already present.`
      : result.changed
        ? `${result.displayName} is marked absent.`
        : `${result.displayName} wasn't checked in.`;
    return ok(result, message);
  });
}

export async function sendReminderAction(meetingId: string): Promise<ActionResult<{ notified: number }>> {
  return perform("edit", async (actor) => {
    const result = await sendReminder(actor, { meetingId });
    revalidateMeetings(result.date);
    return ok({ notified: result.notified }, `Reminder sent to ${plural(result.notified, "member")}.`);
  });
}
