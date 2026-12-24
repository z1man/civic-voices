import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { db, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import type { SessionUser } from "@/lib/auth/types";
import type { BadgeId } from "@/lib/badges";
import { rateLimit } from "@/lib/rate-limit";
import { clubDayKey } from "@/lib/time";
import { requireAccount, requireParticipant } from "./access";
import { CHECK_IN_ATTEMPTS, type RegistrationStatus } from "./constants";
import {
  EVENT_GONE,
  fillOpenSpots,
  lockEvent,
  recordAttendance,
  releaseSignUp,
  rewardSpot,
  signUpTotals,
  validated,
  type EventRow,
  type Opts,
} from "./internal";
import { eventsEvents, eventsRegistrations, eventsRoles, eventsRoleSignups } from "./schema";
import { hasStarted, isCheckInOpen, momentLabel, signUpsCloseAt, spotsLeft } from "./service";
import { checkInSchema, eventRefSchema, helpingSchema } from "./validation";

/**
 * What members do with events: sign up, cancel, help and check in. Every function validates its input, reloads
 * the account, and runs in one transaction that locks the event row, so a full event stays exactly full however
 * many people act at once. Server Actions (`actions.ts`) add rate limits and revalidation.
 */

type Viewer = Pick<SessionUser, "id">;

/** Where someone stands with an event, plus the anonymous counts everyone sees. */
export type Standing = {
  status: Exclude<RegistrationStatus, "cancelled"> | null;
  /** 1-based place in line while waiting. */
  position: number | null;
  registered: number;
  waiting: number;
  /** Null when there's no limit. */
  spotsLeft: number | null;
};

async function ownRegistration(tx: Database, eventId: string, userId: string) {
  const [row] = await tx
    .select()
    .from(eventsRegistrations)
    .where(and(eq(eventsRegistrations.eventId, eventId), eq(eventsRegistrations.userId, userId)))
    .limit(1);
  return row ?? null;
}

async function standingOf(tx: Database, event: EventRow, userId: string): Promise<Standing> {
  const [mine, totals] = [await ownRegistration(tx, event.id, userId), await signUpTotals(tx, event.id)];
  const status = mine && mine.status !== "cancelled" ? mine.status : null;
  let position: number | null = null;
  if (mine && status === "waitlisted") {
    const [ahead] = await tx
      .select({ n: count() })
      .from(eventsRegistrations)
      .where(
        and(
          eq(eventsRegistrations.eventId, event.id),
          eq(eventsRegistrations.status, "waitlisted"),
          sql`(${eventsRegistrations.createdAt}, ${eventsRegistrations.id}) < (select r.created_at, r.id from events_registrations r where r.id = ${mine.id})`,
        ),
      );
    position = Number(ahead?.n ?? 0) + 1;
  }
  return { status, position, registered: totals.registered, waiting: totals.waiting, spotsLeft: spotsLeft(event.capacity, totals.registered) };
}

/** Lock an event a member may act on (drafts don't exist for them). */
async function lockVisibleEvent(tx: Database, eventId: string, mode: "update" | "share" = "update"): Promise<EventRow> {
  const event = await lockEvent(tx, eventId, mode);
  if (event.status === "draft") throw new UserFacingError(EVENT_GONE);
  return event;
}

// ---------------------------------------------------------------------------------------------
// Sign-ups
// ---------------------------------------------------------------------------------------------

export type SignUpResult = Standing & { slug: string; xp: number; /** They already had a spot or a place in line. */ already: boolean };

/**
 * Take a spot, or a place on the waitlist when the event is full. People already waiting always come first, so
 * a spot that opened a moment ago goes to them. Signing up again after cancelling starts at the back of the line.
 */
export async function signUp(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<SignUpResult> {
  const { eventId } = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireParticipant(viewer, tx);
    const event = await lockVisibleEvent(tx, eventId);
    const now = opts.now ?? new Date();
    if (event.status === "cancelled") throw new UserFacingError("This event was cancelled, so sign-ups are closed.");
    if (hasStarted(event, now)) throw new UserFacingError("This event has already started, so sign-ups are closed.");

    const mine = await ownRegistration(tx, event.id, actor.id);
    const before = mine && mine.status !== "cancelled" ? mine.status : null;
    if (!before && now.getTime() >= signUpsCloseAt(event).getTime()) {
      throw new UserFacingError(`Sign-ups for this event closed on ${momentLabel(signUpsCloseAt(event))}. Ask a club leader if you'd still like to come.`);
    }

    await fillOpenSpots(tx, event, now);
    if (before) {
      const standing = await standingOf(tx, event, actor.id);
      // Someone waiting may just have been given a spot that was left over.
      return { ...standing, slug: event.slug, xp: 0, already: standing.status === before };
    }
    const totals = await signUpTotals(tx, event.id);
    const hasSpot = event.capacity === null || totals.registered < event.capacity;
    if (!hasSpot && !event.waitlist) throw new UserFacingError("The last spot was just taken, and this event doesn't have a waitlist.");

    const status: RegistrationStatus = hasSpot ? "registered" : "waitlisted";
    // Places in line never tie, even when several people sign up in the same millisecond.
    const joinedAt = totals.newest && totals.newest >= now ? new Date(totals.newest.getTime() + 1) : now;
    await tx
      .insert(eventsRegistrations)
      .values({ eventId: event.id, userId: actor.id, status, createdAt: joinedAt, updatedAt: now })
      .onConflictDoUpdate({
        target: [eventsRegistrations.eventId, eventsRegistrations.userId],
        set: { status, createdAt: joinedAt, updatedAt: now },
      });
    const xp = hasSpot ? await rewardSpot(tx, event.id, actor.id, now) : 0;
    return { ...(await standingOf(tx, event, actor.id)), slug: event.slug, xp, already: false };
  });
}

export type CancelResult = Standing & {
  slug: string;
  /** What they gave up (null when there was nothing to cancel). */
  gaveUp: "spot" | "place" | null;
  /** Helper roles that were released with the spot. */
  roles: string[];
};

/** Give up a spot (the first person waiting gets it right away) or leave the waitlist. Helper roles go too. */
export async function cancelSignUp(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<CancelResult> {
  const { eventId } = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const event = await lockVisibleEvent(tx, eventId);
    const now = opts.now ?? new Date();
    if (event.status === "cancelled") throw new UserFacingError("This event was cancelled, so there's nothing left to cancel.");
    if (hasStarted(event, now)) throw new UserFacingError("This event has already started, so sign-ups can't change anymore.");
    const mine = await ownRegistration(tx, event.id, actor.id);
    if (!mine || mine.status === "cancelled") {
      return { ...(await standingOf(tx, event, actor.id)), slug: event.slug, gaveUp: null, roles: [] };
    }
    const roles = await releaseSignUp(tx, event.id, mine, now);
    await fillOpenSpots(tx, event, now);
    return {
      ...(await standingOf(tx, event, actor.id)),
      slug: event.slug,
      gaveUp: mine.status === "registered" ? "spot" : "place",
      roles,
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Helping
// ---------------------------------------------------------------------------------------------

export type HelpingResult = { slug: string; role: string; helping: boolean; taken: number; slots: number };

/** Take or give back a helper role. Helpers need a spot at the event, and a role never gets more people than it asks for. */
export async function setHelping(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<HelpingResult> {
  const data = validated(helpingSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireParticipant(viewer, tx);
    const event = await lockVisibleEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    if (event.status === "cancelled") throw new UserFacingError("This event was cancelled, so helper roles are closed.");
    if (hasStarted(event, now)) throw new UserFacingError("This event has already started. Talk to a club leader about helping.");
    const [role] = await tx
      .select()
      .from(eventsRoles)
      .where(and(eq(eventsRoles.id, data.roleId), eq(eventsRoles.eventId, event.id)))
      .limit(1);
    if (!role) throw new UserFacingError("That helper role isn't available anymore.");

    if (!data.helping) {
      await tx.delete(eventsRoleSignups).where(and(eq(eventsRoleSignups.roleId, role.id), eq(eventsRoleSignups.userId, actor.id)));
    } else {
      const mine = await ownRegistration(tx, event.id, actor.id);
      if (mine?.status !== "registered") throw new UserFacingError("Helpers need a spot at the event. Sign up first, then pick a role.");
      const helpers = await tx.select({ userId: eventsRoleSignups.userId }).from(eventsRoleSignups).where(eq(eventsRoleSignups.roleId, role.id));
      if (!helpers.some((helper) => helper.userId === actor.id)) {
        if (helpers.length >= role.slots) throw new UserFacingError(`“${role.title}” already has everyone it needs. Thanks for offering!`);
        await tx.insert(eventsRoleSignups).values({ roleId: role.id, userId: actor.id, createdAt: now });
      }
    }
    const [taken] = await tx.select({ n: count() }).from(eventsRoleSignups).where(eq(eventsRoleSignups.roleId, role.id));
    return { slug: event.slug, role: role.title, helping: data.helping, taken: Number(taken?.n ?? 0), slots: role.slots };
  });
}

// ---------------------------------------------------------------------------------------------
// Check-in
// ---------------------------------------------------------------------------------------------

export type CheckInResult = {
  event: { id: string; slug: string; title: string; startsAt: Date; endsAt: Date };
  /** They had already checked in; nothing new was recorded. */
  already: boolean;
  xp: number;
  levelUp: boolean;
  newLevel: number;
  badges: BadgeId[];
};

/**
 * Check in with the code shown at the event: rate-limited per person, only while check-in is open and the event
 * isn't cancelled, once per person. No sign-up needed, so people who turn up on the day count too.
 */
export async function checkInWithCode(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<CheckInResult> {
  const actor = await requireParticipant(viewer);
  const { code } = validated(checkInSchema, input);

  const limit = await rateLimit(`events:check-in:${actor.id}`, CHECK_IN_ATTEMPTS);
  if (!limit.ok) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSec / 60));
    throw new UserFacingError(
      `That's a lot of tries. Wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again, or ask a club leader to mark you present.`,
    );
  }

  return db.transaction(async (tx) => {
    await requireParticipant(viewer, tx);
    const now = opts.now ?? new Date();
    const candidates = await tx
      .select()
      .from(eventsEvents)
      .where(eq(eventsEvents.code, code))
      .orderBy(desc(eventsEvents.checkInOpenedAt))
      .limit(5);
    const match = candidates.find((candidate) => isCheckInOpen(candidate, now));
    const event = match ? await lockEvent(tx, match.id, "share") : null;
    if (!event || !isCheckInOpen(event, now)) {
      const recent = event ?? candidates[0];
      if (recent?.status === "cancelled") throw new UserFacingError("That event was cancelled, so check-in is closed.");
      if (recent?.checkInClosesAt && clubDayKey(recent.checkInClosesAt) === clubDayKey(now)) {
        throw new UserFacingError("Check-in for this event has closed. Ask a club leader to mark you present.");
      }
      throw new UserFacingError("That code doesn't match an open check-in. Check the code on the screen and try again.");
    }
    const outcome = await recordAttendance(tx, { event, userId: actor.id, method: "code", markedBy: null, now });
    return {
      event: { id: event.id, slug: event.slug, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt },
      already: !outcome.created,
      xp: outcome.xp,
      levelUp: outcome.levelUp,
      newLevel: outcome.newLevel,
      badges: outcome.badges,
    };
  });
}
