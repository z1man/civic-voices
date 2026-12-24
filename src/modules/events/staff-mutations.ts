import "server-only";
import { and, asc, eq, gt, inArray, isNull, like, ne, not, or, sql } from "drizzle-orm";
import { db, type Database } from "@/db";
import { notifications, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/types";
import { shortCode } from "@/lib/codes";
import { toCsv } from "@/lib/csv";
import { notifyMany } from "@/lib/notifications";
import { plural } from "@/lib/text";
import { clubDayKey, formatClub } from "@/lib/time";
import { activeParticipant, assertCanPublishPublicly, canPublishPublicly, reloadAccount, requireEventStaff } from "./access";
import { CHECK_IN_CODE_LENGTH, EVENT_LIMITS, type RegistrationStatus } from "./constants";
import { lockPlannableIdea, markIdeaPlanned } from "./idea-mutations";
import {
  about,
  assertCleanText,
  countAttendance,
  fillOpenSpots,
  giveSpots,
  lockEvent,
  noticeRound,
  recordAttendance,
  releaseSignUp,
  sendNotice,
  settleSignUps,
  signedUpAccounts,
  signUpTotals,
  target,
  validated,
  whenAndWhere,
  type EventRow,
  type Notice,
  type Opts,
} from "./internal";
import { eventsAttendance, eventsEvents, eventsIdeas, eventsIdeaVotes, eventsRegistrations, eventsRoles, eventsRoleSignups } from "./schema";
import {
  canOpenCheckIn,
  canRecordAttendance,
  eventDay,
  freeSlug,
  hasEnded,
  hasStarted,
  isCheckInOpen,
  memberHref,
  momentLabel,
  nextOccurrence,
  publishProblems,
  roleHref,
  slugBase,
} from "./service";
import { loadSignUpSheet } from "./staff-queries";
import {
  attendanceSchema,
  cancelEventSchema,
  createEventSchema,
  dateRangeProblem,
  eventRefSchema,
  giveSpotSchema,
  openCheckInSchema,
  publishSchema,
  recapSchema,
  registrationRefSchema,
  restoreSchema,
  roleMemberSchema,
  roleRefSchema,
  roleSchema,
  updateEventSchema,
} from "./validation";

/**
 * The organizer's side: the whole life of an event from draft to recap. Every function validates its input,
 * reloads the acting account, checks the permission and that every id belongs to the event, and runs in one
 * transaction with the event row locked. Everything here is audited (`event.*`).
 */

type Viewer = Pick<SessionUser, "id">;

/** The event changed since the organizer opened it. Actions turn this into an "edit conflict" form error. */
export class EditConflictError extends UserFacingError {
  constructor(message = "Someone else saved changes to this event after you opened it. Copy anything you want to keep, then load the latest version.") {
    super(message);
    this.name = "EditConflictError";
  }
}

// ---------------------------------------------------------------------------------------------
// Drafts and edits
// ---------------------------------------------------------------------------------------------

type EventTexts = { title: string; summary: string; description: string; location: string; familyNote: string };

function assertCleanEvent(data: EventTexts): void {
  assertCleanText("title", data.title);
  assertCleanText("summary", data.summary);
  assertCleanText("description", data.description);
  assertCleanText("place", data.location);
  assertCleanText("note for families", data.familyNote);
}

/**
 * A free address for a title. Picking is done one transaction at a time (the lock is released on commit), so
 * organizers who save the same title at the same moment each get their own.
 */
async function pickSlug(tx: Database, title: string, exceptId?: string): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('events_events.slug'))`);
  const base = slugBase(title);
  const rows = await tx
    .select({ slug: eventsEvents.slug })
    .from(eventsEvents)
    .where(and(or(eq(eventsEvents.slug, base), like(eventsEvents.slug, `${base}-%`)), exceptId ? ne(eventsEvents.id, exceptId) : undefined));
  return freeSlug(base, new Set(rows.map((row) => row.slug)));
}

/** Add a draft, optionally from a member's idea (which is then marked as planned). */
export async function createEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ id: string; slug: string }> {
  const { date, ideaId, ...data } = validated(createEventSchema, input);
  const now = opts.now ?? new Date();
  const problem = dateRangeProblem(date, now);
  if (problem) throw new UserFacingError(problem);
  assertCleanEvent(data);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    if (data.audience === "public") assertCanPublishPublicly(actor, "Only the advisor can make an event public. Save it for members, or ask the advisor.");
    const idea = ideaId ? await lockPlannableIdea(tx, ideaId) : null;
    const [event] = await tx
      .insert(eventsEvents)
      .values({ ...data, slug: await pickSlug(tx, data.title), status: "draft", createdBy: actor.id })
      .returning();
    if (idea) await markIdeaPlanned(tx, idea, event.id, actor.id, now);
    await audit(
      actor.id,
      "event.created",
      { ...target(event), meta: { ...about(event), audience: event.audience, ...(idea ? { ideaId: idea.id } : {}) } },
      { db: tx },
    );
    return { id: event.id, slug: event.slug };
  });
}

export type UpdateResult = {
  slug: string;
  version: number;
  /** People with a spot or on the waitlist who were told about a new time or place. */
  notified: number;
  /** People who moved off the waitlist because there's more room now. */
  promoted: number;
};

/**
 * Save the event's details. `version` must be the one the editor opened. On a published event, a new time or
 * place is sent to everyone signed up or waiting, and a higher limit fills from the waitlist right away. A new time also
 * passes on the spots of people whose pause it falls into.
 */
export async function updateEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<UpdateResult> {
  const { eventId, version, date, ...data } = validated(updateEventSchema, input);
  assertCleanEvent(data);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, eventId);
    const now = opts.now ?? new Date();
    if (event.audience === "public" && event.status !== "draft") {
      assertCanPublishPublicly(actor, "This event is on the public website, so only the advisor can change its details.");
    }
    if (data.audience === "public" && event.audience !== "public") {
      assertCanPublishPublicly(actor, "Only the advisor can make an event public. Keep it for members, or ask the advisor.");
    }
    if (event.version !== version) throw new EditConflictError();
    const otherDay = date !== clubDayKey(event.startsAt);
    const problem = otherDay ? dateRangeProblem(date, now) : null;
    if (problem) throw new UserFacingError(problem);
    if (event.status !== "draft") {
      const missing = publishProblems({ ...data, hasRoom: !!data.onlineUrl });
      if (missing.length > 0) throw new UserFacingError(`Members can already see this event. ${missing.join(" ")}`);
    }
    const { registered } = await signUpTotals(tx, event.id);
    if (data.capacity !== null && data.capacity < registered) {
      throw new UserFacingError(
        `${plural(registered, "person", "people")} already ${registered === 1 ? "has" : "have"} a spot. Set the limit to ${registered} or more, or remove people in Sign-ups first.`,
      );
    }

    const changes = {
      title: data.title !== event.title,
      time: data.startsAt.getTime() !== event.startsAt.getTime() || data.endsAt.getTime() !== event.endsAt.getTime(),
      place: data.location !== event.location || !!data.onlineUrl !== !!event.onlineUrl,
      limit: data.capacity !== event.capacity,
      audience: data.audience !== event.audience,
    };
    const slug = event.status === "draft" && changes.title ? await pickSlug(tx, data.title, event.id) : event.slug;
    const [updated] = await tx
      .update(eventsEvents)
      // Another day deserves another reminder.
      .set({ ...data, slug, editedBy: actor.id, version: event.version + 1, updatedAt: now, ...(otherDay ? { reminderSentAt: null } : {}) })
      .where(eq(eventsEvents.id, event.id))
      .returning();

    const promoted = changes.time ? await settleSignUps(tx, updated, { now, actorId: actor.id }) : await fillOpenSpots(tx, updated, now);
    let notified = 0;
    if (changes.time || changes.place) {
      await dropUnreadReminders(tx, updated);
      if (updated.status === "published" && !hasEnded(updated, now)) notified = await tellAboutMove(tx, updated, changes, { now, actor });
    }
    const changed = Object.entries(changes).flatMap(([field, different]) => (different ? [field] : []));
    await audit(
      actor.id,
      "event.updated",
      { ...target(updated), meta: { ...about(updated), changed: changed.length ? changed : ["text"], notified, promoted: promoted.length } },
      { db: tx },
    );
    return { slug: updated.slug, version: updated.version, notified, promoted: promoted.length };
  });
}

/**
 * A new time or place goes to everyone signed up or waiting. It replaces an unread notice about an earlier move, so for
 * people who missed another kind of change it names both: nobody reads about the new place only and comes at the old time.
 */
async function tellAboutMove(tx: Database, event: EventRow, moved: { time: boolean; place: boolean }, opts: { now: Date; actor: SessionUser }): Promise<number> {
  const both = "New time and place";
  const what = moved.time && moved.place ? both : moved.time ? "New time" : "New place";
  const notice = (change: string) =>
    ({
      type: "event_updated",
      title: `${change}: ${event.title}`,
      body: `${whenAndWhere(event)}. If you can't make it anymore, please cancel so someone else can come.`,
      href: memberHref(event.slug),
      emoji: "calendar",
    }) satisfies Notice;
  const people = await noticeRound(tx, event.id, opts);
  if (people.length === 0) return 0;
  const missed = await tx
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        inArray(notifications.userId, people),
        eq(notifications.type, notice(what).type),
        eq(notifications.href, notice(what).href),
        isNull(notifications.readAt),
        not(like(notifications.title, `${what}:%`)),
      ),
    );
  const missedMore = new Set(missed.map((row) => row.userId));
  const told = await sendNotice(tx, people.filter((id) => !missedMore.has(id)), notice(what));
  return told + (await sendNotice(tx, [...missedMore], notice(both)));
}

const REMINDER = "event_reminder";

/** A reminder nobody has read yet would still name the old time or place; the notice about the move has the new one. */
async function dropUnreadReminders(tx: Database, event: EventRow): Promise<void> {
  await tx.delete(notifications).where(
    and(
      inArray(
        notifications.userId,
        tx.select({ id: eventsRegistrations.userId }).from(eventsRegistrations).where(eq(eventsRegistrations.eventId, event.id)),
      ),
      eq(notifications.type, REMINDER),
      eq(notifications.href, memberHref(event.slug)),
      isNull(notifications.readAt),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------------------------

/**
 * Put a draft in front of members (and the public, when the advisor made it public), exactly as the organizer read it:
 * `version` must be the one on their screen. With `notify`, every member hears about it once. People who suggested or voted
 * for the idea behind it always do.
 */
export async function publishEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; notified: number }> {
  const data = validated(publishSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    if (event.status === "published") throw new UserFacingError("This event is already published.");
    if (event.status === "cancelled") throw new UserFacingError("This event is cancelled. Restore it instead.");
    if (event.audience === "public") assertCanPublishPublicly(actor, "Only the advisor can publish a public event. Ask the advisor, or change it to members only.");
    if (event.version !== data.version) {
      throw new EditConflictError("Someone else changed this event after you opened it. Load the latest version and read it before you publish.");
    }
    const missing = publishProblems({ ...event, hasRoom: !!event.onlineUrl });
    if (missing.length > 0) throw new UserFacingError(`Almost there. ${missing.join(" ")}`);

    await tx.update(eventsEvents).set({ status: "published", publishedAt: now, editedBy: actor.id }).where(eq(eventsEvents.id, event.id));

    let notified = 0;
    if (!hasEnded(event, now)) {
      const supporters = await ideaSupporters(tx, event.id, now, actor.id);
      notified += await notifyMany(
        supporters,
        {
          type: "event_new",
          title: `An idea you supported is happening: ${event.title}`,
          body: whenAndWhere(event),
          href: memberHref(event.slug),
          emoji: event.emoji,
        },
        { db: tx },
      );
      if (data.notify) {
        const everyone = await tx.select({ id: user.id }).from(user).where(activeParticipant(now));
        notified += await notifyMany(
          everyone.map((row) => row.id).filter((id) => id !== actor.id && !supporters.includes(id)),
          { type: "event_new", title: `New event: ${event.title}`, body: whenAndWhere(event), href: memberHref(event.slug), emoji: event.emoji },
          { db: tx },
        );
      }
    }
    await audit(actor.id, "event.published", { ...target(event), meta: { ...about(event), audience: event.audience, notified } }, { db: tx });
    return { slug: event.slug, notified };
  });
}

/** The author of the idea behind an event and everyone who voted for it. */
async function ideaSupporters(tx: Database, eventId: string, now: Date, except: string): Promise<string[]> {
  const ideas = await tx
    .select({ id: eventsIdeas.id, authorId: eventsIdeas.authorId })
    .from(eventsIdeas)
    .where(and(eq(eventsIdeas.eventId, eventId), eq(eventsIdeas.status, "published")));
  if (ideas.length === 0) return [];
  const votes = await tx
    .select({ userId: eventsIdeaVotes.userId })
    .from(eventsIdeaVotes)
    .where(
      inArray(
        eventsIdeaVotes.ideaId,
        ideas.map((idea) => idea.id),
      ),
    );
  const ids = [...new Set([...ideas.map((idea) => idea.authorId), ...votes.map((vote) => vote.userId)])].filter((id) => id !== except);
  if (ids.length === 0) return [];
  const active = await tx
    .select({ id: user.id })
    .from(user)
    .where(and(inArray(user.id, ids), activeParticipant(now)));
  return active.map((row) => row.id);
}

/** Call an event off with a reason. Sign-ups are kept, so restoring it brings everyone back. */
export async function cancelEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; notified: number }> {
  const data = validated(cancelEventSchema, input);
  assertCleanText("reason", data.reason);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    if (event.status === "cancelled") throw new UserFacingError("This event is already cancelled.");
    if (event.status === "draft") throw new UserFacingError("Nobody has seen this draft yet. Delete it instead.");
    const present = await countAttendance(tx, event.id);
    if (present > 0) {
      throw new UserFacingError(
        `${plural(present, "person has", "people have")} already checked in, so this event can't be cancelled. If it really didn't happen, mark them absent first.`,
      );
    }
    await tx
      .update(eventsEvents)
      .set({ status: "cancelled", cancelReason: data.reason, editedBy: actor.id, ...(isCheckInOpen(event, now) ? { checkInClosesAt: now } : {}) })
      .where(eq(eventsEvents.id, event.id));
    const notified = hasEnded(event, now)
      ? 0
      : await sendNotice(tx, await noticeRound(tx, event.id, { now, actor, always: true }), {
          type: "event_cancelled",
          title: `Cancelled: ${event.title} (${eventDay(event, "short")})`,
          body: data.reason,
          href: memberHref(event.slug),
          emoji: "calendar",
        });
    await audit(actor.id, "event.cancelled", { ...target(event), meta: { ...about(event), note: data.reason, notified } }, { db: tx });
    return { slug: event.slug, notified };
  });
}

/** Bring a cancelled event back as the organizer read it (same `version`), with everyone who was signed up or waiting. */
export async function restoreEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; notified: number }> {
  const data = validated(restoreSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    if (event.status !== "cancelled") throw new UserFacingError("This event isn't cancelled.");
    if (event.audience === "public") assertCanPublishPublicly(actor, "Only the advisor can put a public event back on the website.");
    if (event.version !== data.version) {
      throw new EditConflictError("Someone else changed this event after you opened it. Reload the page and read it before you restore it.");
    }
    const [restored] = await tx
      .update(eventsEvents)
      .set({ status: "published", cancelReason: null, editedBy: actor.id })
      .where(eq(eventsEvents.id, event.id))
      .returning();
    const notified = hasEnded(event, now)
      ? 0
      : await sendNotice(tx, await noticeRound(tx, event.id, { now, actor }), {
          type: "event_restored",
          title: `Back on: ${event.title}`,
          body: `${whenAndWhere(event)}. Your sign-up still stands.`,
          href: memberHref(event.slug),
          emoji: event.emoji,
        });
    await fillOpenSpots(tx, restored, now);
    await audit(actor.id, "event.restored", { ...target(event), meta: { ...about(event), notified } }, { db: tx });
    return { slug: event.slug, notified };
  });
}

/** Copy an event into a new draft on the next matching weekday, with its helper roles but none of its people. */
export async function duplicateEvent(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ id: string }> {
  const data = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, data.eventId, "share");
    const now = opts.now ?? new Date();
    const audience = event.audience === "public" && canPublishPublicly(actor) ? "public" : "members";
    const [copy] = await tx
      .insert(eventsEvents)
      .values({
        slug: await pickSlug(tx, event.title),
        title: event.title,
        summary: event.summary,
        description: event.description,
        kind: event.kind,
        emoji: event.emoji,
        tone: event.tone,
        audience,
        ...nextOccurrence(event, now),
        location: event.location,
        locationPublic: audience === "public" && event.locationPublic,
        onlineUrl: event.onlineUrl,
        capacity: event.capacity,
        waitlist: event.waitlist,
        familyNote: event.familyNote,
        createdBy: actor.id,
      })
      .returning();
    const roles = await tx.select().from(eventsRoles).where(eq(eventsRoles.eventId, event.id)).orderBy(asc(eventsRoles.createdAt), asc(eventsRoles.id));
    if (roles.length > 0) {
      await tx.insert(eventsRoles).values(
        roles.map((role, index) => ({
          eventId: copy.id,
          title: role.title,
          description: role.description,
          slots: role.slots,
          // Keeps the roles in the same order.
          createdAt: new Date(now.getTime() + index),
        })),
      );
    }
    await audit(actor.id, "event.duplicated", { ...target(copy), meta: { ...about(copy), from: event.id } }, { db: tx });
    return { id: copy.id };
  });
}

/** Only drafts can be deleted. An idea that was waiting for this event opens for votes again. */
export async function deleteDraft(viewer: Viewer, input: unknown): Promise<{ title: string }> {
  const data = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    if (event.status !== "draft") throw new UserFacingError("Only drafts can be deleted. Cancel this event instead, so everyone who signed up knows.");
    await tx
      .update(eventsIdeas)
      .set({ outcome: "open", eventId: null, decidedBy: null, decidedAt: null, updatedAt: new Date() })
      .where(eq(eventsIdeas.eventId, event.id));
    await tx.delete(eventsEvents).where(eq(eventsEvents.id, event.id));
    await audit(actor.id, "event.deleted", { ...target(event), meta: about(event) }, { db: tx });
    return { title: event.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Sign-ups
// ---------------------------------------------------------------------------------------------

async function registrationOf(tx: Database, event: EventRow, registrationId: string) {
  const [registration] = await tx
    .select()
    .from(eventsRegistrations)
    .where(and(eq(eventsRegistrations.id, registrationId), eq(eventsRegistrations.eventId, event.id)))
    .limit(1);
  if (!registration) throw new UserFacingError("That sign-up isn't part of this event.");
  return registration;
}

function assertPublished(event: EventRow, what: string): void {
  if (event.status === "draft") throw new UserFacingError(`Publish this event before you ${what}.`);
  if (event.status === "cancelled") throw new UserFacingError(`This event is cancelled. Restore it before you ${what}.`);
}

/**
 * Move one person off the waitlist. When the event is full, `addSpot` raises the limit by one for them, so the
 * event still never has more people than spots.
 */
export async function giveSpot(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; name: string; capacity: number | null }> {
  const data = validated(giveSpotSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    assertPublished(event, "change the waitlist");
    if (hasStarted(event, now)) throw new UserFacingError("This event has started, so the waitlist is closed. Mark people present in Check-in instead.");
    const registration = await registrationOf(tx, event, data.registrationId);
    if (registration.status === "registered") throw new UserFacingError("They already have a spot.");
    if (registration.status === "cancelled") throw new UserFacingError("They left the waitlist.");
    const person = await reloadAccount(registration.userId, tx);
    if (!person || !can(person, "rewards.earn")) throw new UserFacingError("Only active club accounts can have a spot.");

    const { registered } = await signUpTotals(tx, event.id);
    let capacity = event.capacity;
    const full = capacity !== null && registered >= capacity;
    if (full && capacity !== null) {
      if (!data.addSpot) throw new UserFacingError("This event is full. Add one more spot for them, or wait until someone cancels.");
      if (capacity >= EVENT_LIMITS.capacity) throw new UserFacingError(`Events can have at most ${EVENT_LIMITS.capacity} spots.`);
      capacity += 1;
      await tx.update(eventsEvents).set({ capacity, version: event.version + 1, editedBy: actor.id }).where(eq(eventsEvents.id, event.id));
    }
    await giveSpots(tx, event, [registration], now);
    await audit(
      actor.id,
      "event.spot_given",
      { ...target(event), meta: { ...about(event), userId: person.id, username: person.username, addedSpot: full } },
      { db: tx },
    );
    return { slug: event.slug, name: person.displayName, capacity };
  });
}

/** Take someone off the list (they're told). A freed spot goes to the first person waiting. */
export async function removeSignUp(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; name: string; promoted: number }> {
  const data = validated(registrationRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    const registration = await registrationOf(tx, event, data.registrationId);
    if (registration.status === "cancelled") throw new UserFacingError("They already cancelled.");
    const person = await reloadAccount(registration.userId, tx);
    await releaseSignUp(tx, event.id, registration, now);
    if (registration.userId !== actor.id && event.status === "published" && !hasEnded(event, now)) {
      await sendNotice(tx, [registration.userId], {
        type: "event_removed",
        title: `You're off the list for ${event.title}`,
        body: "A club leader removed your sign-up. If that's a surprise, please talk to a leader or the advisor.",
        href: memberHref(event.slug),
        emoji: "calendar",
      });
    }
    const promoted = await fillOpenSpots(tx, event, now);
    await audit(
      actor.id,
      "event.signup_removed",
      {
        ...target(event),
        meta: { ...about(event), userId: registration.userId, username: person?.username, was: registration.status, promoted: promoted.length },
      },
      { db: tx },
    );
    return { slug: event.slug, name: person?.displayName ?? "That person", promoted: promoted.length };
  });
}

/** One reminder, to everyone who has a spot. Moving the event to another day allows a new one (see `updateEvent`). */
export async function sendReminder(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; notified: number }> {
  const data = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    assertPublished(event, "send a reminder");
    if (hasEnded(event, now)) throw new UserFacingError("This event has already ended.");
    if (event.reminderSentAt) {
      throw new UserFacingError(`A reminder already went out on ${momentLabel(event.reminderSentAt)}. One per event keeps notifications calm.`);
    }
    const recipients = await signedUpAccounts(tx, event.id, { now, except: actor.id, statuses: ["registered"] });
    if (recipients.length === 0) throw new UserFacingError("Nobody else has signed up yet, so there's no one to remind.");
    await tx.update(eventsEvents).set({ reminderSentAt: now }).where(eq(eventsEvents.id, event.id));
    const notified = await notifyMany(
      recipients,
      {
        type: REMINDER,
        // Someone may open the bell a day later, so this names the date instead of "tomorrow".
        title: `Reminder: ${event.title} on ${momentLabel(event.startsAt)}`,
        body: `${whenAndWhere(event)}. Can't make it? Cancel your spot so the next person can come.`,
        href: memberHref(event.slug),
        emoji: "alarm-clock",
      },
      { db: tx },
    );
    await audit(actor.id, "event.reminder_sent", { ...target(event), meta: { ...about(event), notified } }, { db: tx });
    return { slug: event.slug, notified };
  });
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

async function roleOf(tx: Database, event: EventRow, roleId: string) {
  const [role] = await tx
    .select()
    .from(eventsRoles)
    .where(and(eq(eventsRoles.id, roleId), eq(eventsRoles.eventId, event.id)))
    .limit(1);
  if (!role) throw new UserFacingError("That helper role isn't part of this event.");
  return role;
}

const helpersOf = (tx: Database, roleId: string) =>
  tx.select({ userId: eventsRoleSignups.userId }).from(eventsRoleSignups).where(eq(eventsRoleSignups.roleId, roleId));

/** Add a helper role, or edit one (never fewer slots than helpers it already has). */
export async function saveRole(viewer: Viewer, input: unknown): Promise<{ slug: string; title: string; created: boolean }> {
  const data = validated(roleSchema, input);
  assertCleanText("name of the role", data.title);
  assertCleanText("description", data.description);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, data.eventId);
    if (event.status === "cancelled") throw new UserFacingError("This event is cancelled. Restore it before you change helper roles.");
    const values = { title: data.title, description: data.description, slots: data.slots };
    if (!data.roleId) {
      const roles = await tx.$count(eventsRoles, eq(eventsRoles.eventId, event.id));
      if (roles >= EVENT_LIMITS.roles) throw new UserFacingError(`An event can have up to ${EVENT_LIMITS.roles} helper roles.`);
      await tx.insert(eventsRoles).values({ eventId: event.id, ...values });
    } else {
      const role = await roleOf(tx, event, data.roleId);
      const helpers = (await helpersOf(tx, role.id)).length;
      if (data.slots < helpers) {
        throw new UserFacingError(`${plural(helpers, "helper")} already ${helpers === 1 ? "has" : "have"} this role. Ask for ${helpers} or more, or remove someone first.`);
      }
      await tx.update(eventsRoles).set(values).where(eq(eventsRoles.id, role.id));
    }
    await audit(
      actor.id,
      data.roleId ? "event.role_updated" : "event.role_added",
      { ...target(event), meta: { ...about(event), role: data.title, slots: data.slots } },
      { db: tx },
    );
    return { slug: event.slug, title: data.title, created: !data.roleId };
  });
}

/** Remove a role and tell the people who had it. */
export async function deleteRole(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; title: string; notified: number }> {
  const data = validated(roleRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    const role = await roleOf(tx, event, data.roleId);
    const helpers = await helpersOf(tx, role.id);
    await tx.delete(eventsRoles).where(eq(eventsRoles.id, role.id));
    let notified = 0;
    if (event.status === "published" && !hasStarted(event, now)) {
      notified = await sendNotice(
        tx,
        helpers.map((helper) => helper.userId).filter((id) => id !== actor.id),
        {
          type: "event_helper",
          title: `“${role.title}” isn't needed anymore`,
          body: `The plan for ${event.title} changed. You still have your spot at the event.`,
          href: roleHref(event.slug, role.id),
          emoji: "handshake",
        },
      );
    }
    await audit(actor.id, "event.role_removed", { ...target(event), meta: { ...about(event), role: role.title, helpers: helpers.length } }, { db: tx });
    return { slug: event.slug, title: role.title, notified };
  });
}

/** Put someone who has a spot down for a role (they're told, and can give it back). */
export async function assignHelper(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; name: string; role: string }> {
  const data = validated(roleMemberSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    assertPublished(event, "assign helpers");
    const role = await roleOf(tx, event, data.roleId);
    const [registration] = await tx
      .select({ status: eventsRegistrations.status })
      .from(eventsRegistrations)
      .where(and(eq(eventsRegistrations.eventId, event.id), eq(eventsRegistrations.userId, data.userId)))
      .limit(1);
    const person = await reloadAccount(data.userId, tx);
    if (!person || registration?.status !== "registered") throw new UserFacingError("Helpers need a spot at the event first.");
    const helpers = await helpersOf(tx, role.id);
    if (helpers.some((helper) => helper.userId === person.id)) throw new UserFacingError(`${person.displayName} already has this role.`);
    if (helpers.length >= role.slots) throw new UserFacingError(`“${role.title}” already has everyone it needs.`);
    await tx.insert(eventsRoleSignups).values({ roleId: role.id, userId: person.id, createdAt: now });
    if (person.id !== actor.id && !hasEnded(event, now)) {
      await sendNotice(tx, [person.id], {
        type: "event_helper",
        title: `You're helping with “${role.title}”`,
        body: `A club leader put you down for it at ${event.title}. If that doesn't work for you, give the role back on the event page.`,
        href: roleHref(event.slug, role.id),
        emoji: "handshake",
      });
    }
    await audit(
      actor.id,
      "event.helper_assigned",
      { ...target(event), meta: { ...about(event), role: role.title, userId: person.id, username: person.username } },
      { db: tx },
    );
    return { slug: event.slug, name: person.displayName, role: role.title };
  });
}

/** Take someone off a role; they keep their spot at the event. */
export async function removeHelper(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; name: string; role: string }> {
  const data = validated(roleMemberSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    const role = await roleOf(tx, event, data.roleId);
    const removed = await tx
      .delete(eventsRoleSignups)
      .where(and(eq(eventsRoleSignups.roleId, role.id), eq(eventsRoleSignups.userId, data.userId)))
      .returning({ id: eventsRoleSignups.id });
    if (removed.length === 0) throw new UserFacingError("They don't have this role anymore.");
    const person = await reloadAccount(data.userId, tx);
    if (data.userId !== actor.id && event.status === "published" && !hasEnded(event, now)) {
      await sendNotice(tx, [data.userId], {
        type: "event_helper",
        title: `You're no longer down for “${role.title}”`,
        body: `A club leader changed the helper list for ${event.title}. You still have your spot at the event.`,
        href: roleHref(event.slug, role.id),
        emoji: "handshake",
      });
    }
    await audit(
      actor.id,
      "event.helper_removed",
      { ...target(event), meta: { ...about(event), role: role.title, userId: data.userId, username: person?.username } },
      { db: tx },
    );
    return { slug: event.slug, name: person?.displayName ?? "That person", role: role.title };
  });
}

// ---------------------------------------------------------------------------------------------
// Check-in, attendance, recap
// ---------------------------------------------------------------------------------------------

/** A fresh code that no other open event check-in is using right now. */
async function freshCode(tx: Database, now: Date): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = shortCode(CHECK_IN_CODE_LENGTH);
    const [clash] = await tx
      .select({ id: eventsEvents.id })
      .from(eventsEvents)
      .where(and(eq(eventsEvents.code, code), gt(eventsEvents.checkInClosesAt, now)))
      .limit(1);
    if (!clash) return code;
  }
  throw new Error("Couldn't generate a unique check-in code.");
}

export async function openCheckIn(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; code: string; closesAt: Date }> {
  const data = validated(openCheckInSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    assertPublished(event, "open check-in");
    if (!canOpenCheckIn(event, now)) throw new UserFacingError(`Check-in can only open on the day of the event (${eventDay(event)}).`);
    if (isCheckInOpen(event, now)) throw new UserFacingError("Check-in is already open.");
    const code = await freshCode(tx, now);
    const closesAt = new Date(now.getTime() + data.minutes * 60_000);
    await tx.update(eventsEvents).set({ code, checkInOpenedAt: now, checkInClosesAt: closesAt }).where(eq(eventsEvents.id, event.id));
    await audit(actor.id, "event.check_in_opened", { ...target(event), meta: { ...about(event), minutes: data.minutes } }, { db: tx });
    return { slug: event.slug, code, closesAt };
  });
}

export async function closeCheckIn(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string }> {
  const data = validated(eventRefSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    if (!isCheckInOpen(event, now)) throw new UserFacingError("Check-in isn't open right now.");
    await tx.update(eventsEvents).set({ checkInClosesAt: now }).where(eq(eventsEvents.id, event.id));
    await audit(
      actor.id,
      "event.check_in_closed",
      { ...target(event), meta: { ...about(event), present: await countAttendance(tx, event.id) } },
      { db: tx },
    );
    return { slug: event.slug };
  });
}

const PRESENT_NOTICE = "event_attendance";

export type AttendanceChange = { slug: string; present: boolean; changed: boolean; name: string; xp: number };

/** Mark someone present (rewards like a code check-in) or absent (rewards already earned stay, the notice about it goes). */
export async function setAttendance(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AttendanceChange> {
  const data = validated(attendanceSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx);
    const event = await lockEvent(tx, data.eventId, "share");
    const now = opts.now ?? new Date();
    assertPublished(event, "take attendance");
    if (!canRecordAttendance(event, now)) throw new UserFacingError(`You can take attendance from the day of the event (${eventDay(event)}) on.`);
    const person = await reloadAccount(data.userId, tx);
    if (!person) throw new UserFacingError("That member could not be found.");
    const meta = { ...about(event), userId: person.id, username: person.username };

    if (data.present) {
      if (!can(person, "rewards.earn")) throw new UserFacingError("Only active club accounts can be marked present.");
      const outcome = await recordAttendance(tx, { event, userId: person.id, method: "staff", markedBy: actor.id, now });
      if (outcome.created) {
        await audit(actor.id, "event.attendance_marked", { ...target(event), meta }, { db: tx });
        if (person.id !== actor.id) {
          await sendNotice(tx, [person.id], {
            type: PRESENT_NOTICE,
            title: `You're marked present at ${event.title}`,
            body: `A club leader checked you in.${outcome.xp > 0 ? ` +${outcome.xp} XP.` : ""} Thanks for coming!`,
            href: memberHref(event.slug),
            emoji: "check-mark",
          });
        }
      }
      return { slug: event.slug, present: true, changed: outcome.created, name: person.displayName, xp: outcome.xp };
    }

    const removed = await tx
      .delete(eventsAttendance)
      .where(and(eq(eventsAttendance.eventId, event.id), eq(eventsAttendance.userId, person.id)))
      .returning({ id: eventsAttendance.id });
    if (removed.length > 0) {
      await tx
        .delete(notifications)
        .where(and(eq(notifications.userId, person.id), eq(notifications.type, PRESENT_NOTICE), eq(notifications.href, memberHref(event.slug))));
      await audit(actor.id, "event.attendance_removed", { ...target(event), meta }, { db: tx });
    }
    return { slug: event.slug, present: false, changed: removed.length > 0, name: person.displayName, xp: 0 };
  });
}

/** The recap is for members, also on public events, so leaders can write it. Saving an empty one takes it down. */
export async function saveRecap(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; version: number }> {
  const data = validated(recapSchema, input);
  assertCleanText("recap", data.recap);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: true });
    const event = await lockEvent(tx, data.eventId);
    const now = opts.now ?? new Date();
    assertPublished(event, "write a recap");
    if (!hasStarted(event, now)) throw new UserFacingError("You can write the recap once the event has started.");
    if (event.version !== data.version) throw new EditConflictError();
    if (event.recap === data.recap) return { slug: event.slug, version: event.version };
    const version = event.version + 1;
    await tx.update(eventsEvents).set({ recap: data.recap, version, editedBy: actor.id }).where(eq(eventsEvents.id, event.id));
    await audit(actor.id, "event.recap_saved", { ...target(event), meta: { ...about(event), characters: data.recap.length } }, { db: tx });
    return { slug: event.slug, version };
  });
}

// ---------------------------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------------------------

const STATUS_CSV: Record<RegistrationStatus, string> = { registered: "Signed up", waitlisted: "Waitlist", cancelled: "Cancelled" };

/** Everyone who signed up, waited, cancelled or attended: display names and usernames, never emails. Audited. */
export async function exportSignUps(viewer: Viewer, eventId: string): Promise<{ filename: string; csv: string } | null> {
  const parsed = eventRefSchema.safeParse({ eventId });
  if (!parsed.success) return null;
  const actor = await requireEventStaff(viewer);
  const [event] = await db.select().from(eventsEvents).where(eq(eventsEvents.id, parsed.data.eventId)).limit(1);
  if (!event) return null;
  const sheet = await loadSignUpSheet(db, event.id);
  const stamp = (date: Date | null) => (date ? formatClub(date, "yyyy-MM-dd HH:mm") : "");
  const rows = [
    ["Display name", "Username", "Role", "Sign-up", "Waitlist place", "Signed up (Pacific time)", "Helper roles", "Attended", "How", "Checked in (Pacific time)"],
    ...sheet.map((entry) => [
      entry.displayName,
      entry.username,
      ROLE_LABELS[entry.role],
      entry.status ? STATUS_CSV[entry.status] : "Didn't sign up",
      entry.position,
      stamp(entry.joinedAt),
      entry.helperRoles.join("; "),
      entry.attendance ? "Yes" : "No",
      entry.attendance ? (entry.attendance.method === "code" ? "Code" : "Marked by staff") : "",
      stamp(entry.attendance?.checkedInAt ?? null),
    ]),
  ];
  await audit(actor.id, "event.signups_exported", { ...target(event), meta: { ...about(event), rows: sheet.length } });
  return { filename: `civic-voices-${event.slug}-${clubDayKey(event.startsAt)}.csv`, csv: toCsv(rows) };
}
