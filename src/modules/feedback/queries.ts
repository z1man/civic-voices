import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { user } from "@/db/schema";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import { assertFeedbackManager } from "./access";
import {
  FEEDBACK_KINDS, OPEN_FEEDBACK_STATUSES, type FeedbackContext, type FeedbackKind, type FeedbackStatus,
  type ReplyAuthorKind, type UpdateKind, type UpdateStatus,
} from "./constants";
import { feedbackItems, feedbackReplies, feedbackUpdateItems, feedbackUpdates } from "./schema";
import { excerpt, needsTeamReply } from "./service";

type DbOpts = { db?: Database };

export type FeedbackPerson = { id: string; username: string; displayName: string; role: Role; avatar: AvatarConfig };

export type FeedbackSummary = {
  id: string;
  number: number;
  kind: FeedbackKind;
  status: FeedbackStatus;
  title: string;
  excerpt: string;
  pagePath: string | null;
  flags: string[];
  createdAt: Date;
  lastActivityAt: Date;
  teamReplyAt: Date | null;
  /** Messages the viewer can see (status-only events excluded). */
  replyCount: number;
  needsReply: boolean;
  agentReplied: boolean;
};

export type StaffFeedbackSummary = FeedbackSummary & { author: FeedbackPerson };

export type FeedbackReplyView = {
  id: string;
  authorKind: ReplyAuthorKind;
  /** Null for the AI dev assistant. */
  author: FeedbackPerson | null;
  body: string;
  internal: boolean;
  hidden: boolean;
  statusTo: FeedbackStatus | null;
  flags: string[];
  createdAt: Date;
};

export type LinkedUpdate = { id: string; title: string; status: UpdateStatus; publishedAt: Date | null };

export type FeedbackDetail = FeedbackSummary & {
  body: string;
  context: FeedbackContext;
  replies: FeedbackReplyView[];
  updates: LinkedUpdate[];
};

export type StaffFeedbackDetail = FeedbackDetail & { author: FeedbackPerson };

export const INBOX_VIEWS = ["open", "new", "needs-reply", "done", "closed", "all"] as const;
export type InboxView = (typeof INBOX_VIEWS)[number];

const ITEM_ID = sql.raw(`"feedback_items"."id"`);
const publicMessageCount = sql<number>`(select count(*)::int from "feedback_replies" r
  where r.item_id = ${ITEM_ID} and r.internal = false and r.hidden_at is null and length(r.body) > 0)`;
const allMessageCount = sql<number>`(select count(*)::int from "feedback_replies" r
  where r.item_id = ${ITEM_ID} and length(r.body) > 0)`;
const agentReplied = sql<boolean>`exists(select 1 from "feedback_replies" r
  where r.item_id = ${ITEM_ID} and r.author_kind = 'agent' and r.hidden_at is null)`;

const itemColumns = {
  id: feedbackItems.id,
  number: feedbackItems.number,
  kind: feedbackItems.kind,
  status: feedbackItems.status,
  title: feedbackItems.title,
  body: feedbackItems.body,
  pagePath: feedbackItems.pagePath,
  context: feedbackItems.context,
  flags: feedbackItems.flags,
  memberActivityAt: feedbackItems.memberActivityAt,
  teamReplyAt: feedbackItems.teamReplyAt,
  lastActivityAt: feedbackItems.lastActivityAt,
  createdAt: feedbackItems.createdAt,
  authorId: feedbackItems.authorId,
};

const authorColumns = {
  authorUsername: user.username,
  authorName: user.name,
  authorRole: user.role,
  authorAvatar: user.avatar,
};

type ItemRow = {
  id: string; number: number; kind: FeedbackKind; status: FeedbackStatus; title: string; body: string; pagePath: string | null;
  context: FeedbackContext; flags: string[]; memberActivityAt: Date; teamReplyAt: Date | null; lastActivityAt: Date; createdAt: Date;
  authorId: string; replyCount: number; agentReplied: boolean;
};

type AuthorRow = { authorUsername: string | null; authorName: string | null; authorRole: string | null; authorAvatar: unknown };

function person(id: string, row: AuthorRow): FeedbackPerson {
  const role = (["admin", "leader", "member", "alumni", "guest"] as const).find((r) => r === row.authorRole) ?? "guest";
  return { id, username: row.authorUsername ?? "", displayName: row.authorName ?? "Former member", role, avatar: toAvatar(row.authorAvatar) };
}

function toSummary(row: ItemRow): FeedbackSummary {
  return {
    id: row.id,
    number: row.number,
    kind: row.kind,
    status: row.status,
    title: row.title,
    excerpt: excerpt(row.body),
    pagePath: row.pagePath,
    flags: row.flags,
    createdAt: row.createdAt,
    lastActivityAt: row.lastActivityAt,
    teamReplyAt: row.teamReplyAt,
    replyCount: Number(row.replyCount),
    needsReply: needsTeamReply(row),
    agentReplied: !!row.agentReplied,
  };
}

function pageOf(page: number | undefined, total: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(Math.max(1, Math.floor(page ?? 1)), totalPages), totalPages };
}

const needsReplyWhere = and(
  inArray(feedbackItems.status, [...OPEN_FEEDBACK_STATUSES]),
  or(isNull(feedbackItems.teamReplyAt), sql`${feedbackItems.memberActivityAt} > ${feedbackItems.teamReplyAt}`),
);

function viewWhere(view: InboxView): SQL | undefined {
  switch (view) {
    case "open": return inArray(feedbackItems.status, [...OPEN_FEEDBACK_STATUSES]);
    case "new": return eq(feedbackItems.status, "new");
    case "needs-reply": return needsReplyWhere;
    case "done": return eq(feedbackItems.status, "done");
    case "closed": return eq(feedbackItems.status, "declined");
    case "all": return undefined;
  }
}

export function parseInboxView(value: unknown): InboxView {
  return typeof value === "string" && (INBOX_VIEWS as readonly string[]).includes(value) ? (value as InboxView) : "open";
}

export function parseKind(value: unknown): FeedbackKind | null {
  return typeof value === "string" && (FEEDBACK_KINDS as readonly string[]).includes(value) ? (value as FeedbackKind) : null;
}

async function loadReplies(database: Database, itemId: string, opts: { includePrivate: boolean }): Promise<FeedbackReplyView[]> {
  const conditions: SQL[] = [eq(feedbackReplies.itemId, itemId)];
  if (!opts.includePrivate) conditions.push(eq(feedbackReplies.internal, false), isNull(feedbackReplies.hiddenAt));
  const rows = await database
    .select({
      id: feedbackReplies.id,
      authorKind: feedbackReplies.authorKind,
      authorId: feedbackReplies.authorId,
      body: feedbackReplies.body,
      internal: feedbackReplies.internal,
      hiddenAt: feedbackReplies.hiddenAt,
      statusTo: feedbackReplies.statusTo,
      flags: feedbackReplies.flags,
      createdAt: feedbackReplies.createdAt,
      ...authorColumns,
    })
    .from(feedbackReplies)
    .leftJoin(user, eq(user.id, feedbackReplies.authorId))
    .where(and(...conditions))
    .orderBy(asc(feedbackReplies.createdAt), asc(feedbackReplies.id));
  return rows.map((row) => ({
    id: row.id,
    authorKind: row.authorKind,
    author: row.authorId ? person(row.authorId, row) : null,
    body: row.body,
    internal: row.internal,
    hidden: !!row.hiddenAt,
    statusTo: row.statusTo,
    flags: row.flags,
    createdAt: row.createdAt,
  }));
}

async function loadLinkedUpdates(database: Database, itemId: string, opts: { publishedOnly: boolean }): Promise<LinkedUpdate[]> {
  const conditions: SQL[] = [eq(feedbackUpdateItems.itemId, itemId)];
  if (opts.publishedOnly) conditions.push(eq(feedbackUpdates.status, "published"));
  return database
    .select({ id: feedbackUpdates.id, title: feedbackUpdates.title, status: feedbackUpdates.status, publishedAt: feedbackUpdates.publishedAt })
    .from(feedbackUpdateItems)
    .innerJoin(feedbackUpdates, eq(feedbackUpdates.id, feedbackUpdateItems.updateId))
    .where(and(...conditions))
    .orderBy(desc(feedbackUpdates.createdAt));
}

// ---------------------------------------------------------------------------------------------
// Members: only their own items, never internal notes or hidden replies
// ---------------------------------------------------------------------------------------------

export async function listMyFeedback(
  viewer: Pick<SessionUser, "id" | "banned">,
  opts: { page?: number; pageSize?: number } & DbOpts = {},
): Promise<{ items: FeedbackSummary[]; total: number; page: number; totalPages: number }> {
  const database = opts.db ?? defaultDb;
  const pageSize = opts.pageSize ?? 10;
  if (viewer.banned) return { items: [], total: 0, page: 1, totalPages: 1 };
  const where = eq(feedbackItems.authorId, viewer.id);
  const [{ total }] = await database.select({ total: count() }).from(feedbackItems).where(where);
  const { page, totalPages } = pageOf(opts.page, Number(total), pageSize);
  const rows = await database
    .select({ ...itemColumns, replyCount: publicMessageCount, agentReplied })
    .from(feedbackItems)
    .where(where)
    .orderBy(desc(feedbackItems.lastActivityAt), desc(feedbackItems.number))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { items: rows.map(toSummary), total: Number(total), page, totalPages };
}

export async function getMyFeedback(
  viewer: Pick<SessionUser, "id" | "banned">,
  number: number,
  opts: DbOpts = {},
): Promise<FeedbackDetail | null> {
  const database = opts.db ?? defaultDb;
  if (viewer.banned || !Number.isSafeInteger(number) || number < 1) return null;
  const [row] = await database
    .select({ ...itemColumns, replyCount: publicMessageCount, agentReplied })
    .from(feedbackItems)
    .where(and(eq(feedbackItems.number, number), eq(feedbackItems.authorId, viewer.id)))
    .limit(1);
  if (!row) return null;
  const [replies, updates] = await Promise.all([
    loadReplies(database, row.id, { includePrivate: false }),
    loadLinkedUpdates(database, row.id, { publishedOnly: true }),
  ]);
  return { ...toSummary(row), body: row.body, context: row.context, replies, updates };
}

// ---------------------------------------------------------------------------------------------
// Admin inbox (`feedback.manage`)
// ---------------------------------------------------------------------------------------------

export type InboxCounts = Record<InboxView, number>;

export async function getInboxCounts(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">, opts: DbOpts = {}): Promise<InboxCounts> {
  assertFeedbackManager(viewer);
  const database = opts.db ?? defaultDb;
  const open = sql.raw(OPEN_FEEDBACK_STATUSES.map((status) => `'${status}'`).join(", "));
  const [row] = await database
    .select({
      open: sql<number>`(count(*) filter (where ${feedbackItems.status} in (${open})))::int`,
      new: sql<number>`(count(*) filter (where ${feedbackItems.status} = 'new'))::int`,
      needsReply: sql<number>`(count(*) filter (where ${needsReplyWhere}))::int`,
      done: sql<number>`(count(*) filter (where ${feedbackItems.status} = 'done'))::int`,
      closed: sql<number>`(count(*) filter (where ${feedbackItems.status} = 'declined'))::int`,
      all: sql<number>`count(*)::int`,
    })
    .from(feedbackItems);
  return {
    open: Number(row?.open ?? 0),
    new: Number(row?.new ?? 0),
    "needs-reply": Number(row?.needsReply ?? 0),
    done: Number(row?.done ?? 0),
    closed: Number(row?.closed ?? 0),
    all: Number(row?.all ?? 0),
  };
}

/** Admin overview widget: null for anyone who can't manage feedback. */
export async function getFeedbackAttention(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  opts: DbOpts = {},
): Promise<{ new: number; needsReply: number } | null> {
  try {
    assertFeedbackManager(viewer);
  } catch {
    return null;
  }
  const counts = await getInboxCounts(viewer, opts);
  return { new: counts.new, needsReply: counts["needs-reply"] };
}

export async function listFeedbackInbox(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  filters: { view?: InboxView; kind?: FeedbackKind | null; page?: number; pageSize?: number } = {},
  opts: DbOpts = {},
): Promise<{ items: StaffFeedbackSummary[]; total: number; page: number; totalPages: number }> {
  assertFeedbackManager(viewer);
  const database = opts.db ?? defaultDb;
  const pageSize = filters.pageSize ?? 15;
  const conditions = [viewWhere(filters.view ?? "open"), filters.kind ? eq(feedbackItems.kind, filters.kind) : undefined].filter(
    (condition): condition is SQL => !!condition,
  );
  const where = conditions.length ? and(...conditions) : undefined;
  const [{ total }] = await database.select({ total: count() }).from(feedbackItems).where(where);
  const { page, totalPages } = pageOf(filters.page, Number(total), pageSize);
  const rows = await database
    .select({ ...itemColumns, ...authorColumns, replyCount: allMessageCount, agentReplied })
    .from(feedbackItems)
    .innerJoin(user, eq(user.id, feedbackItems.authorId))
    .where(where)
    .orderBy(desc(feedbackItems.lastActivityAt), desc(feedbackItems.number))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return {
    items: rows.map((row) => ({ ...toSummary(row), author: person(row.authorId, row) })),
    total: Number(total),
    page,
    totalPages,
  };
}

export async function getFeedbackForStaff(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  number: number,
  opts: DbOpts = {},
): Promise<StaffFeedbackDetail | null> {
  assertFeedbackManager(viewer);
  return loadFullDetail(opts.db ?? defaultDb, number);
}

async function loadFullDetail(database: Database, number: number): Promise<StaffFeedbackDetail | null> {
  if (!Number.isSafeInteger(number) || number < 1) return null;
  const [row] = await database
    .select({ ...itemColumns, ...authorColumns, replyCount: allMessageCount, agentReplied })
    .from(feedbackItems)
    .innerJoin(user, eq(user.id, feedbackItems.authorId))
    .where(eq(feedbackItems.number, number))
    .limit(1);
  if (!row) return null;
  const [replies, updates] = await Promise.all([
    loadReplies(database, row.id, { includePrivate: true }),
    loadLinkedUpdates(database, row.id, { publishedOnly: false }),
  ]);
  return { ...toSummary(row), author: person(row.authorId, row), body: row.body, context: row.context, replies, updates };
}

/** Recent items to link from an update post. */
export async function listLinkableFeedback(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  opts: DbOpts & { limit?: number } = {},
): Promise<{ number: number; title: string; status: FeedbackStatus; kind: FeedbackKind }[]> {
  assertFeedbackManager(viewer);
  const database = opts.db ?? defaultDb;
  return database
    .select({ number: feedbackItems.number, title: feedbackItems.title, status: feedbackItems.status, kind: feedbackItems.kind })
    .from(feedbackItems)
    .orderBy(desc(feedbackItems.lastActivityAt), desc(feedbackItems.number))
    .limit(Math.min(Math.max(opts.limit ?? 60, 1), 200));
}

// ---------------------------------------------------------------------------------------------
// Updates ("You said, we did")
// ---------------------------------------------------------------------------------------------

export type UpdateView = {
  id: string;
  title: string;
  body: string;
  kind: UpdateKind;
  status: UpdateStatus;
  authorKind: "staff" | "agent";
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  /** How many feedback items inspired it. */
  linkedCount: number;
};

export type MemberUpdateView = UpdateView & { mine: number[] };
export type StaffUpdateView = UpdateView & { items: { number: number; title: string; status: FeedbackStatus }[]; createdByName: string | null };

const updateColumns = {
  id: feedbackUpdates.id,
  title: feedbackUpdates.title,
  body: feedbackUpdates.body,
  kind: feedbackUpdates.kind,
  status: feedbackUpdates.status,
  authorKind: feedbackUpdates.authorKind,
  publishedAt: feedbackUpdates.publishedAt,
  createdAt: feedbackUpdates.createdAt,
  updatedAt: feedbackUpdates.updatedAt,
  linkedCount: sql<number>`(select count(*)::int from "feedback_update_items" ui where ui.update_id = "feedback_updates"."id")`,
};

/** Published updates for any signed-in member, with the viewer's own linked feedback numbers. */
export async function listPublishedUpdates(
  viewer: Pick<SessionUser, "id">,
  opts: DbOpts & { page?: number; pageSize?: number } = {},
): Promise<{ updates: MemberUpdateView[]; total: number; page: number; totalPages: number }> {
  const database = opts.db ?? defaultDb;
  const pageSize = opts.pageSize ?? 8;
  const published = eq(feedbackUpdates.status, "published");
  const [{ total }] = await database.select({ total: count() }).from(feedbackUpdates).where(published);
  const { page, totalPages } = pageOf(opts.page, Number(total), pageSize);
  const rows = await database
    .select(updateColumns)
    .from(feedbackUpdates)
    .where(published)
    .orderBy(desc(feedbackUpdates.publishedAt), desc(feedbackUpdates.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const ids = rows.map((row) => row.id);
  const mine = ids.length
    ? await database
        .select({ updateId: feedbackUpdateItems.updateId, number: feedbackItems.number })
        .from(feedbackUpdateItems)
        .innerJoin(feedbackItems, eq(feedbackItems.id, feedbackUpdateItems.itemId))
        .where(and(inArray(feedbackUpdateItems.updateId, ids), eq(feedbackItems.authorId, viewer.id)))
    : [];
  return {
    updates: rows.map((row) => ({
      ...row,
      linkedCount: Number(row.linkedCount),
      mine: mine.filter((m) => m.updateId === row.id).map((m) => m.number).sort((a, b) => a - b),
    })),
    total: Number(total),
    page,
    totalPages,
  };
}

async function staffUpdates(database: Database, where: SQL | undefined): Promise<StaffUpdateView[]> {
  const rows = await database
    .select({ ...updateColumns, createdByName: user.name })
    .from(feedbackUpdates)
    .leftJoin(user, eq(user.id, feedbackUpdates.createdBy))
    .where(where)
    .orderBy(sql`case when ${feedbackUpdates.status} = 'draft' then 0 else 1 end`, desc(feedbackUpdates.publishedAt), desc(feedbackUpdates.updatedAt));
  const ids = rows.map((row) => row.id);
  const links = ids.length
    ? await database
        .select({ updateId: feedbackUpdateItems.updateId, number: feedbackItems.number, title: feedbackItems.title, status: feedbackItems.status })
        .from(feedbackUpdateItems)
        .innerJoin(feedbackItems, eq(feedbackItems.id, feedbackUpdateItems.itemId))
        .where(inArray(feedbackUpdateItems.updateId, ids))
        .orderBy(asc(feedbackItems.number))
    : [];
  return rows.map((row) => ({
    ...row,
    linkedCount: Number(row.linkedCount),
    items: links.filter((link) => link.updateId === row.id).map(({ number, title, status }) => ({ number, title, status })),
  }));
}

export async function listUpdatesForStaff(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">, opts: DbOpts = {}): Promise<StaffUpdateView[]> {
  assertFeedbackManager(viewer);
  return staffUpdates(opts.db ?? defaultDb, undefined);
}

export async function getUpdateForStaff(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  id: string,
  opts: DbOpts = {},
): Promise<StaffUpdateView | null> {
  assertFeedbackManager(viewer);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [update] = await staffUpdates(opts.db ?? defaultDb, eq(feedbackUpdates.id, id));
  return update ?? null;
}

// ---------------------------------------------------------------------------------------------
// AI agent API — callers MUST verify the agent token first (see ./agent.ts)
// ---------------------------------------------------------------------------------------------

export type AgentItemRow = StaffFeedbackSummary & { body: string; context: FeedbackContext };

export async function listFeedbackForAgent(
  filters: { view?: InboxView; kind?: FeedbackKind | null; since?: Date | null; limit?: number } = {},
  opts: DbOpts = {},
): Promise<AgentItemRow[]> {
  const database = opts.db ?? defaultDb;
  const conditions = [
    viewWhere(filters.view ?? "open"),
    filters.kind ? eq(feedbackItems.kind, filters.kind) : undefined,
    filters.since ? gte(feedbackItems.lastActivityAt, filters.since) : undefined,
  ].filter((condition): condition is SQL => !!condition);
  const rows = await database
    .select({ ...itemColumns, ...authorColumns, replyCount: allMessageCount, agentReplied })
    .from(feedbackItems)
    .innerJoin(user, eq(user.id, feedbackItems.authorId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(feedbackItems.lastActivityAt), desc(feedbackItems.number))
    .limit(Math.min(Math.max(filters.limit ?? 25, 1), 100));
  return rows.map((row) => ({ ...toSummary(row), author: person(row.authorId, row), body: row.body, context: row.context }));
}

export async function getFeedbackForAgent(number: number, opts: DbOpts = {}): Promise<StaffFeedbackDetail | null> {
  return loadFullDetail(opts.db ?? defaultDb, number);
}

export async function listUpdatesForAgent(opts: DbOpts = {}): Promise<StaffUpdateView[]> {
  return staffUpdates(opts.db ?? defaultDb, undefined);
}
