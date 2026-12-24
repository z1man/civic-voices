import "server-only";
import { and, asc, count, eq, isNotNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { rolesWith } from "@/lib/auth/permissions";
import { isBannedNow } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import type { Tone } from "@/lib/tones";
import { activeParticipant, assertEventStaff, canPublishPublicly } from "./access";
import type { AttendanceMethod, EventAudience, EventKind, EventStatus, RegistrationStatus } from "./constants";
import { signUpCounts, toneOf, toPerson, type PersonView } from "./queries";
import { eventsAttendance, eventsEvents, eventsIdeas, eventsRegistrations, eventsRoles, eventsRoleSignups } from "./schema";
import { canOpenCheckIn, canRecordAttendance, eventPhase, hasEnded, isCheckInOpen, isUuid, publishProblems, type EventPhase } from "./service";

/**
 * Organizer reads (`events.manage`): drafts, rosters, helper lists, check-in codes. Every function checks the
 * permission first. Emails are never selected.
 */

// ---------------------------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------------------------

export type StaffEventRow = {
  id: string;
  slug: string;
  title: string;
  kind: EventKind;
  emoji: string;
  tone: Tone;
  audience: EventAudience;
  status: EventStatus;
  startsAt: Date;
  endsAt: Date;
  location: string;
  hasRoom: boolean;
  capacity: number | null;
  hasRecap: boolean;
  checkInOpen: boolean;
  /** What a draft still needs before it can go live. */
  problems: string[];
  registered: number;
  waiting: number;
  attended: number;
  helperSlots: number;
  helpers: number;
};

export type StaffEvents = { upcoming: StaffEventRow[]; drafts: StaffEventRow[]; past: StaffEventRow[] };

/** Every event with its counts, split the way the staff list shows them. */
export async function listStaffEvents(viewer: SessionUser, now: Date = new Date()): Promise<StaffEvents> {
  assertEventStaff(viewer);
  const [rows, attendance, helpers] = await Promise.all([
    db
      .select({
        id: eventsEvents.id,
        slug: eventsEvents.slug,
        title: eventsEvents.title,
        summary: eventsEvents.summary,
        kind: eventsEvents.kind,
        emoji: eventsEvents.emoji,
        tone: eventsEvents.tone,
        audience: eventsEvents.audience,
        status: eventsEvents.status,
        startsAt: eventsEvents.startsAt,
        endsAt: eventsEvents.endsAt,
        location: eventsEvents.location,
        hasRoom: sql<boolean>`(${eventsEvents.onlineUrl} is not null)`.mapWith(Boolean),
        capacity: eventsEvents.capacity,
        hasRecap: sql<boolean>`(length(${eventsEvents.recap}) > 0)`.mapWith(Boolean),
        checkInOpenedAt: eventsEvents.checkInOpenedAt,
        checkInClosesAt: eventsEvents.checkInClosesAt,
      })
      .from(eventsEvents)
      .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id)),
    db.select({ eventId: eventsAttendance.eventId, n: count() }).from(eventsAttendance).groupBy(eventsAttendance.eventId),
    helperCounts(),
  ]);
  const counts = await signUpCounts(rows.map((row) => row.id));
  const present = new Map(attendance.map((row) => [row.eventId, Number(row.n)]));
  const events = rows.map(({ checkInOpenedAt, checkInClosesAt, summary, ...row }): StaffEventRow => ({
    ...row,
    problems: row.status === "draft" ? publishProblems({ ...row, summary }) : [],
    tone: toneOf(row.tone),
    checkInOpen: isCheckInOpen({ status: row.status, checkInOpenedAt, checkInClosesAt }, now),
    ...(counts.get(row.id) ?? { registered: 0, waiting: 0 }),
    attended: present.get(row.id) ?? 0,
    helperSlots: helpers.get(row.id)?.slots ?? 0,
    helpers: helpers.get(row.id)?.taken ?? 0,
  }));
  const live = events.filter((event) => event.status !== "draft");
  return {
    upcoming: live.filter((event) => !hasEnded(event, now)),
    drafts: events.filter((event) => event.status === "draft"),
    past: live.filter((event) => hasEnded(event, now)).reverse(),
  };
}

async function helperCounts(eventId?: string): Promise<Map<string, { roles: number; slots: number; taken: number }>> {
  const roles = await db
    .select({ eventId: eventsRoles.eventId, slots: eventsRoles.slots, taken: count(eventsRoleSignups.id) })
    .from(eventsRoles)
    .leftJoin(eventsRoleSignups, eq(eventsRoleSignups.roleId, eventsRoles.id))
    .where(eventId ? eq(eventsRoles.eventId, eventId) : undefined)
    .groupBy(eventsRoles.id);
  const totals = new Map<string, { roles: number; slots: number; taken: number }>();
  for (const role of roles) {
    const total = totals.get(role.eventId) ?? { roles: 0, slots: 0, taken: 0 };
    totals.set(role.eventId, { roles: total.roles + 1, slots: total.slots + role.slots, taken: total.taken + Number(role.taken) });
  }
  return totals;
}

// ---------------------------------------------------------------------------------------------
// One event
// ---------------------------------------------------------------------------------------------

export type EventConsole = {
  event: Omit<typeof eventsEvents.$inferSelect, "tone"> & { tone: Tone };
  phase: EventPhase;
  registered: number;
  waiting: number;
  attended: number;
  helpers: { roles: number; slots: number; taken: number };
  checkIn: { open: boolean; canOpen: boolean; canRecord: boolean };
  /** What a draft still needs before it can go live. */
  problems: string[];
  /** False for leaders once a public event is live: only the advisor changes what the public reads. */
  canEditDetails: boolean;
  /** May publish or restore this event (public ones need the advisor). */
  canPublish: boolean;
  canPublishPublicly: boolean;
  createdBy: string | null;
  editedBy: string | null;
  idea: { id: string; title: string; status: ContentStatus } | null;
};

/** Everything the organizer pages of one event share. Pages use `organizerPage`, which loads it once per request. */
export async function getEventConsole(viewer: SessionUser, eventId: string): Promise<EventConsole | null> {
  assertEventStaff(viewer);
  if (!isUuid(eventId)) return null;
  const now = new Date();
  const creator = alias(user, "creator");
  const editor = alias(user, "editor");
  const [row] = await db
    .select({ event: eventsEvents, createdBy: creator.name, editedBy: editor.name })
    .from(eventsEvents)
    .leftJoin(creator, eq(creator.id, eventsEvents.createdBy))
    .leftJoin(editor, eq(editor.id, eventsEvents.editedBy))
    .where(eq(eventsEvents.id, eventId))
    .limit(1);
  if (!row) return null;
  const { event } = row;
  const [counts, [present], helpers, [idea]] = await Promise.all([
    signUpCounts([event.id]),
    db.select({ n: count() }).from(eventsAttendance).where(eq(eventsAttendance.eventId, event.id)),
    helperCounts(event.id),
    db.select({ id: eventsIdeas.id, title: eventsIdeas.title, status: eventsIdeas.status }).from(eventsIdeas).where(eq(eventsIdeas.eventId, event.id)).limit(1),
  ]);
  const publicly = canPublishPublicly(viewer);
  return {
    event: { ...event, tone: toneOf(event.tone) },
    phase: eventPhase(event, now),
    ...(counts.get(event.id) ?? { registered: 0, waiting: 0 }),
    attended: Number(present?.n ?? 0),
    helpers: helpers.get(event.id) ?? { roles: 0, slots: 0, taken: 0 },
    checkIn: { open: isCheckInOpen(event, now), canOpen: canOpenCheckIn(event, now), canRecord: canRecordAttendance(event, now) },
    problems: event.status === "draft" ? publishProblems({ ...event, hasRoom: !!event.onlineUrl }) : [],
    canEditDetails: event.status === "draft" || event.audience === "members" || publicly,
    canPublish: event.audience === "members" || publicly,
    canPublishPublicly: publicly,
    createdBy: row.createdBy,
    editedBy: row.editedBy,
    idea: idea ?? null,
  };
}

// ---------------------------------------------------------------------------------------------
// Sign-up sheet
// ---------------------------------------------------------------------------------------------

export type SheetEntry = PersonView & {
  userId: string;
  /** The account can still take part (not paused, not a guest). */
  active: boolean;
  registrationId: string | null;
  status: RegistrationStatus | null;
  /** Place on the waitlist. */
  position: number | null;
  joinedAt: Date | null;
  helperRoles: string[];
  attendance: { method: AttendanceMethod; checkedInAt: Date; markedBy: string | null } | null;
};

const STATUS_ORDER = { registered: 0, waitlisted: 1, cancelled: 2 } as const;

/**
 * Everyone with a sign-up or an attendance record: people with a spot first, then the waitlist in order, then
 * cancellations and people who just turned up. `everyone` adds all other active members (for taking attendance).
 */
export async function loadSignUpSheet(database: Database, eventId: string, opts: { everyone?: boolean } = {}): Promise<SheetEntry[]> {
  const marker = alias(user, "marker");
  const [rows, helping] = await Promise.all([
    database
      .select({
        userId: user.id,
        username: user.username,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
        banned: user.banned,
        banExpires: user.banExpires,
        registrationId: eventsRegistrations.id,
        status: eventsRegistrations.status,
        joinedAt: eventsRegistrations.createdAt,
        method: eventsAttendance.method,
        checkedInAt: eventsAttendance.checkedInAt,
        markedBy: marker.name,
      })
      .from(user)
      .leftJoin(eventsRegistrations, and(eq(eventsRegistrations.userId, user.id), eq(eventsRegistrations.eventId, eventId)))
      .leftJoin(eventsAttendance, and(eq(eventsAttendance.userId, user.id), eq(eventsAttendance.eventId, eventId)))
      .leftJoin(marker, eq(marker.id, eventsAttendance.markedBy))
      .where(or(isNotNull(eventsRegistrations.id), isNotNull(eventsAttendance.id), opts.everyone ? activeParticipant(new Date()) : undefined))
      .orderBy(asc(eventsRegistrations.createdAt), asc(eventsRegistrations.id), asc(sql`lower(${user.name})`), asc(user.username)),
    database
      .select({ userId: eventsRoleSignups.userId, title: eventsRoles.title })
      .from(eventsRoleSignups)
      .innerJoin(eventsRoles, eq(eventsRoles.id, eventsRoleSignups.roleId))
      .where(eq(eventsRoles.eventId, eventId))
      .orderBy(asc(eventsRoles.createdAt), asc(eventsRoles.id)),
  ]);
  const participants = rolesWith("rewards.earn");
  let line = 0;
  return rows
    .map((row): SheetEntry => {
      const person = toPerson(row);
      return {
        ...person,
        userId: row.userId,
        active: participants.includes(person.role) && !isBannedNow(row),
        registrationId: row.registrationId,
        status: row.status,
        position: row.status === "waitlisted" ? ++line : null,
        joinedAt: row.joinedAt,
        helperRoles: helping.filter((helper) => helper.userId === row.userId).map((helper) => helper.title),
        attendance: row.method && row.checkedInAt ? { method: row.method, checkedInAt: row.checkedInAt, markedBy: row.markedBy } : null,
      };
    })
    .sort((a, b) => (a.status ? STATUS_ORDER[a.status] : 3) - (b.status ? STATUS_ORDER[b.status] : 3));
}

export async function getSignUpSheet(viewer: SessionUser, eventId: string): Promise<SheetEntry[]> {
  assertEventStaff(viewer);
  return loadSignUpSheet(db, eventId);
}

/** Everyone who could be marked present, by name. */
export async function getAttendanceRoster(viewer: SessionUser, eventId: string): Promise<SheetEntry[]> {
  assertEventStaff(viewer);
  const sheet = await loadSignUpSheet(db, eventId, { everyone: true });
  return sheet.sort((a, b) => a.displayName.localeCompare(b.displayName, "en") || a.username.localeCompare(b.username, "en"));
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

export type StaffRole = { id: string; title: string; description: string; slots: number; helpers: (PersonView & { userId: string })[] };

/** Helper roles with the people who took them, and the people with a spot who could still be asked. */
export async function getHelperBoard(
  viewer: SessionUser,
  eventId: string,
): Promise<{ roles: StaffRole[]; people: { userId: string; displayName: string; username: string }[] }> {
  assertEventStaff(viewer);
  const [roles, helpers, people] = await Promise.all([
    db
      .select({ id: eventsRoles.id, title: eventsRoles.title, description: eventsRoles.description, slots: eventsRoles.slots })
      .from(eventsRoles)
      .where(eq(eventsRoles.eventId, eventId))
      .orderBy(asc(eventsRoles.createdAt), asc(eventsRoles.id)),
    db
      .select({
        roleId: eventsRoleSignups.roleId,
        userId: user.id,
        username: user.username,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      })
      .from(eventsRoleSignups)
      .innerJoin(eventsRoles, eq(eventsRoles.id, eventsRoleSignups.roleId))
      .innerJoin(user, eq(user.id, eventsRoleSignups.userId))
      .where(eq(eventsRoles.eventId, eventId))
      .orderBy(asc(eventsRoleSignups.createdAt), asc(eventsRoleSignups.id)),
    db
      .select({ userId: user.id, displayName: user.name, username: user.username })
      .from(eventsRegistrations)
      .innerJoin(user, eq(user.id, eventsRegistrations.userId))
      .where(and(eq(eventsRegistrations.eventId, eventId), eq(eventsRegistrations.status, "registered")))
      .orderBy(asc(sql`lower(${user.name})`), asc(user.username)),
  ]);
  return {
    roles: roles.map((role) => ({
      ...role,
      helpers: helpers.filter((helper) => helper.roleId === role.id).map((helper) => ({ ...toPerson(helper), userId: helper.userId })),
    })),
    people,
  };
}
