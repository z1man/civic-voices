import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, lte, ne, not, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import { contentVersion } from "@/lib/moderation/version";
import { clampPage, pageCount } from "@/lib/text";
import { isTone, type Tone } from "@/lib/tones";
import {
  IDEAS_PER_PAGE,
  OFF_BOARD_STATUSES,
  type AttendanceMethod,
  type EventAudience,
  type EventKind,
  type EventStatus,
  type IdeaFilter,
  type IdeaOutcome,
  type StaffIdeaFilter,
} from "./constants";
import { fillEvent } from "./internal";
import {
  eventsAttendance,
  eventsEvents,
  eventsIdeas,
  eventsIdeaVotes,
  eventsRegistrations,
  eventsRoles,
  eventsRoleSignups,
} from "./schema";
import { hasEnded, isCheckInOpen, isEventSlug, isRoomOpen, isUuid, roomOpensAt, spotsLeft } from "./service";

/**
 * What members see. Sign-ups, helper lists and attendance are private: these reads return the viewer's own
 * records plus anonymous counts, never who else is coming. The check-in code is never selected here, and the
 * online room only leaves the server for people with a spot while it is open. Public pages use `public.ts`,
 * organizers `staff-queries.ts`.
 */

export type Viewer = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;

/** Everything about an event that is safe to show to anyone signed in, except the texts. */
export type EventCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: EventKind;
  emoji: string;
  tone: Tone;
  audience: EventAudience;
  status: EventStatus;
  startsAt: Date;
  endsAt: Date;
  location: string;
  /** There is an online room (its address is only sent while it's open, to people with a spot). */
  hasRoom: boolean;
  capacity: number | null;
  waitlist: boolean;
  registrationClosesAt: Date | null;
  cancelReason: string | null;
  hasRecap: boolean;
  checkInOpen: boolean;
  /** Anonymous counts. */
  registered: number;
  waiting: number;
  spotsLeft: number | null;
  /** The viewer's own sign-up. */
  mine: { status: "registered" | "waitlisted"; position: number | null } | null;
  /** Titles of the viewer's own helper roles. */
  helping: string[];
  attended: boolean;
};

export type MemberRole = {
  id: string;
  title: string;
  description: string;
  slots: number;
  /** How many people already help (never who). */
  taken: number;
  mine: boolean;
};

/**
 * `none`: no online room · `spot_needed`: sign up to get it · `soon`: opens at `opensAt` · `open`: `url` is set ·
 * `over`: the event ended or was cancelled.
 */
export type RoomAccess = { state: "none" | "spot_needed" | "soon" | "over"; opensAt: Date } | { state: "open"; opensAt: Date; url: string };

export type EventDetail = EventCard & {
  description: string;
  familyNote: string;
  recap: string;
  room: RoomAccess;
  roles: MemberRole[];
  attendance: { method: AttendanceMethod; checkedInAt: Date } | null;
  checkInClosesAt: Date | null;
};

const cardColumns = {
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
  waitlist: eventsEvents.waitlist,
  registrationClosesAt: eventsEvents.registrationClosesAt,
  cancelReason: eventsEvents.cancelReason,
  hasRecap: sql<boolean>`(length(${eventsEvents.recap}) > 0)`.mapWith(Boolean),
  checkInOpenedAt: eventsEvents.checkInOpenedAt,
  checkInClosesAt: eventsEvents.checkInClosesAt,
};

/** Published events, and cancelled ones so nobody turns up for them. Drafts never appear in lists. */
const visible = ne(eventsEvents.status, "draft");

export const toneOf = (value: string): Tone => (isTone(value) ? value : "sun");

// ---------------------------------------------------------------------------------------------
// Counts and the viewer's own records
// ---------------------------------------------------------------------------------------------

export type SignUpCounts = { registered: number; waiting: number };

/** Anonymous sign-up counts per event. */
export async function signUpCounts(eventIds: readonly string[]): Promise<Map<string, SignUpCounts>> {
  if (eventIds.length === 0) return new Map();
  const rows = await db
    .select({
      eventId: eventsRegistrations.eventId,
      registered: sql<number>`count(*) filter (where ${eventsRegistrations.status} = 'registered')`.mapWith(Number),
      waiting: sql<number>`count(*) filter (where ${eventsRegistrations.status} = 'waitlisted')`.mapWith(Number),
    })
    .from(eventsRegistrations)
    .where(inArray(eventsRegistrations.eventId, [...eventIds]))
    .groupBy(eventsRegistrations.eventId);
  return new Map(rows.map(({ eventId, ...counts }) => [eventId, counts]));
}

type OwnRecords = {
  signUps: Map<string, NonNullable<EventCard["mine"]>>;
  helping: Map<string, string[]>;
  attended: Set<string>;
};

/** An account that was changed to guest keeps its history, but no longer has a spot, a place in line or a helper role. */
async function ownRecords(viewer: Viewer, eventIds: readonly string[]): Promise<OwnRecords> {
  const own: OwnRecords = { signUps: new Map(), helping: new Map(), attended: new Set() };
  if (eventIds.length === 0) return own;
  const ids = [...eventIds];
  const [signUps, helping, attendance] = await Promise.all([
    db
      .select({ eventId: eventsRegistrations.eventId, status: eventsRegistrations.status })
      .from(eventsRegistrations)
      .where(and(eq(eventsRegistrations.userId, viewer.id), ne(eventsRegistrations.status, "cancelled"), inArray(eventsRegistrations.eventId, ids))),
    db
      .select({ eventId: eventsRoles.eventId, title: eventsRoles.title })
      .from(eventsRoleSignups)
      .innerJoin(eventsRoles, eq(eventsRoles.id, eventsRoleSignups.roleId))
      .where(and(eq(eventsRoleSignups.userId, viewer.id), inArray(eventsRoles.eventId, ids)))
      .orderBy(asc(eventsRoles.createdAt), asc(eventsRoles.id)),
    db
      .select({ eventId: eventsAttendance.eventId })
      .from(eventsAttendance)
      .where(and(eq(eventsAttendance.userId, viewer.id), inArray(eventsAttendance.eventId, ids))),
  ]);
  for (const row of attendance) own.attended.add(row.eventId);
  if (!can(viewer, "rewards.earn")) return own;
  const waitingFor = signUps.filter((row) => row.status === "waitlisted").map((row) => row.eventId);
  const positions = await placesInLine(viewer.id, waitingFor);
  for (const row of signUps) {
    if (row.status === "cancelled") continue;
    own.signUps.set(row.eventId, { status: row.status, position: positions.get(row.eventId) ?? null });
  }
  for (const row of helping) own.helping.set(row.eventId, [...(own.helping.get(row.eventId) ?? []), row.title]);
  return own;
}

/** The viewer's 1-based place on each waitlist. */
async function placesInLine(userId: string, eventIds: string[]): Promise<Map<string, number>> {
  const places = new Map<string, number>();
  if (eventIds.length === 0) return places;
  const line = await db
    .select({ eventId: eventsRegistrations.eventId, userId: eventsRegistrations.userId })
    .from(eventsRegistrations)
    .where(and(inArray(eventsRegistrations.eventId, eventIds), eq(eventsRegistrations.status, "waitlisted")))
    .orderBy(asc(eventsRegistrations.createdAt), asc(eventsRegistrations.id));
  for (const eventId of eventIds) {
    const index = line.filter((row) => row.eventId === eventId).findIndex((row) => row.userId === userId);
    if (index >= 0) places.set(eventId, index + 1);
  }
  return places;
}

type CardRow = Omit<
  EventCard,
  "tone" | "checkInOpen" | "registered" | "waiting" | "spotsLeft" | "mine" | "helping" | "attended"
> & { tone: string; checkInOpenedAt: Date | null; checkInClosesAt: Date | null };

async function toCards(viewer: Viewer, rows: CardRow[], now: Date): Promise<EventCard[]> {
  const ids = rows.map((row) => row.id);
  const [counts, own] = await Promise.all([signUpCounts(ids), ownRecords(viewer, ids)]);
  return rows.map(({ checkInOpenedAt, checkInClosesAt, ...row }) => {
    const { registered, waiting } = counts.get(row.id) ?? { registered: 0, waiting: 0 };
    return {
      ...row,
      tone: toneOf(row.tone),
      checkInOpen: isCheckInOpen({ status: row.status, checkInOpenedAt, checkInClosesAt }, now),
      registered,
      waiting,
      spotsLeft: spotsLeft(row.capacity, registered),
      mine: own.signUps.get(row.id) ?? null,
      helping: own.helping.get(row.id) ?? [],
      attended: own.attended.has(row.id),
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------------------------

export type EventLists = {
  /** Not over yet, soonest first (cancelled ones included, marked as such). */
  upcoming: EventCard[];
  /** Over, newest first. Cancelled events drop out once their day has passed. */
  past: EventCard[];
  pastTotal: number;
};

export async function listEventsForMember(
  viewer: Viewer,
  opts: { now?: Date; pastLimit?: number } = {},
): Promise<EventLists> {
  const now = opts.now ?? new Date();
  const over = and(eq(eventsEvents.status, "published"), lte(eventsEvents.endsAt, now));
  const [upcoming, past, [pastTotal]] = await Promise.all([
    db
      .select(cardColumns)
      .from(eventsEvents)
      .where(and(visible, gt(eventsEvents.endsAt, now)))
      .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id)),
    db
      .select(cardColumns)
      .from(eventsEvents)
      .where(over)
      .orderBy(desc(eventsEvents.startsAt), desc(eventsEvents.id))
      .limit(Math.min(Math.max(opts.pastLimit ?? 200, 1), 200)),
    db.select({ n: count() }).from(eventsEvents).where(over),
  ]);
  const cards = await toCards(viewer, [...upcoming, ...past], now);
  return {
    upcoming: cards.slice(0, upcoming.length),
    past: cards.slice(upcoming.length),
    pastTotal: Number(pastTotal?.n ?? 0),
  };
}

/** Upcoming events for the hub: the viewer's own first, then what they could still join. */
export async function getComingUp(viewer: Viewer, now: Date = new Date(), limit = 3): Promise<EventCard[]> {
  const rows = await db
    .select(cardColumns)
    .from(eventsEvents)
    .where(and(eq(eventsEvents.status, "published"), gt(eventsEvents.endsAt, now)))
    .orderBy(asc(eventsEvents.startsAt), asc(eventsEvents.id))
    .limit(20);
  const cards = await toCards(viewer, rows, now);
  return [...cards.filter((card) => card.mine), ...cards.filter((card) => !card.mine)]
    .slice(0, limit)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

export type OpenCheckIn = { id: string; slug: string; title: string; startsAt: Date; endsAt: Date; closesAt: Date; attended: boolean };

/** Events with check-in open right now (never the code), for the check-in page. */
export async function getOpenCheckIns(viewer: Pick<SessionUser, "id">, now: Date = new Date()): Promise<OpenCheckIn[]> {
  const rows = await db
    .select({
      id: eventsEvents.id,
      slug: eventsEvents.slug,
      title: eventsEvents.title,
      startsAt: eventsEvents.startsAt,
      endsAt: eventsEvents.endsAt,
      closesAt: eventsEvents.checkInClosesAt,
      attendanceId: eventsAttendance.id,
    })
    .from(eventsEvents)
    .leftJoin(eventsAttendance, and(eq(eventsAttendance.eventId, eventsEvents.id), eq(eventsAttendance.userId, viewer.id)))
    .where(and(eq(eventsEvents.status, "published"), lte(eventsEvents.checkInOpenedAt, now), gt(eventsEvents.checkInClosesAt, now)))
    .orderBy(asc(eventsEvents.startsAt));
  return rows.flatMap(({ attendanceId, closesAt, ...row }) => (closesAt ? [{ ...row, closesAt, attended: attendanceId !== null }] : []));
}

// ---------------------------------------------------------------------------------------------
// One event
// ---------------------------------------------------------------------------------------------

/**
 * One event by slug. Drafts exist only for organizers, as a preview. The online room's address is included only
 * for someone with a spot, from 15 minutes before the start until the end. Someone who is waiting while a spot is free
 * (nothing runs when a pause ends) gets it right here.
 */
export async function getEventForMember(viewer: Viewer, slug: string, now: Date = new Date()): Promise<EventDetail | null> {
  if (!isEventSlug(slug)) return null;
  const [row] = await db
    .select({
      ...cardColumns,
      description: eventsEvents.description,
      familyNote: eventsEvents.familyNote,
      recap: eventsEvents.recap,
      onlineUrl: eventsEvents.onlineUrl,
    })
    .from(eventsEvents)
    .where(eq(eventsEvents.slug, slug))
    .limit(1);
  if (!row || (row.status === "draft" && !can(viewer, "events.manage"))) return null;
  const { description, familyNote, recap, onlineUrl, ...cardRow } = row;
  const [[current], roles, [attendance]] = await Promise.all([
    toCards(viewer, [cardRow], now),
    listMemberRoles(viewer, row.id),
    db
      .select({ method: eventsAttendance.method, checkedInAt: eventsAttendance.checkedInAt })
      .from(eventsAttendance)
      .where(and(eq(eventsAttendance.eventId, row.id), eq(eventsAttendance.userId, viewer.id)))
      .limit(1),
  ]);
  const filled = current.mine?.status === "waitlisted" && current.spotsLeft !== 0 && (await fillEvent(row.id, now)).length > 0;
  const [card] = filled ? await toCards(viewer, [cardRow], now) : [current];
  return {
    ...card,
    description,
    familyNote,
    recap,
    roles,
    room: roomAccess(card, onlineUrl, now),
    attendance: attendance ?? null,
    checkInClosesAt: card.checkInOpen ? row.checkInClosesAt : null,
  };
}

function roomAccess(event: EventCard, url: string | null, now: Date): RoomAccess {
  const opensAt = roomOpensAt(event);
  if (!url) return { state: "none", opensAt };
  if (event.status === "cancelled" || hasEnded(event, now)) return { state: "over", opensAt };
  if (event.mine?.status !== "registered") return { state: "spot_needed", opensAt };
  return isRoomOpen(event, now) ? { state: "open", opensAt, url } : { state: "soon", opensAt };
}

async function listMemberRoles(viewer: Viewer, eventId: string): Promise<MemberRole[]> {
  const rows = await db
    .select({
      id: eventsRoles.id,
      title: eventsRoles.title,
      description: eventsRoles.description,
      slots: eventsRoles.slots,
      taken: count(eventsRoleSignups.id),
      mine: sql<boolean>`coalesce(bool_or(${eventsRoleSignups.userId} = ${viewer.id}), false)`.mapWith(Boolean),
    })
    .from(eventsRoles)
    .leftJoin(eventsRoleSignups, eq(eventsRoleSignups.roleId, eventsRoles.id))
    .where(eq(eventsRoles.eventId, eventId))
    .groupBy(eventsRoles.id)
    .orderBy(asc(eventsRoles.createdAt), asc(eventsRoles.id));
  const takesPart = can(viewer, "rewards.earn");
  return rows.map((row) => ({ ...row, taken: Number(row.taken), mine: row.mine && takesPart }));
}

/** Only the title, for `generateMetadata` (the same visibility rule as the page). */
export const getEventTitle = cache(async (viewer: Viewer, slug: string): Promise<string | null> => {
  if (!isEventSlug(slug)) return null;
  const [row] = await db
    .select({ title: eventsEvents.title, status: eventsEvents.status })
    .from(eventsEvents)
    .where(eq(eventsEvents.slug, slug))
    .limit(1);
  return row && (row.status !== "draft" || can(viewer, "events.manage")) ? row.title : null;
});

// ---------------------------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------------------------

export type PersonView = { username: string; displayName: string; avatar: AvatarConfig; role: Role };

export type IdeaView = {
  id: string;
  title: string;
  details: string;
  status: ContentStatus;
  /** Filter hits; only for the author and moderators, while the idea isn't published. */
  flags: string[];
  outcome: IdeaOutcome;
  staffNote: string | null;
  createdAt: Date;
  editedAt: Date | null;
  author: PersonView;
  isOwn: boolean;
  /** The viewer may approve or hide it (student leaders never their own). */
  canModerate: boolean;
  /** For moderators: the text on screen, so approving never publishes an edit nobody read. */
  version: string | null;
  /** How many people would go (never who). */
  votes: number;
  voted: boolean;
  /** The event it became, once the viewer can open it. */
  event: { id: string; slug: string; title: string; startsAt: Date; status: EventStatus } | null;
};

export function toPerson(row: { username: string; name: string; avatar: unknown; role: string }): PersonView {
  return {
    username: row.username,
    displayName: row.name,
    avatar: toAvatar(row.avatar),
    role: (ROLES as readonly string[]).includes(row.role) ? (row.role as Role) : "guest",
  };
}

/** The board: approved ideas for everyone, your own in any state, and what's waiting for approval for moderators. */
function ideaVisibility(viewer: Viewer): SQL | undefined {
  return or(
    eq(eventsIdeas.status, "published"),
    eq(eventsIdeas.authorId, viewer.id),
    can(viewer, "content.moderate") ? eq(eventsIdeas.status, "pending") : undefined,
  );
}

const voteCount = sql<number>`count(${eventsIdeaVotes.id})`.mapWith(Number);

function selectIdeas(viewer: Viewer) {
  return db
    .select({
      idea: eventsIdeas,
      author: { username: user.username, name: user.name, avatar: user.avatar, role: user.role },
      event: {
        id: eventsEvents.id,
        slug: eventsEvents.slug,
        title: eventsEvents.title,
        startsAt: eventsEvents.startsAt,
        status: eventsEvents.status,
      },
      votes: voteCount,
      voted: sql<boolean>`coalesce(bool_or(${eventsIdeaVotes.userId} = ${viewer.id}), false)`.mapWith(Boolean),
    })
    .from(eventsIdeas)
    .innerJoin(user, eq(user.id, eventsIdeas.authorId))
    .leftJoin(eventsEvents, eq(eventsEvents.id, eventsIdeas.eventId))
    .leftJoin(eventsIdeaVotes, eq(eventsIdeaVotes.ideaId, eventsIdeas.id))
    .groupBy(eventsIdeas.id, user.id, eventsEvents.id)
    .$dynamic();
}

type IdeaSelectRow = Awaited<ReturnType<typeof selectIdeas>>[number];

function toIdea(viewer: Viewer, { idea, author, event, votes, voted }: IdeaSelectRow): IdeaView {
  const isOwn = idea.authorId === viewer.id;
  const canModerate = can(viewer, "content.moderate") && (!isOwn || viewer.role === "admin");
  return {
    id: idea.id,
    title: idea.title,
    details: idea.details,
    status: idea.status,
    flags: idea.status !== "published" && (isOwn || canModerate) ? idea.flags : [],
    outcome: idea.outcome,
    staffNote: idea.staffNote,
    createdAt: idea.createdAt,
    editedAt: idea.editedAt,
    author: toPerson(author),
    isOwn,
    canModerate,
    version: canModerate ? contentVersion(idea.title, idea.details) : null,
    votes,
    voted,
    event: event && (event.status !== "draft" || can(viewer, "events.manage")) ? event : null,
  };
}

type AnyIdeaFilter = IdeaFilter | StaffIdeaFilter;
export type IdeaCounts = Record<AnyIdeaFilter, number>;

const offBoard = inArray(eventsIdeas.status, OFF_BOARD_STATUSES);

const IDEA_ORDER: Record<AnyIdeaFilter, SQL[]> = {
  // What a moderator still has to read, then the most votes.
  open: [desc(sql`${eventsIdeas.status} = 'pending'`), desc(voteCount)],
  planned: [desc(eventsIdeas.decidedAt)],
  declined: [desc(eventsIdeas.decidedAt)],
  hidden: [desc(eventsIdeas.updatedAt)],
  mine: [],
};

/**
 * One page of the idea board, with a count for every filter. On the organizers' board (`staff`), ideas off the board
 * are listed and counted under `hidden` only, whatever the answer was, and go back to that answer when they're put back.
 */
export async function listIdeas(
  viewer: Viewer,
  opts: { filter: AnyIdeaFilter; page?: number; staff?: boolean },
): Promise<{ ideas: IdeaView[]; counts: IdeaCounts; total: number; page: number; totalPages: number }> {
  const staff = opts.staff === true && can(viewer, "content.moderate");
  const filterWhere = (filter: AnyIdeaFilter) => {
    if (filter === "hidden") return offBoard;
    if (filter === "mine") return eq(eventsIdeas.authorId, viewer.id);
    return and(eq(eventsIdeas.outcome, filter), staff ? not(offBoard) : undefined);
  };
  const visibleIdeas = staff ? undefined : ideaVisibility(viewer);
  const counted = (filter: AnyIdeaFilter) => sql<number>`count(*) filter (where ${filterWhere(filter)})`.mapWith(Number);
  const [counts] = await db
    .select({ open: counted("open"), planned: counted("planned"), declined: counted("declined"), hidden: counted("hidden"), mine: counted("mine") })
    .from(eventsIdeas)
    .where(visibleIdeas);
  const total = counts[opts.filter];
  const totalPages = pageCount(total, IDEAS_PER_PAGE);
  const page = clampPage(opts.page ?? 1, totalPages);
  const rows = await selectIdeas(viewer)
    .where(and(visibleIdeas, filterWhere(opts.filter)))
    .orderBy(...IDEA_ORDER[opts.filter], desc(eventsIdeas.createdAt), desc(eventsIdeas.id))
    .limit(IDEAS_PER_PAGE)
    .offset((page - 1) * IDEAS_PER_PAGE);
  return { ideas: rows.map((row) => toIdea(viewer, row)), counts, total, page, totalPages };
}

/** One idea for a link from a notification, the moderation queue or "Plan this event". */
export async function getIdea(viewer: Viewer, ideaId: string): Promise<IdeaView | null> {
  if (!isUuid(ideaId)) return null;
  const [row] = await selectIdeas(viewer)
    .where(and(eq(eventsIdeas.id, ideaId), can(viewer, "content.moderate") ? undefined : ideaVisibility(viewer)))
    .limit(1);
  return row ? toIdea(viewer, row) : null;
}

/** The most wanted open ideas (approved only), for the events page. */
export async function listTopIdeas(viewer: Viewer, limit = 3): Promise<IdeaView[]> {
  const rows = await selectIdeas(viewer)
    .where(and(eq(eventsIdeas.status, "published"), eq(eventsIdeas.outcome, "open")))
    .orderBy(desc(voteCount), desc(eventsIdeas.createdAt), desc(eventsIdeas.id))
    .limit(limit);
  return rows.map((row) => toIdea(viewer, row));
}

/** Ideas an organizer can still answer, and ideas waiting for approval (counts for the staff page). */
export async function countIdeas(): Promise<{ open: number; pending: number }> {
  const [row] = await db
    .select({
      open: sql<number>`count(*) filter (where ${eventsIdeas.status} = 'published' and ${eventsIdeas.outcome} = 'open')`.mapWith(Number),
      pending: sql<number>`count(*) filter (where ${eventsIdeas.status} = 'pending')`.mapWith(Number),
    })
    .from(eventsIdeas)
    .where(isNotNull(eventsIdeas.id));
  return { open: row?.open ?? 0, pending: row?.pending ?? 0 };
}
