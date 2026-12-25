import "server-only";
import { and, count, desc, eq, gt, inArray, like, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { isUniqueViolation } from "@/db/errors";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can, rolesWith } from "@/lib/auth/permissions";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/types";
import { awardBadge, type BadgeId } from "@/lib/badges";
import { shortCode } from "@/lib/codes";
import { award, REWARDS } from "@/lib/economy";
import { checkText, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { notify, notifyMany, notifyRoles } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { clubDayKey, formatClub } from "@/lib/time";
import { reloadAccount, requireAttendee, requireMeetingStaff } from "./access";
import {
  CHECK_IN_ATTEMPTS,
  CHECK_IN_CODE_LENGTH,
  MEETING_LIMITS,
  RSVP_META,
  type AttendanceMethod,
  type RsvpResponse,
} from "./constants";
import { loadRoster } from "./queries";
import { meetingsAttendance, meetingsMeetings, meetingsRsvps } from "./schema";
import {
  canOpenCheckIn,
  canRecordAttendance,
  clubTimeOfDay,
  daysBetween,
  formatMeetingDate,
  formatTimeRange,
  hasEnded,
  isCheckInOpen,
  isDateKey,
  isPerfectMonth,
  meetingTimes,
  toCsv,
} from "./service";
import {
  attendanceSchema,
  cancelMeetingSchema,
  checkInSchema,
  meetingDetailsSchema,
  meetingNotesSchema,
  meetingRefSchema,
  openCheckInSchema,
  rsvpSchema,
  specialMeetingSchema,
} from "./validation";

/**
 * Meetings write services. Every function validates its input, reloads the acting account (a stale session
 * can't bypass a ban/role change), authorizes, and runs in a transaction. Server Actions (`actions.ts`) add
 * rate limits and revalidation; DB tests call these directly. Staff actions are audited.
 */

type Opts = { now?: Date };
type MeetingRow = typeof meetingsMeetings.$inferSelect;

const unavailable = () => new UserFacingError("That meeting isn't available anymore.");

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockMeeting(database: Database, meetingId: string, mode: "update" | "share" = "update"): Promise<MeetingRow | null> {
  const [meeting] = await database.select().from(meetingsMeetings).where(eq(meetingsMeetings.id, meetingId)).for(mode);
  return meeting ?? null;
}

const dayLabel = (meeting: Pick<MeetingRow, "startsAt">) => formatMeetingDate(meeting.startsAt, "short");

/**
 * Staff text is read by every member: block flagged language and personal contact details. Street
 * addresses are allowed (a special meeting may be held at a public venue).
 */
function assertCleanText(label: string, text: string): void {
  if (!text.trim()) return;
  const flags = checkText(text).flags.filter((flag) => flag !== "address");
  if (flags.includes("profanity")) throw new UserFacingError(`Please reword the ${label} — our filter flagged some of its language.`);
  if (flags.length > 0) {
    const kinds = flags.map((flag) => TEXT_FLAG_LABELS[flag].toLowerCase()).join(", ");
    throw new UserFacingError(`Please remove personal contact details (${kinds}) from the ${label} — every member can read it.`);
  }
}

/** Active accounts with a going/maybe RSVP for a meeting (reminder, cancellation and change notices). */
async function rsvpRecipients(database: Database, meetingId: string, exceptUserId?: string): Promise<string[]> {
  const rows = await database
    .select({ id: user.id })
    .from(meetingsRsvps)
    .innerJoin(user, eq(user.id, meetingsRsvps.userId))
    .where(
      and(
        eq(meetingsRsvps.meetingId, meetingId),
        inArray(meetingsRsvps.response, ["going", "maybe"]),
        eq(user.banned, false),
        inArray(user.role, [...rolesWith("rewards.earn")]),
      ),
    );
  return rows.map((row) => row.id).filter((id) => id !== exceptUserId);
}

// ---------------------------------------------------------------------------------------------
// Attendance + rewards (shared by code check-in and staff marking)
// ---------------------------------------------------------------------------------------------

/** Award "Perfect Attendance" when the member attended every held meeting of the meeting's month. */
async function awardPerfectMonth(database: Database, userId: string, date: string): Promise<boolean> {
  const month = `${date.slice(0, 7)}-%`;
  const [held, attended] = await Promise.all([
    database
      .select({ id: meetingsMeetings.id })
      .from(meetingsMeetings)
      .where(and(eq(meetingsMeetings.status, "scheduled"), like(meetingsMeetings.date, month))),
    database
      .select({ id: meetingsAttendance.meetingId })
      .from(meetingsAttendance)
      .innerJoin(meetingsMeetings, eq(meetingsMeetings.id, meetingsAttendance.meetingId))
      .where(and(eq(meetingsAttendance.userId, userId), eq(meetingsMeetings.status, "scheduled"), like(meetingsMeetings.date, month))),
  ]);
  if (!isPerfectMonth(held.map((row) => row.id), attended.map((row) => row.id))) return false;
  return awardBadge(userId, "perfect-attendance-month", { db: database });
}

type AttendanceOutcome = {
  created: boolean;
  xp: number;
  coins: number;
  levelUp: boolean;
  newLevel: number;
  badges: BadgeId[];
};

async function recordAttendance(
  tx: Database,
  args: { meeting: MeetingRow; userId: string; method: AttendanceMethod; markedBy: string | null; now: Date },
): Promise<AttendanceOutcome> {
  const inserted = await tx
    .insert(meetingsAttendance)
    .values({ meetingId: args.meeting.id, userId: args.userId, method: args.method, markedBy: args.markedBy, checkedInAt: args.now })
    .onConflictDoNothing({ target: [meetingsAttendance.meetingId, meetingsAttendance.userId] })
    .returning({ id: meetingsAttendance.id });
  if (inserted.length === 0) return { created: false, xp: 0, coins: 0, levelUp: false, newLevel: 0, badges: [] };

  const reward = await award(args.userId, REWARDS.meeting_attend, "meeting_attend", {
    refType: "meeting",
    refId: args.meeting.id,
    once: true,
    db: tx,
    now: args.now,
  });
  const badges: BadgeId[] = [];
  if (await awardBadge(args.userId, "first-meeting", { db: tx })) badges.push("first-meeting");
  if (await awardPerfectMonth(tx, args.userId, args.meeting.date)) badges.push("perfect-attendance-month");
  return { created: true, ...reward, badges };
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export type RsvpResult = { response: RsvpResponse; goingCount: number; xp: number };

/** Set (or change) the member's RSVP. "Going"/"Maybe" earn `meeting_rsvp` once per meeting. */
export async function setRsvp(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<RsvpResult> {
  const data = validated(rsvpSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireAttendee(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId, "share");
    if (!meeting) throw unavailable();
    if (meeting.status === "cancelled") throw new UserFacingError("This meeting was cancelled, so RSVPs are closed.");
    if (hasEnded(meeting, now)) throw new UserFacingError("This meeting has ended, so RSVPs are closed.");

    await tx
      .insert(meetingsRsvps)
      .values({ meetingId: meeting.id, userId: actor.id, response: data.response, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: [meetingsRsvps.meetingId, meetingsRsvps.userId],
        set: { response: data.response, updatedAt: now },
      });
    const reward =
      data.response === "not_going"
        ? { xp: 0 }
        : await award(actor.id, REWARDS.meeting_rsvp, "meeting_rsvp", { refType: "meeting", refId: meeting.id, once: true, db: tx, now });
    const [going] = await tx
      .select({ n: count() })
      .from(meetingsRsvps)
      .where(and(eq(meetingsRsvps.meetingId, meeting.id), eq(meetingsRsvps.response, "going")));
    return { response: data.response, goingCount: Number(going?.n ?? 0), xp: reward.xp };
  });
}

export type CheckInResult = {
  meeting: { id: string; date: string; title: string; startsAt: Date };
  /** True when the member had already checked in (nothing new was recorded). */
  alreadyCheckedIn: boolean;
  xp: number;
  coins: number;
  levelUp: boolean;
  newLevel: number;
  badges: BadgeId[];
};

/**
 * Check in with the code shown at the meeting. Rate-limited per member (10 tries / 10 min), only while
 * check-in is open and the meeting isn't cancelled; one attendance per member per meeting.
 */
export async function checkInWithCode(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<CheckInResult> {
  const now = opts.now ?? new Date();
  const actor = await requireAttendee(viewer);
  const { code } = validated(checkInSchema, input);

  const limit = await rateLimit(`meetings:check-in:${actor.id}`, CHECK_IN_ATTEMPTS);
  if (!limit.ok) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSec / 60));
    throw new UserFacingError(
      `That's a lot of tries — wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again, or ask a club leader to mark you present.`,
    );
  }

  return db.transaction(async (tx) => {
    const candidates = await tx
      .select()
      .from(meetingsMeetings)
      .where(eq(meetingsMeetings.code, code))
      .orderBy(desc(meetingsMeetings.checkInOpenedAt))
      .limit(5);
    const match = candidates.find((meeting) => isCheckInOpen(meeting, now));
    const meeting = match ? await lockMeeting(tx, match.id, "share") : null;
    if (!meeting || !isCheckInOpen(meeting, now)) {
      const recent = meeting ?? candidates[0];
      if (recent?.status === "cancelled") throw new UserFacingError("That meeting was cancelled, so check-in is closed.");
      if (recent && recent.date === clubDayKey(now)) {
        throw new UserFacingError("Check-in for this meeting has closed. Ask a club leader to mark you present.");
      }
      throw new UserFacingError("That code doesn't match an open check-in. Check the code on the screen and try again.");
    }

    const outcome = await recordAttendance(tx, { meeting, userId: actor.id, method: "code", markedBy: null, now });
    return {
      meeting: { id: meeting.id, date: meeting.date, title: meeting.title, startsAt: meeting.startsAt },
      alreadyCheckedIn: !outcome.created,
      xp: outcome.xp,
      coins: outcome.coins,
      levelUp: outcome.levelUp,
      newLevel: outcome.newLevel,
      badges: outcome.badges,
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: meetings
// ---------------------------------------------------------------------------------------------

export async function createSpecialMeeting(
  viewer: Pick<SessionUser, "id">,
  input: unknown,
  opts: Opts = {},
): Promise<{ id: string; date: string; notified: number }> {
  const data = validated(specialMeetingSchema, input);
  const now = opts.now ?? new Date();
  const offset = daysBetween(clubDayKey(now), data.date);
  if (offset < -MEETING_LIMITS.pastDays) {
    throw new UserFacingError(`Special meetings can be added up to ${MEETING_LIMITS.pastDays} days back.`);
  }
  if (offset > MEETING_LIMITS.futureDays) throw new UserFacingError("Pick a date within the next year.");
  assertCleanText("title", data.title);
  assertCleanText("location", data.location);
  const { startsAt, endsAt } = meetingTimes(data.date, data.startTime, data.endTime);

  try {
    return await db.transaction(async (tx) => {
      const actor = await requireMeetingStaff(viewer, tx, { writesText: true });
      const [existing] = await tx.select({ id: meetingsMeetings.id }).from(meetingsMeetings).where(eq(meetingsMeetings.date, data.date)).limit(1);
      if (existing) throw dateTaken(startsAt);
      const [created] = await tx
        .insert(meetingsMeetings)
        .values({
          date: data.date,
          kind: "special",
          status: "scheduled",
          title: data.title,
          location: data.location,
          startsAt,
          endsAt,
          createdBy: actor.id,
        })
        .returning({ id: meetingsMeetings.id, date: meetingsMeetings.date });
      let notified = 0;
      if (data.notify && !hasEnded({ endsAt }, now)) {
        notified = await notifyRoles(
          rolesWith("rewards.earn"),
          {
            type: "meeting_special",
            title: `New special meeting: ${data.title}`,
            body: `${formatMeetingDate(startsAt, "short")} · ${formatTimeRange(startsAt, endsAt)} · ${data.location}`,
            href: `/meetings/${created.date}`,
            emoji: "calendar",
          },
          { db: tx, exceptUserId: actor.id },
        );
      }
      await audit(
        actor.id,
        "meeting.created",
        { targetType: "meeting", targetId: created.id, meta: { date: created.date, title: data.title, kind: "special", notified } },
        { db: tx },
      );
      return { id: created.id, date: created.date, notified };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw dateTaken(startsAt);
    throw error;
  }
}

function dateTaken(startsAt: Date) {
  return new UserFacingError(`There's already a meeting on ${formatMeetingDate(startsAt, "long")}. Open it to change the details instead.`);
}

export async function updateMeetingDetails(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string; notified: number }> {
  const data = validated(meetingDetailsSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText("title", data.title);
  assertCleanText("location", data.location);
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx, { writesText: true });
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    const { startsAt, endsAt } = meetingTimes(meeting.date, data.startTime, data.endTime);
    const changed = [
      data.title !== meeting.title && "title",
      (startsAt.getTime() !== meeting.startsAt.getTime() || endsAt.getTime() !== meeting.endsAt.getTime()) && "time",
      data.location !== meeting.location && "location",
    ].filter((value): value is string => !!value);
    if (changed.length === 0) return { date: meeting.date, notified: 0 };

    await tx
      .update(meetingsMeetings)
      .set({ title: data.title, location: data.location, startsAt, endsAt, editedBy: actor.id, editedAt: now })
      .where(eq(meetingsMeetings.id, meeting.id));

    let notified = 0;
    const logistics = changed.filter((field) => field !== "title");
    if (logistics.length > 0 && meeting.status === "scheduled" && !hasEnded({ endsAt }, now)) {
      const recipients = await rsvpRecipients(tx, meeting.id, actor.id);
      notified = await notifyMany(
        recipients,
        {
          type: "meeting_updated",
          title: `${logistics.includes("time") ? "New time" : "New place"} for ${dayLabel(meeting)}: ${data.title}`,
          body: `${formatTimeRange(startsAt, endsAt)} · ${data.location}`,
          href: `/meetings/${meeting.date}`,
          emoji: "calendar",
        },
        { db: tx },
      );
    }
    await audit(
      actor.id,
      "meeting.details_updated",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: data.title, changed, notified } },
      { db: tx },
    );
    return { date: meeting.date, notified };
  });
}

export async function updateMeetingNotes(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string; field: "agenda" | "minutes" }> {
  const data = validated(meetingNotesSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText(data.field, data.body);
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx, { writesText: true });
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting[data.field] === data.body) return { date: meeting.date, field: data.field };
    const text = data.field === "agenda" ? { agenda: data.body } : { minutes: data.body };
    await tx
      .update(meetingsMeetings)
      .set({ ...text, editedBy: actor.id, editedAt: now })
      .where(eq(meetingsMeetings.id, meeting.id));
    await audit(
      actor.id,
      data.field === "agenda" ? "meeting.agenda_updated" : "meeting.minutes_updated",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, characters: data.body.length } },
      { db: tx },
    );
    return { date: meeting.date, field: data.field };
  });
}

export async function cancelMeeting(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string; notified: number }> {
  const data = validated(cancelMeetingSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText("reason", data.reason);
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx, { writesText: true });
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting.status === "cancelled") throw new UserFacingError("This meeting is already cancelled.");
    const [attendance] = await tx.select({ n: count() }).from(meetingsAttendance).where(eq(meetingsAttendance.meetingId, meeting.id));
    const checkedIn = Number(attendance?.n ?? 0);
    if (checkedIn > 0) {
      throw new UserFacingError(
        `${checkedIn} ${checkedIn === 1 ? "member has" : "members have"} already checked in, so this meeting can't be cancelled. If it really didn't happen, mark them absent first.`,
      );
    }
    await tx
      .update(meetingsMeetings)
      .set({
        status: "cancelled",
        cancelReason: data.reason,
        editedBy: actor.id,
        editedAt: now,
        ...(isCheckInOpen(meeting, now) ? { checkInClosesAt: now } : {}),
      })
      .where(eq(meetingsMeetings.id, meeting.id));

    let notified = 0;
    if (!hasEnded(meeting, now)) {
      notified = await notifyMany(
        await rsvpRecipients(tx, meeting.id, actor.id),
        {
          type: "meeting_cancelled",
          title: `Cancelled: ${meeting.title} on ${dayLabel(meeting)}`,
          body: data.reason,
          href: `/meetings/${meeting.date}`,
          emoji: "calendar",
        },
        { db: tx },
      );
    }

    // Fewer meetings in the month can complete someone's perfect month.
    const monthAttendees = await tx
      .selectDistinct({ userId: meetingsAttendance.userId })
      .from(meetingsAttendance)
      .innerJoin(meetingsMeetings, eq(meetingsMeetings.id, meetingsAttendance.meetingId))
      .where(and(eq(meetingsMeetings.status, "scheduled"), like(meetingsMeetings.date, `${meeting.date.slice(0, 7)}-%`)));
    for (const { userId } of monthAttendees) await awardPerfectMonth(tx, userId, meeting.date);

    await audit(
      actor.id,
      "meeting.cancelled",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, note: data.reason, notified } },
      { db: tx },
    );
    return { date: meeting.date, notified };
  });
}

export async function restoreMeeting(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string; notified: number }> {
  const data = validated(meetingRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting.status !== "cancelled") throw new UserFacingError("This meeting isn't cancelled.");
    await tx
      .update(meetingsMeetings)
      .set({ status: "scheduled", cancelReason: null, editedBy: actor.id, editedAt: now })
      .where(eq(meetingsMeetings.id, meeting.id));
    let notified = 0;
    if (!hasEnded(meeting, now)) {
      notified = await notifyMany(
        await rsvpRecipients(tx, meeting.id, actor.id),
        {
          type: "meeting_restored",
          title: `Back on: ${meeting.title} on ${dayLabel(meeting)}`,
          body: `${formatTimeRange(meeting.startsAt, meeting.endsAt)} · ${meeting.location}`,
          href: `/meetings/${meeting.date}`,
          emoji: "party-popper",
        },
        { db: tx },
      );
    }
    await audit(
      actor.id,
      "meeting.restored",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, notified } },
      { db: tx },
    );
    return { date: meeting.date, notified };
  });
}

/** Special meetings can be deleted (with their RSVPs and attendance); regular ones are cancelled instead. */
export async function deleteSpecialMeeting(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ date: string }> {
  const data = validated(meetingRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting.kind !== "special") throw new UserFacingError("Regular meetings come from the club schedule — cancel this one instead.");
    const [[rsvps], [attendance]] = await Promise.all([
      tx.select({ n: count() }).from(meetingsRsvps).where(eq(meetingsRsvps.meetingId, meeting.id)),
      tx.select({ n: count() }).from(meetingsAttendance).where(eq(meetingsAttendance.meetingId, meeting.id)),
    ]);
    await tx.delete(meetingsMeetings).where(eq(meetingsMeetings.id, meeting.id));
    await audit(
      actor.id,
      "meeting.deleted",
      {
        targetType: "meeting",
        targetId: meeting.id,
        meta: { date: meeting.date, title: meeting.title, rsvps: Number(rsvps?.n ?? 0), attendance: Number(attendance?.n ?? 0) },
      },
      { db: tx },
    );
    return { date: meeting.date };
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: check-in, attendance, reminders
// ---------------------------------------------------------------------------------------------

/** A fresh code that no other open check-in is using right now. */
async function freshCode(database: Database, now: Date): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = shortCode(CHECK_IN_CODE_LENGTH);
    const [clash] = await database
      .select({ id: meetingsMeetings.id })
      .from(meetingsMeetings)
      .where(and(eq(meetingsMeetings.code, code), gt(meetingsMeetings.checkInClosesAt, now)))
      .limit(1);
    if (!clash) return code;
  }
  throw new Error("Couldn't generate a unique check-in code.");
}

export async function openCheckIn(
  viewer: Pick<SessionUser, "id">,
  input: unknown,
  opts: Opts = {},
): Promise<{ date: string; code: string; closesAt: Date }> {
  const data = validated(openCheckInSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting.status === "cancelled") throw new UserFacingError("This meeting is cancelled. Restore it before opening check-in.");
    if (!canOpenCheckIn(meeting, now)) {
      throw new UserFacingError(`Check-in can only open on the meeting day (${formatMeetingDate(meeting.startsAt, "long")}).`);
    }
    if (isCheckInOpen(meeting, now)) throw new UserFacingError("Check-in is already open.");
    const code = await freshCode(tx, now);
    const closesAt = new Date(now.getTime() + data.minutes * 60_000);
    await tx
      .update(meetingsMeetings)
      .set({ code, checkInOpenedAt: now, checkInClosesAt: closesAt })
      .where(eq(meetingsMeetings.id, meeting.id));
    await audit(
      actor.id,
      "meeting.check_in_opened",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, minutes: data.minutes } },
      { db: tx },
    );
    return { date: meeting.date, code, closesAt };
  });
}

export async function closeCheckIn(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string }> {
  const data = validated(meetingRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (!isCheckInOpen(meeting, now)) throw new UserFacingError("Check-in isn't open right now.");
    await tx.update(meetingsMeetings).set({ checkInClosesAt: now }).where(eq(meetingsMeetings.id, meeting.id));
    const [attendance] = await tx.select({ n: count() }).from(meetingsAttendance).where(eq(meetingsAttendance.meetingId, meeting.id));
    await audit(
      actor.id,
      "meeting.check_in_closed",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, present: Number(attendance?.n ?? 0) } },
      { db: tx },
    );
    return { date: meeting.date };
  });
}

export type AttendanceChange = { date: string; present: boolean; changed: boolean; displayName: string; xp: number };

/** Staff mark a member present (rewards like a code check-in) or absent (rewards already earned stay). */
export async function setAttendance(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<AttendanceChange> {
  const data = validated(attendanceSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId, "share");
    if (!meeting) throw unavailable();
    if (meeting.status === "cancelled") throw new UserFacingError("This meeting is cancelled, so attendance is closed.");
    if (!canRecordAttendance(meeting, now)) {
      throw new UserFacingError(`You can take attendance from the meeting day (${formatMeetingDate(meeting.startsAt, "long")}) on.`);
    }
    const member = await reloadAccount(data.userId, tx);
    if (!member) throw new UserFacingError("That member could not be found.");
    const meta = { date: meeting.date, title: meeting.title, userId: member.id, username: member.username };

    if (data.present) {
      if (!can(member, "rewards.earn")) throw new UserFacingError("Only active club accounts can be marked present.");
      const outcome = await recordAttendance(tx, { meeting, userId: member.id, method: "staff", markedBy: actor.id, now });
      if (outcome.created) {
        await audit(actor.id, "meeting.attendance_marked", { targetType: "meeting", targetId: meeting.id, meta }, { db: tx });
        if (member.id !== actor.id) {
          await notify(
            member.id,
            {
              type: "meeting_attendance",
              title: `You're marked present for ${dayLabel(meeting)}`,
              body: outcome.xp > 0 ? `A club leader checked you in. +${outcome.xp} XP — thanks for coming!` : "A club leader checked you in. Thanks for coming!",
              href: `/meetings/${meeting.date}`,
              emoji: "check-mark",
            },
            { db: tx },
          );
        }
      }
      return { date: meeting.date, present: true, changed: outcome.created, displayName: member.displayName, xp: outcome.xp };
    }

    const removed = await tx
      .delete(meetingsAttendance)
      .where(and(eq(meetingsAttendance.meetingId, meeting.id), eq(meetingsAttendance.userId, member.id)))
      .returning({ id: meetingsAttendance.id });
    if (removed.length > 0) {
      await audit(actor.id, "meeting.attendance_removed", { targetType: "meeting", targetId: meeting.id, meta }, { db: tx });
    }
    return { date: meeting.date, present: false, changed: removed.length > 0, displayName: member.displayName, xp: 0 };
  });
}

/** One reminder per meeting to members who RSVP'd going or maybe. */
export async function sendReminder(viewer: Pick<SessionUser, "id">, input: unknown, opts: Opts = {}): Promise<{ date: string; notified: number }> {
  const data = validated(meetingRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireMeetingStaff(viewer, tx);
    const meeting = await lockMeeting(tx, data.meetingId);
    if (!meeting) throw unavailable();
    if (meeting.status === "cancelled") throw new UserFacingError("This meeting is cancelled.");
    if (hasEnded(meeting, now)) throw new UserFacingError("This meeting has already ended.");
    if (meeting.reminderSentAt) {
      throw new UserFacingError(`A reminder already went out on ${formatClub(meeting.reminderSentAt, "MMM d 'at' h:mm a")}. One per meeting keeps notifications calm.`);
    }
    const recipients = await rsvpRecipients(tx, meeting.id, actor.id);
    if (recipients.length === 0) throw new UserFacingError("Nobody has answered “Going” or “Maybe” yet, so there's no one to remind.");
    const updated = await tx
      .update(meetingsMeetings)
      .set({ reminderSentAt: now })
      .where(and(eq(meetingsMeetings.id, meeting.id), sql`${meetingsMeetings.reminderSentAt} is null`))
      .returning({ id: meetingsMeetings.id });
    if (updated.length === 0) throw new UserFacingError("A reminder already went out for this meeting.");
    const notified = await notifyMany(
      recipients,
      {
        type: "meeting_reminder",
        title: `Reminder: ${meeting.title} on ${dayLabel(meeting)} at ${formatClub(meeting.startsAt, "h:mm a")}`,
        body: `${formatTimeRange(meeting.startsAt, meeting.endsAt)} · ${meeting.location}. See you there!`,
        href: `/meetings/${meeting.date}`,
        emoji: "alarm-clock",
      },
      { db: tx },
    );
    await audit(
      actor.id,
      "meeting.reminder_sent",
      { targetType: "meeting", targetId: meeting.id, meta: { date: meeting.date, title: meeting.title, notified } },
      { db: tx },
    );
    return { date: meeting.date, notified };
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: CSV export
// ---------------------------------------------------------------------------------------------

const RSVP_CSV: Record<RsvpResponse, string> = { going: RSVP_META.going.label, maybe: RSVP_META.maybe.label, not_going: "Not going" };

/**
 * Attendance CSV for one meeting (display name, @username, role, RSVP, attended, method, time) — never
 * emails. Staff only; every export is audited. Null when there's no meeting that day.
 */
export async function exportAttendance(viewer: Pick<SessionUser, "id">, date: string): Promise<{ filename: string; csv: string } | null> {
  const actor = await requireMeetingStaff(viewer);
  if (!isDateKey(date)) return null;
  const [meeting] = await db
    .select({ id: meetingsMeetings.id, date: meetingsMeetings.date, title: meetingsMeetings.title })
    .from(meetingsMeetings)
    .where(eq(meetingsMeetings.date, date))
    .limit(1);
  if (!meeting) return null;
  const roster = await loadRoster(db, meeting.id);
  const rows = [
    ["Display name", "Username", "Role", "RSVP", "Attended", "Method", "Checked in (Pacific time)"],
    ...roster.map((entry) => [
      entry.displayName,
      entry.username,
      ROLE_LABELS[entry.role],
      entry.rsvp ? RSVP_CSV[entry.rsvp] : "",
      entry.attendance ? "Yes" : "No",
      entry.attendance ? (entry.attendance.method === "code" ? "Code" : "Marked by staff") : "",
      entry.attendance ? `${formatClub(entry.attendance.checkedInAt, "yyyy-MM-dd")} ${clubTimeOfDay(entry.attendance.checkedInAt)}` : "",
    ]),
  ];
  await audit(actor.id, "meeting.attendance_exported", {
    targetType: "meeting",
    targetId: meeting.id,
    meta: { date: meeting.date, title: meeting.title, rows: roster.length },
  });
  return { filename: `civic-voices-attendance-${meeting.date}.csv`, csv: toCsv(rows) };
}
