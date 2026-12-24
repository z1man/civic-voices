import "server-only";
import { and, asc, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import { db, type Database } from "@/db";
import { notifications, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge, type BadgeId } from "@/lib/badges";
import { formatSpan } from "@/lib/dates";
import { award, REWARDS } from "@/lib/economy";
import { checkText, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { notifyMany, type NewNotification } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import { clubDayKey } from "@/lib/time";
import { activeParticipant, cannotCome, participant } from "./access";
import { NOTICE_ROUNDS, REGULAR_EVENTS, type AttendanceMethod, type RegistrationStatus } from "./constants";
import { eventsAttendance, eventsEvents, eventsRegistrations, eventsRoles, eventsRoleSignups } from "./schema";
import { hasStarted, memberHref, placeLabel } from "./service";

/**
 * Building blocks shared by the write services. Everything that can change who has a spot (sign-ups,
 * cancellations, limits, status) locks the event row first with `lockEvent`, so those changes happen one at a
 * time and the counts read afterwards are exact.
 */

export type EventRow = typeof eventsEvents.$inferSelect;
export type Opts = { now?: Date };

export const EVENT_GONE = "That event isn't available anymore.";
/** Ledger/notification reference for everything about an event. */
export const EVENT_REF = "event";

export function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

/**
 * Staff text is read by every member (and by the public for public events): block flagged language and personal
 * contact details. Street addresses are fine, because events happen at public venues.
 */
export function assertCleanText(label: string, text: string | null | undefined): void {
  if (!text?.trim()) return;
  const flags = checkText(text).flags.filter((flag) => flag !== "address");
  if (flags.includes("profanity")) throw new UserFacingError(`Please reword the ${label}: our filter flagged some of its language.`);
  if (flags.length > 0) {
    const kinds = flags.map((flag) => TEXT_FLAG_LABELS[flag].toLowerCase()).join(", ");
    throw new UserFacingError(`Please remove personal contact details (${kinds}) from the ${label}. Many people can read it.`);
  }
}

/** Lock the event row (`update` for anything that changes spots or the event, `share` to only keep it still). */
export async function lockEvent(tx: Database, eventId: string, mode: "update" | "share" = "update"): Promise<EventRow> {
  const [event] = await tx.select().from(eventsEvents).where(eq(eventsEvents.id, eventId)).for(mode);
  if (!event) throw new UserFacingError(EVENT_GONE);
  return event;
}

/** What audit entries about an event point at and always say. */
export const target = (event: Pick<EventRow, "id">) => ({ targetType: EVENT_REF, targetId: event.id });
export const about = (event: Pick<EventRow, "title" | "startsAt">) => ({ title: event.title, date: clubDayKey(event.startsAt) });

/** "Sat, Jan 23 · 10:00 AM–12:00 PM · School library" */
export function whenAndWhere(event: Pick<EventRow, "startsAt" | "endsAt" | "location" | "onlineUrl">): string {
  return `${formatSpan(event.startsAt, event.endsAt)} · ${placeLabel({ location: event.location, hasRoom: !!event.onlineUrl })}`;
}

// ---------------------------------------------------------------------------------------------
// Notices
// ---------------------------------------------------------------------------------------------

export type Notice = NewNotification & { href: string };

/** Of these pairs only the latest still matters: called off or back on, in or off the list. */
const SUPERSEDES: Record<string, string> = {
  event_cancelled: "event_restored",
  event_restored: "event_cancelled",
  event_promoted: "event_removed",
  event_removed: "event_promoted",
};

/**
 * Send a notice in place of an unread one of the same kind with the same link, so changing something back and forth
 * doesn't pile up. Notices are read days later: name dates, never "today" or "tomorrow". Returns how many people were told.
 */
export async function sendNotice(tx: Database, userIds: readonly string[], notice: Notice): Promise<number> {
  if (userIds.length === 0) return 0;
  const superseded = SUPERSEDES[notice.type];
  await tx
    .delete(notifications)
    .where(
      and(
        inArray(notifications.userId, [...userIds]),
        inArray(notifications.type, superseded ? [notice.type, superseded] : [notice.type]),
        eq(notifications.href, notice.href),
        isNull(notifications.readAt),
      ),
    );
  return notifyMany(userIds, notice, { db: tx });
}

/**
 * Everyone but the organizer to tell about a change of plans (signed up or waiting, also during a pause: they read it when
 * they're back), counted as one round of notices. Past the hourly limit the whole change is refused and not counted,
 * because going through with it silently would be worse. Two things are never refused: calling an event off (`always`),
 * so nobody turns up for nothing, and the advisor, who may have to correct what a leader did.
 */
export async function noticeRound(
  tx: Database,
  eventId: string,
  opts: { now: Date; actor: Pick<SessionUser, "id" | "role">; always?: boolean },
): Promise<string[]> {
  const people = await signedUpAccounts(tx, eventId, { now: opts.now, except: opts.actor.id, pausedToo: true });
  if (people.length === 0) return people;
  const round = await rateLimit(`events:notices:${eventId}`, NOTICE_ROUNDS, { db: tx });
  if (!round.ok && !opts.always && opts.actor.role !== "admin") {
    throw new UserFacingError(
      `Nothing was changed. This event already sent ${NOTICE_ROUNDS.limit} notices within an hour, and more would bury the important ones. Try again in ${plural(Math.ceil(round.retryAfterSec / 60), "minute")}.`,
    );
  }
  return people;
}

// ---------------------------------------------------------------------------------------------
// Spots
// ---------------------------------------------------------------------------------------------

export type SignUpTotals = {
  registered: number;
  waiting: number;
  /** The latest place in line anyone took (also people who cancelled since). */
  newest: Date | null;
};

/** Exact while the event row is locked. */
export async function signUpTotals(tx: Database, eventId: string): Promise<SignUpTotals> {
  const [row] = await tx
    .select({
      registered: sql<number>`count(*) filter (where ${eventsRegistrations.status} = 'registered')`.mapWith(Number),
      waiting: sql<number>`count(*) filter (where ${eventsRegistrations.status} = 'waitlisted')`.mapWith(Number),
      newest: sql<Date | null>`max(${eventsRegistrations.createdAt})`.mapWith(eventsRegistrations.createdAt),
    })
    .from(eventsRegistrations)
    .where(eq(eventsRegistrations.eventId, eventId));
  return { registered: row?.registered ?? 0, waiting: row?.waiting ?? 0, newest: row?.newest ?? null };
}

/** The first time someone gets a spot at an event earns a little XP. */
export async function rewardSpot(tx: Database, eventId: string, userId: string, now: Date): Promise<number> {
  const reward = await award(userId, REWARDS.event_register, "event_register", { refType: EVENT_REF, refId: eventId, once: true, db: tx, now });
  return reward.xp;
}

/**
 * Give every open spot to the people waiting, first come first served, and tell them. Never goes over the
 * limit. Call it with the event row locked after anything that may free a spot. Does nothing for drafts,
 * cancelled events, or once the event has started. Someone who is paused right now is skipped but keeps their place
 * (`settleSignUps` takes it back when the pause lasts past the start).
 */
export async function fillOpenSpots(tx: Database, event: EventRow, now: Date): Promise<string[]> {
  if (event.status !== "published" || hasStarted(event, now)) return [];
  const { registered, waiting } = await signUpTotals(tx, event.id);
  const open = event.capacity === null ? waiting : Math.min(waiting, event.capacity - registered);
  if (open <= 0) return [];
  const next = await tx
    .select({ id: eventsRegistrations.id, userId: eventsRegistrations.userId })
    .from(eventsRegistrations)
    .innerJoin(user, eq(user.id, eventsRegistrations.userId))
    .where(and(eq(eventsRegistrations.eventId, event.id), eq(eventsRegistrations.status, "waitlisted"), activeParticipant(now)))
    .orderBy(asc(eventsRegistrations.createdAt), asc(eventsRegistrations.id))
    .limit(open);
  await giveSpots(tx, event, next, now);
  return next.map((row) => row.userId);
}

/**
 * Fill open spots when nothing about the event itself changed: an account was paused, demoted or deleted, or the pause of
 * the only person waiting ended (nothing runs at that moment).
 */
export async function fillEvent(eventId: string, now: Date): Promise<string[]> {
  return db.transaction(async (tx) => {
    const [event] = await tx.select().from(eventsEvents).where(eq(eventsEvents.id, eventId)).for("update");
    return event ? fillOpenSpots(tx, event, now) : [];
  });
}

/** Move waiting people into a spot: update, reward once, notify. The caller made sure the spots exist. */
export async function giveSpots(tx: Database, event: EventRow, people: { id: string; userId: string }[], now: Date): Promise<void> {
  if (people.length === 0) return;
  await tx
    .update(eventsRegistrations)
    .set({ status: "registered", updatedAt: now })
    .where(
      inArray(
        eventsRegistrations.id,
        people.map((person) => person.id),
      ),
    );
  // Always in the same order, so two events filling up at once can't wait for each other's rewards.
  for (const { userId } of [...people].sort((a, b) => (a.userId < b.userId ? -1 : 1))) await rewardSpot(tx, event.id, userId, now);
  await sendNotice(
    tx,
    people.map((person) => person.userId),
    {
      type: "event_promoted",
      title: `You're in: ${event.title}`,
      body: `A spot opened up and it's yours. ${whenAndWhere(event)}. Can't make it anymore? Cancel your spot so the next person can come.`,
      href: memberHref(event.slug),
      emoji: "ticket",
    },
  );
}

/** Take back a spot or a place in line, together with the helper roles that need it. Returns the titles of those roles. */
export async function releaseSignUp(tx: Database, eventId: string, registration: { id: string; userId: string }, now: Date): Promise<string[]> {
  await tx.update(eventsRegistrations).set({ status: "cancelled", updatedAt: now }).where(eq(eventsRegistrations.id, registration.id));
  return releaseHelperRoles(tx, eventId, registration.userId);
}

/**
 * Take back the sign-ups of people who can't come (`cannotCome`), tell them, and pass every free spot on. For when that may
 * have changed: someone's account did (`userId`), or the event moved to a time that falls into a pause. Once an event has
 * started, its list stays as it is. Returns who got a spot.
 */
export async function settleSignUps(tx: Database, event: EventRow, opts: { now: Date; actorId: string; userId?: string }): Promise<string[]> {
  if (hasStarted(event, opts.now)) return [];
  const signedUp = await tx
    .select({
      id: eventsRegistrations.id,
      userId: eventsRegistrations.userId,
      status: eventsRegistrations.status,
      username: user.username,
      role: user.role,
      banned: user.banned,
      banExpires: user.banExpires,
    })
    .from(eventsRegistrations)
    .innerJoin(user, eq(user.id, eventsRegistrations.userId))
    .where(
      and(
        eq(eventsRegistrations.eventId, event.id),
        ne(eventsRegistrations.status, "cancelled"),
        opts.userId ? eq(eventsRegistrations.userId, opts.userId) : undefined,
      ),
    );
  const released = signedUp.filter((person) => cannotCome(person, event.startsAt));
  for (const person of released) await releaseSignUp(tx, event.id, person, opts.now);
  if (event.status === "published") {
    await sendNotice(
      tx,
      released.map((person) => person.userId),
      {
        type: "event_removed",
        title: `You're off the list for ${event.title}`,
        body: "Your account was paused or changed to guest, so your sign-up was cancelled. If you can take part again before the event, you're welcome to sign up again.",
        href: memberHref(event.slug),
        emoji: "calendar",
      },
    );
  }
  const promoted = await fillOpenSpots(tx, event, opts.now);
  for (const { userId, username, status } of released) {
    await audit(
      opts.actorId,
      "event.signup_removed",
      { ...target(event), meta: { ...about(event), userId, username, was: status, promoted: promoted.length } },
      { db: tx },
    );
  }
  return promoted;
}

async function releaseHelperRoles(tx: Database, eventId: string, userId: string): Promise<string[]> {
  const held = await tx
    .select({ id: eventsRoleSignups.id, title: eventsRoles.title })
    .from(eventsRoleSignups)
    .innerJoin(eventsRoles, eq(eventsRoles.id, eventsRoleSignups.roleId))
    .where(and(eq(eventsRoles.eventId, eventId), eq(eventsRoleSignups.userId, userId)));
  if (held.length > 0) {
    await tx.delete(eventsRoleSignups).where(
      inArray(
        eventsRoleSignups.id,
        held.map((row) => row.id),
      ),
    );
  }
  return held.map((row) => row.title);
}

/** Active accounts with a spot and, by default, those waiting. `pausedToo` adds people on a pause who kept their place. */
export async function signedUpAccounts(
  tx: Database,
  eventId: string,
  opts: { now: Date; except?: string; statuses?: readonly RegistrationStatus[]; pausedToo?: boolean },
): Promise<string[]> {
  const rows = await tx
    .select({ id: user.id })
    .from(eventsRegistrations)
    .innerJoin(user, eq(user.id, eventsRegistrations.userId))
    .where(
      and(
        eq(eventsRegistrations.eventId, eventId),
        inArray(eventsRegistrations.status, [...(opts.statuses ?? ["registered", "waitlisted"])]),
        opts.pausedToo ? participant() : activeParticipant(opts.now),
      ),
    );
  return rows.map((row) => row.id).filter((id) => id !== opts.except);
}

export async function countAttendance(tx: Database, eventId: string): Promise<number> {
  const [row] = await tx.select({ n: count() }).from(eventsAttendance).where(eq(eventsAttendance.eventId, eventId));
  return Number(row?.n ?? 0);
}

// ---------------------------------------------------------------------------------------------
// Attendance + rewards (shared by code check-in and staff marking)
// ---------------------------------------------------------------------------------------------

export type AttendanceOutcome = { created: boolean; xp: number; levelUp: boolean; newLevel: number; badges: BadgeId[] };

/** Record attendance once, with the one-time reward and the event badges. */
export async function recordAttendance(
  tx: Database,
  args: { event: Pick<EventRow, "id">; userId: string; method: AttendanceMethod; markedBy: string | null; now: Date },
): Promise<AttendanceOutcome> {
  const inserted = await tx
    .insert(eventsAttendance)
    .values({ eventId: args.event.id, userId: args.userId, method: args.method, markedBy: args.markedBy, checkedInAt: args.now })
    .onConflictDoNothing({ target: [eventsAttendance.eventId, eventsAttendance.userId] })
    .returning({ id: eventsAttendance.id });
  if (inserted.length === 0) return { created: false, xp: 0, levelUp: false, newLevel: 0, badges: [] };

  // `award` locks the person's stats row, so check-ins to two events at once still count correctly below.
  const reward = await award(args.userId, REWARDS.event_attend, "event_attend", {
    refType: EVENT_REF,
    refId: args.event.id,
    once: true,
    db: tx,
    now: args.now,
  });
  const badges: BadgeId[] = [];
  if (await awardBadge(args.userId, "first-event", { db: tx })) badges.push("first-event");
  const [attended] = await tx
    .select({ n: count() })
    .from(eventsAttendance)
    .innerJoin(eventsEvents, eq(eventsEvents.id, eventsAttendance.eventId))
    .where(and(eq(eventsAttendance.userId, args.userId), eq(eventsEvents.status, "published")));
  if (Number(attended?.n ?? 0) >= REGULAR_EVENTS && (await awardBadge(args.userId, "events-5", { db: tx }))) badges.push("events-5");
  return { created: true, xp: reward.xp, levelUp: reward.levelUp, newLevel: reward.newLevel, badges };
}
