import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db as defaultDb, type Database } from "@/db";
import { user } from "@/db/schema";
import { rolesWith } from "@/lib/auth/permissions";
import { isBannedNow, toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import { clubDayKey } from "@/lib/time";
import { assertMeetingStaff } from "./access";
import type { AttendanceMethod, MeetingKind, MeetingStatus, RsvpResponse } from "./constants";
import { placeForMembers } from "./place";
import { meetingsAttendance, meetingsMeetings, meetingsRsvps } from "./schema";
import {
  canOpenCheckIn,
  canRecordAttendance,
  clubMonthKey,
  hasEnded,
  isCheckInOpen,
  isDateKey,
  meetingPhase,
  monthLabel,
  type MeetingPhase,
} from "./service";

/**
 * Meetings Data Access Layer. RSVPs and attendance are private: member-facing reads only ever return the
 * viewer's own RSVP/attendance plus anonymous counts; rosters are staff-only (`meetings.manage`). The
 * check-in code is never part of a member-facing result. Emails are never selected.
 */

type DbOpts = { db?: Database };

// ---------------------------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------------------------

/** What every signed-in member may see about a meeting (no code, agenda or minutes text). */
export type MeetingSummary = {
  id: string;
  date: string;
  kind: MeetingKind;
  status: MeetingStatus;
  title: string;
  startsAt: Date;
  endsAt: Date;
  location: string;
  cancelReason: string | null;
  hasAgenda: boolean;
  hasMinutes: boolean;
  checkInOpenedAt: Date | null;
  checkInClosesAt: Date | null;
};

export type MemberMeeting = MeetingSummary & {
  /** The viewer's own RSVP. */
  myRsvp: RsvpResponse | null;
  /** The viewer attended (checked in or was marked present). */
  attended: boolean;
  /** Anonymous count of "going" RSVPs. */
  goingCount: number;
};

export type MeetingDetail = MemberMeeting & {
  agenda: string;
  minutes: string;
  myAttendance: { method: AttendanceMethod; checkedInAt: Date } | null;
  /** 1-based position among the weekly meetings that take place; null when it's cancelled or a special one. */
  number: number | null;
  total: number;
};

const summaryColumns = {
  id: meetingsMeetings.id,
  date: meetingsMeetings.date,
  kind: meetingsMeetings.kind,
  status: meetingsMeetings.status,
  title: meetingsMeetings.title,
  startsAt: meetingsMeetings.startsAt,
  endsAt: meetingsMeetings.endsAt,
  location: meetingsMeetings.location,
  cancelReason: meetingsMeetings.cancelReason,
  hasAgenda: sql<boolean>`(length(${meetingsMeetings.agenda}) > 0)`.mapWith(Boolean),
  hasMinutes: sql<boolean>`(length(${meetingsMeetings.minutes}) > 0)`.mapWith(Boolean),
  checkInOpenedAt: meetingsMeetings.checkInOpenedAt,
  checkInClosesAt: meetingsMeetings.checkInClosesAt,
};

const KNOWN_ROLES = new Set<string>(ROLES);

function toRole(value: string | null | undefined): Role {
  return KNOWN_ROLES.has(value ?? "") ? (value as Role) : "guest";
}

/** "going" RSVP counts per meeting (optionally only for `meetingIds`). */
async function goingCounts(database: Database, meetingIds?: readonly string[]): Promise<Map<string, number>> {
  if (meetingIds && meetingIds.length === 0) return new Map();
  const rows = await database
    .select({ meetingId: meetingsRsvps.meetingId, n: count() })
    .from(meetingsRsvps)
    .where(
      and(
        eq(meetingsRsvps.response, "going"),
        meetingIds ? inArray(meetingsRsvps.meetingId, [...meetingIds]) : undefined,
      ),
    )
    .groupBy(meetingsRsvps.meetingId);
  return new Map(rows.map((row) => [row.meetingId, Number(row.n)]));
}

/** The number of each weekly meeting that takes place, in date order, and how many there are. Special ones have none. */
async function heldPositions(database: Database): Promise<{ order: Map<string, number>; total: number }> {
  const rows = await database
    .select({ id: meetingsMeetings.id })
    .from(meetingsMeetings)
    .where(and(eq(meetingsMeetings.status, "scheduled"), eq(meetingsMeetings.kind, "regular")))
    .orderBy(asc(meetingsMeetings.date));
  return { order: new Map(rows.map((row, index) => [row.id, index + 1])), total: rows.length };
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

/** Every meeting (oldest first) with the viewer's own RSVP/attendance and the "going" count. */
export async function listMeetingsForMember(viewer: Pick<SessionUser, "id">, opts: DbOpts = {}): Promise<MemberMeeting[]> {
  const database = opts.db ?? defaultDb;
  const [rows, going] = await Promise.all([
    database
      .select({ ...summaryColumns, myRsvp: meetingsRsvps.response, myAttendanceId: meetingsAttendance.id })
      .from(meetingsMeetings)
      .leftJoin(meetingsRsvps, and(eq(meetingsRsvps.meetingId, meetingsMeetings.id), eq(meetingsRsvps.userId, viewer.id)))
      .leftJoin(
        meetingsAttendance,
        and(eq(meetingsAttendance.meetingId, meetingsMeetings.id), eq(meetingsAttendance.userId, viewer.id)),
      )
      .orderBy(asc(meetingsMeetings.date)),
    goingCounts(database),
  ]);
  return rows.map(({ myAttendanceId, ...row }) => ({
    ...row,
    location: placeForMembers(row.location),
    attended: myAttendanceId !== null,
    goingCount: row.status === "scheduled" ? (going.get(row.id) ?? 0) : 0,
  }));
}

/** One meeting by its date key for the member page, or null (bad key / no meeting that day). */
export async function getMeetingForMember(
  viewer: Pick<SessionUser, "id">,
  date: string,
  opts: DbOpts = {},
): Promise<MeetingDetail | null> {
  if (!isDateKey(date)) return null;
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({
      ...summaryColumns,
      agenda: meetingsMeetings.agenda,
      minutes: meetingsMeetings.minutes,
      myRsvp: meetingsRsvps.response,
      attendanceMethod: meetingsAttendance.method,
      checkedInAt: meetingsAttendance.checkedInAt,
    })
    .from(meetingsMeetings)
    .leftJoin(meetingsRsvps, and(eq(meetingsRsvps.meetingId, meetingsMeetings.id), eq(meetingsRsvps.userId, viewer.id)))
    .leftJoin(meetingsAttendance, and(eq(meetingsAttendance.meetingId, meetingsMeetings.id), eq(meetingsAttendance.userId, viewer.id)))
    .where(eq(meetingsMeetings.date, date))
    .limit(1);
  if (!row) return null;
  const [going, positions] = await Promise.all([goingCounts(database, [row.id]), heldPositions(database)]);
  const { attendanceMethod, checkedInAt, ...meeting } = row;
  return {
    ...meeting,
    location: placeForMembers(meeting.location),
    attended: attendanceMethod !== null,
    myAttendance: attendanceMethod && checkedInAt ? { method: attendanceMethod, checkedInAt } : null,
    goingCount: meeting.status === "scheduled" ? (going.get(meeting.id) ?? 0) : 0,
    number: positions.order.get(meeting.id) ?? null,
    total: positions.total,
  };
}

export type NextMeetingForUser = {
  meeting: MeetingSummary;
  /** "upcoming", "today" or "live" (never cancelled or ended). */
  phase: MeetingPhase;
  /** The user's own RSVP. */
  rsvp: RsvpResponse | null;
  goingCount: number;
  checkInOpen: boolean;
  attended: boolean;
  /** 1-based position among the weekly meetings that take place (null for a special one), and how many there are. */
  number: number | null;
  total: number;
  /** Cancelled meetings that fall before this one (so the UI can say "no meeting on …"). */
  cancelledBefore: Pick<MeetingSummary, "id" | "date" | "title" | "startsAt" | "cancelReason">[];
};

/**
 * The meeting in progress or the next scheduled one for the hub and the meetings page, with the user's
 * own RSVP and attendance. Pass the signed-in user (never an id from the URL). Null when nothing is left.
 */
export async function getNextMeetingForUser(
  viewer: Pick<SessionUser, "id">,
  now: Date = new Date(),
  opts: DbOpts = {},
): Promise<NextMeetingForUser | null> {
  const database = opts.db ?? defaultDb;
  const upcoming = await database
    .select(summaryColumns)
    .from(meetingsMeetings)
    .where(gt(meetingsMeetings.endsAt, now))
    .orderBy(asc(meetingsMeetings.startsAt))
    .limit(40);
  const next = upcoming.find((meeting) => meeting.status === "scheduled");
  if (!next) return null;

  const [[rsvp], [attendance], going, positions] = await Promise.all([
    database
      .select({ response: meetingsRsvps.response })
      .from(meetingsRsvps)
      .where(and(eq(meetingsRsvps.meetingId, next.id), eq(meetingsRsvps.userId, viewer.id)))
      .limit(1),
    database
      .select({ id: meetingsAttendance.id })
      .from(meetingsAttendance)
      .where(and(eq(meetingsAttendance.meetingId, next.id), eq(meetingsAttendance.userId, viewer.id)))
      .limit(1),
    goingCounts(database, [next.id]),
    heldPositions(database),
  ]);

  return {
    meeting: { ...next, location: placeForMembers(next.location) },
    phase: meetingPhase(next, now),
    rsvp: rsvp?.response ?? null,
    goingCount: going.get(next.id) ?? 0,
    checkInOpen: isCheckInOpen(next, now),
    attended: !!attendance,
    number: positions.order.get(next.id) ?? null,
    total: positions.total,
    cancelledBefore: upcoming
      .filter((meeting) => meeting.status === "cancelled" && meeting.startsAt.getTime() < next.startsAt.getTime())
      .map(({ id, date, title, startsAt, cancelReason }) => ({ id, date, title, startsAt, cancelReason })),
  };
}

export type AttendanceSummary = {
  /** Meetings attended (any month). */
  attended: number;
  /** Held meetings so far: non-cancelled meetings that have started (plus any the member already attended). */
  held: number;
  thisMonth: { key: string; label: string; attended: number; held: number };
  lastAttended: { date: string; title: string } | null;
};

/**
 * Private attendance totals for the hub and the member's own profile. Pass the signed-in member's id
 * (or a profile id only when the viewer may see private data).
 */
export async function getAttendanceSummary(userId: string, opts: DbOpts & { now?: Date } = {}): Promise<AttendanceSummary> {
  const database = opts.db ?? defaultDb;
  const now = opts.now ?? new Date();
  const [heldRows, attendedRows] = await Promise.all([
    database
      .select({ id: meetingsMeetings.id, date: meetingsMeetings.date })
      .from(meetingsMeetings)
      .where(and(eq(meetingsMeetings.status, "scheduled"), lte(meetingsMeetings.startsAt, now))),
    database
      .select({ id: meetingsMeetings.id, date: meetingsMeetings.date, title: meetingsMeetings.title })
      .from(meetingsAttendance)
      .innerJoin(meetingsMeetings, eq(meetingsMeetings.id, meetingsAttendance.meetingId))
      .where(and(eq(meetingsAttendance.userId, userId), eq(meetingsMeetings.status, "scheduled")))
      .orderBy(desc(meetingsMeetings.date)),
  ]);
  const held = new Map(heldRows.map((row) => [row.id, row.date]));
  for (const row of attendedRows) held.set(row.id, row.date);
  const key = clubMonthKey(now);
  const inMonth = (date: string) => date.startsWith(`${key}-`);
  return {
    attended: attendedRows.length,
    held: held.size,
    thisMonth: {
      key,
      label: monthLabel(`${key}-01`),
      attended: attendedRows.filter((row) => inMonth(row.date)).length,
      held: [...held.values()].filter(inMonth).length,
    },
    lastAttended: attendedRows[0] ? { date: attendedRows[0].date, title: attendedRows[0].title } : null,
  };
}

export type OpenCheckIn = Pick<MeetingSummary, "id" | "date" | "title" | "startsAt" | "endsAt"> & {
  closesAt: Date;
  /** The viewer already checked in to this meeting. */
  attended: boolean;
};

/** Meetings with check-in open right now (never the code), for the member check-in page. */
export async function getOpenCheckIns(viewer: Pick<SessionUser, "id">, now: Date = new Date(), opts: DbOpts = {}): Promise<OpenCheckIn[]> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({
      id: meetingsMeetings.id,
      date: meetingsMeetings.date,
      title: meetingsMeetings.title,
      startsAt: meetingsMeetings.startsAt,
      endsAt: meetingsMeetings.endsAt,
      closesAt: meetingsMeetings.checkInClosesAt,
      attendanceId: meetingsAttendance.id,
    })
    .from(meetingsMeetings)
    .leftJoin(meetingsAttendance, and(eq(meetingsAttendance.meetingId, meetingsMeetings.id), eq(meetingsAttendance.userId, viewer.id)))
    .where(
      and(
        eq(meetingsMeetings.status, "scheduled"),
        lte(meetingsMeetings.checkInOpenedAt, now),
        gt(meetingsMeetings.checkInClosesAt, now),
      ),
    )
    .orderBy(asc(meetingsMeetings.startsAt));
  return rows.flatMap(({ attendanceId, closesAt, ...row }) => (closesAt ? [{ ...row, closesAt, attended: attendanceId !== null }] : []));
}

// ---------------------------------------------------------------------------------------------
// Staff (meetings.manage)
// ---------------------------------------------------------------------------------------------

export type MeetingCounts = { going: number; maybe: number; notGoing: number; attended: number };

export type StaffMeetingRow = MeetingSummary & {
  counts: MeetingCounts;
  reminderSentAt: Date | null;
};

export type TermOverview = {
  meetings: StaffMeetingRow[];
  stats: {
    /** Non-cancelled meetings in the database. */
    total: number;
    /** Non-cancelled meetings that have ended. */
    held: number;
    cancelled: number;
    /** Mean attendance over held meetings (null before the first one). */
    averageAttendance: number | null;
    /** Accounts that can check in (members, leaders, alumni, advisor). */
    activeMembers: number;
  };
};

async function countsByMeeting(database: Database, meetingIds?: readonly string[]): Promise<Map<string, MeetingCounts>> {
  const result = new Map<string, MeetingCounts>();
  if (meetingIds && meetingIds.length === 0) return result;
  const [rsvps, attendance] = await Promise.all([
    database
      .select({
        meetingId: meetingsRsvps.meetingId,
        going: sql<number>`count(*) filter (where ${meetingsRsvps.response} = 'going')`.mapWith(Number),
        maybe: sql<number>`count(*) filter (where ${meetingsRsvps.response} = 'maybe')`.mapWith(Number),
        notGoing: sql<number>`count(*) filter (where ${meetingsRsvps.response} = 'not_going')`.mapWith(Number),
      })
      .from(meetingsRsvps)
      .where(meetingIds ? inArray(meetingsRsvps.meetingId, [...meetingIds]) : undefined)
      .groupBy(meetingsRsvps.meetingId),
    database
      .select({ meetingId: meetingsAttendance.meetingId, n: count() })
      .from(meetingsAttendance)
      .where(meetingIds ? inArray(meetingsAttendance.meetingId, [...meetingIds]) : undefined)
      .groupBy(meetingsAttendance.meetingId),
  ]);
  const entry = (id: string) => {
    let counts = result.get(id);
    if (!counts) {
      counts = { going: 0, maybe: 0, notGoing: 0, attended: 0 };
      result.set(id, counts);
    }
    return counts;
  };
  for (const row of rsvps) Object.assign(entry(row.meetingId), { going: row.going, maybe: row.maybe, notGoing: row.notGoing });
  for (const row of attendance) entry(row.meetingId).attended = Number(row.n);
  return result;
}

const EMPTY_COUNTS: MeetingCounts = { going: 0, maybe: 0, notGoing: 0, attended: 0 };

async function countActiveMembers(database: Database): Promise<number> {
  const [row] = await database
    .select({ n: count() })
    .from(user)
    .where(and(inArray(user.role, [...rolesWith("rewards.earn")]), eq(user.banned, false)));
  return Number(row?.n ?? 0);
}

/** Every meeting with RSVP/attendance counts and term stats (staff only). */
export async function getTermOverview(viewer: SessionUser, opts: DbOpts & { now?: Date } = {}): Promise<TermOverview> {
  assertMeetingStaff(viewer);
  const database = opts.db ?? defaultDb;
  const now = opts.now ?? new Date();
  const [rows, counts, activeMembers] = await Promise.all([
    database
      .select({ ...summaryColumns, reminderSentAt: meetingsMeetings.reminderSentAt })
      .from(meetingsMeetings)
      .orderBy(asc(meetingsMeetings.date)),
    countsByMeeting(database),
    countActiveMembers(database),
  ]);
  const meetings = rows.map((row) => ({ ...row, counts: counts.get(row.id) ?? EMPTY_COUNTS }));
  const scheduled = meetings.filter((meeting) => meeting.status === "scheduled");
  const held = scheduled.filter((meeting) => hasEnded(meeting, now));
  const totalAttended = held.reduce((sum, meeting) => sum + meeting.counts.attended, 0);
  return {
    meetings,
    stats: {
      total: scheduled.length,
      held: held.length,
      cancelled: meetings.length - scheduled.length,
      averageAttendance: held.length ? Math.round((totalAttended / held.length) * 10) / 10 : null,
      activeMembers,
    },
  };
}

export type RosterEntry = {
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  role: Role;
  /** Can still check in (an active member, leader, alumni or advisor account). */
  active: boolean;
  rsvp: RsvpResponse | null;
  attendance: {
    method: AttendanceMethod;
    checkedInAt: Date;
    markedBy: { username: string; displayName: string } | null;
  } | null;
};

export type StaffMeetingDetail = {
  meeting: typeof meetingsMeetings.$inferSelect;
  phase: MeetingPhase;
  checkIn: { open: boolean; canOpen: boolean; code: string | null; openedAt: Date | null; closesAt: Date | null };
  /** Staff may mark present/absent (the meeting's club day or later, not cancelled). */
  canRecordAttendance: boolean;
  counts: MeetingCounts;
  /** Members who would get the reminder (RSVP going/maybe, active accounts). */
  reminderRecipients: number;
  number: number | null;
  total: number;
  editedBy: { username: string; displayName: string } | null;
  roster: RosterEntry[];
};

/** Everything the staff meeting page needs, including the code and the private roster. */
export async function getMeetingForStaff(
  viewer: SessionUser,
  date: string,
  opts: DbOpts & { now?: Date } = {},
): Promise<StaffMeetingDetail | null> {
  assertMeetingStaff(viewer);
  if (!isDateKey(date)) return null;
  const database = opts.db ?? defaultDb;
  const now = opts.now ?? new Date();
  const editor = alias(user, "editor");
  const [row] = await database
    .select({ meeting: meetingsMeetings, editorName: editor.name, editorUsername: editor.username })
    .from(meetingsMeetings)
    .leftJoin(editor, eq(editor.id, meetingsMeetings.editedBy))
    .where(eq(meetingsMeetings.date, date))
    .limit(1);
  if (!row) return null;
  const { meeting } = row;
  const [roster, counts, positions] = await Promise.all([
    loadRoster(database, meeting.id),
    countsByMeeting(database, [meeting.id]),
    heldPositions(database),
  ]);
  const open = isCheckInOpen(meeting, now);
  return {
    meeting,
    phase: meetingPhase(meeting, now),
    checkIn: {
      open,
      canOpen: canOpenCheckIn(meeting, now),
      code: meeting.code,
      openedAt: meeting.checkInOpenedAt,
      closesAt: meeting.checkInClosesAt,
    },
    canRecordAttendance: canRecordAttendance(meeting, now),
    counts: counts.get(meeting.id) ?? EMPTY_COUNTS,
    reminderRecipients: roster.filter((entry) => entry.active && (entry.rsvp === "going" || entry.rsvp === "maybe")).length,
    number: positions.order.get(meeting.id) ?? null,
    total: positions.total,
    editedBy: row.editorUsername ? { username: row.editorUsername, displayName: row.editorName ?? row.editorUsername } : null,
    roster,
  };
}

/**
 * Roster for one meeting: every active account that can check in, plus anyone with an RSVP or attendance
 * row for it (even if their account changed since). Sorted by display name. Never selects emails.
 */
export async function loadRoster(database: Database, meetingId: string): Promise<RosterEntry[]> {
  const marker = alias(user, "marker");
  const eligibleRoles = rolesWith("rewards.earn");
  const rows = await database
    .select({
      userId: user.id,
      username: user.username,
      displayName: user.name,
      avatar: user.avatar,
      role: user.role,
      banned: user.banned,
      banExpires: user.banExpires,
      rsvp: meetingsRsvps.response,
      method: meetingsAttendance.method,
      checkedInAt: meetingsAttendance.checkedInAt,
      markerUsername: marker.username,
      markerName: marker.name,
    })
    .from(user)
    .leftJoin(meetingsRsvps, and(eq(meetingsRsvps.userId, user.id), eq(meetingsRsvps.meetingId, meetingId)))
    .leftJoin(meetingsAttendance, and(eq(meetingsAttendance.userId, user.id), eq(meetingsAttendance.meetingId, meetingId)))
    .leftJoin(marker, eq(marker.id, meetingsAttendance.markedBy))
    .where(
      or(
        and(inArray(user.role, [...eligibleRoles]), eq(user.banned, false)),
        isNotNull(meetingsRsvps.id),
        isNotNull(meetingsAttendance.id),
      ),
    )
    .orderBy(asc(sql`lower(${user.name})`), asc(user.username));
  return rows.map((row) => {
    const role = toRole(row.role);
    return {
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      avatar: toAvatar(row.avatar),
      role,
      active: eligibleRoles.includes(role) && !isBannedNow(row),
      rsvp: row.rsvp,
      attendance:
        row.method && row.checkedInAt
          ? {
              method: row.method,
              checkedInAt: row.checkedInAt,
              markedBy: row.markerUsername ? { username: row.markerUsername, displayName: row.markerName ?? row.markerUsername } : null,
            }
          : null,
    };
  });
}

export type NextMeetingOverview = {
  meeting: MeetingSummary;
  phase: MeetingPhase;
  goingCount: number;
  attendedCount: number;
  checkInOpen: boolean;
  /** The meeting is on today's club day. */
  isToday: boolean;
};

/** The meeting in progress or the next scheduled one with anonymous counts (admin overview card). */
export async function getNextMeetingOverview(now: Date = new Date(), opts: DbOpts = {}): Promise<NextMeetingOverview | null> {
  const database = opts.db ?? defaultDb;
  const [next] = await database
    .select(summaryColumns)
    .from(meetingsMeetings)
    .where(and(eq(meetingsMeetings.status, "scheduled"), gt(meetingsMeetings.endsAt, now)))
    .orderBy(asc(meetingsMeetings.startsAt))
    .limit(1);
  if (!next) return null;
  const counts = await countsByMeeting(database, [next.id]);
  const meetingCounts = counts.get(next.id) ?? EMPTY_COUNTS;
  return {
    meeting: { ...next, location: placeForMembers(next.location) },
    phase: meetingPhase(next, now),
    goingCount: meetingCounts.going,
    attendedCount: meetingCounts.attended,
    checkInOpen: isCheckInOpen(next, now),
    isToday: clubDayKey(now) === next.date,
  };
}

/** True once the meetings table has any rows (false before the first seed — callers fall back to `CLUB`). */
export async function hasMeetings(opts: DbOpts = {}): Promise<boolean> {
  const database = opts.db ?? defaultDb;
  const rows = await database.select({ id: meetingsMeetings.id }).from(meetingsMeetings).limit(1);
  return rows.length > 0;
}

// ---------------------------------------------------------------------------------------------
// Public calendar feed
// ---------------------------------------------------------------------------------------------

/** Public-safe fields only (no agenda, minutes, reasons, codes or people). */
export type CalendarMeeting = Pick<MeetingSummary, "date" | "kind" | "status" | "title" | "startsAt" | "endsAt" | "location"> & {
  updatedAt: Date;
};

export async function listCalendarMeetings(opts: DbOpts = {}): Promise<CalendarMeeting[]> {
  const database = opts.db ?? defaultDb;
  return database
    .select({
      date: meetingsMeetings.date,
      kind: meetingsMeetings.kind,
      status: meetingsMeetings.status,
      title: meetingsMeetings.title,
      startsAt: meetingsMeetings.startsAt,
      endsAt: meetingsMeetings.endsAt,
      location: meetingsMeetings.location,
      updatedAt: meetingsMeetings.updatedAt,
    })
    .from(meetingsMeetings)
    .orderBy(asc(meetingsMeetings.date));
}
