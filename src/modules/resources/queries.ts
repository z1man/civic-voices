import "server-only";
import { and, asc, count, desc, eq, exists, isNotNull, ne, not, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import { clubMonthKey } from "@/lib/dates";
import { canView } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { matchesAll, titleRank } from "@/lib/search/match";
import { parseSearchQuery } from "@/lib/search/types";
import { clampPage, pageCount } from "@/lib/text";
import { CLUB_TZ } from "@/lib/time";
import type { Tone } from "@/lib/tones";
import { assertLibrarian, canDecide, resourceVersion } from "./access";
import {
  LIBRARY_PAGE_SIZE, RESOURCE_KINDS, RESOURCE_TOPICS, STAFF_PAGE_SIZE, STAFF_VIEWS,
  type ResourceKind, type ResourceSource, type ResourceTopic, type StaffView,
} from "./constants";
import { resourcesCollectionItems, resourcesCollections, resourcesItems, resourcesMarks } from "./schema";
import { isResourceId, recheckCutoff, type LibraryParams, type StaffParams } from "./service";

/**
 * Library reads. Lists that members browse hold published resources only; authors follow their own submissions
 * on "Shared by you", and staff see everything in /admin/resources. A single resource uses `canView`.
 */

export type LibraryViewer = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;
export type Person = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

const t = resourcesItems;
const published = eq(t.status, "published");
/** First approval, newest first. */
const newestFirst = [desc(t.publishedAt), desc(t.createdAt), desc(t.id)];

const markedBy = (viewer: LibraryViewer, kind: "save" | "helpful") =>
  sql<boolean>`exists (select 1 from resources_marks m where m.item_id = ${t.id} and m.user_id = ${viewer.id} and m.kind = ${kind})`;

const cardColumns = (viewer: LibraryViewer) => ({
  id: t.id,
  kind: t.kind,
  topic: t.topic,
  title: t.title,
  description: t.description,
  audience: t.audience,
  url: t.url,
  featured: t.featured,
  source: t.source,
  helpfulCount: t.helpfulCount,
  saved: markedBy(viewer, "save"),
});

export type ResourceCard = {
  id: string;
  kind: ResourceKind;
  topic: ResourceTopic;
  title: string;
  description: string;
  audience: string;
  /** Null for guides and templates written here. */
  url: string | null;
  featured: boolean;
  source: ResourceSource;
  helpfulCount: number;
  saved: boolean;
};

function searchFilter(q: string): { where: SQL | undefined; rank: SQL | null } {
  if (!q) return { where: undefined, rank: null };
  const query = parseSearchQuery(q);
  // Too short to search: say "nothing found" instead of ignoring what was typed.
  if (!query) return { where: sql`false`, rank: null };
  return { where: matchesAll(query, [t.title, t.description, t.audience, t.urlKey, t.body]), rank: titleRank(t.title, query) };
}

// ---------------------------------------------------------------------------------------------
// Browse
// ---------------------------------------------------------------------------------------------

export type Library = {
  items: ResourceCard[];
  total: number;
  page: number;
  totalPages: number;
  /** Chip counts: each list ignores its own filter and respects the others. */
  topicCounts: Record<ResourceTopic | "all", number>;
  kindCounts: Record<ResourceKind | "all", number>;
};

function tally<T extends string>(keys: readonly T[], rows: { key: T; n: number }[]): Record<T | "all", number> {
  const counts = keys.map((key) => [key, Number(rows.find((row) => row.key === key)?.n ?? 0)] as const);
  return Object.fromEntries([["all", counts.reduce((sum, [, n]) => sum + n, 0)], ...counts]) as Record<T | "all", number>;
}

/** One page of the library with the counts for the topic and type filters. */
export async function listLibrary(viewer: LibraryViewer, params: LibraryParams): Promise<Library> {
  const search = searchFilter(params.q);
  const base = and(published, search.where, params.picks ? eq(t.featured, true) : undefined);
  const byTopic = params.topic ? eq(t.topic, params.topic) : undefined;
  const byKind = params.kind ? eq(t.kind, params.kind) : undefined;
  const [topics, kinds] = await Promise.all([
    db.select({ key: t.topic, n: count() }).from(t).where(and(base, byKind)).groupBy(t.topic),
    db.select({ key: t.kind, n: count() }).from(t).where(and(base, byTopic)).groupBy(t.kind),
  ]);
  const topicCounts = tally(RESOURCE_TOPICS, topics);
  const kindCounts = tally(RESOURCE_KINDS, kinds);
  const total = params.topic ? topicCounts[params.topic] : topicCounts.all;
  const totalPages = pageCount(total, LIBRARY_PAGE_SIZE);
  const page = clampPage(params.page, totalPages);
  const items = total
    ? await db
        .select(cardColumns(viewer))
        .from(t)
        .where(and(base, byTopic, byKind))
        .orderBy(...(search.rank ? [search.rank] : []), ...(params.sort === "helpful" ? [desc(t.helpfulCount)] : []), ...newestFirst)
        .limit(LIBRARY_PAGE_SIZE)
        .offset((page - 1) * LIBRARY_PAGE_SIZE)
    : [];
  return { items, total, page, totalPages, topicCounts, kindCounts };
}

/** Staff picks, most recently featured first. */
export async function listStaffPicks(viewer: LibraryViewer, limit = 3): Promise<ResourceCard[]> {
  return db
    .select(cardColumns(viewer))
    .from(t)
    .where(and(published, eq(t.featured, true)))
    .orderBy(desc(t.featuredAt), ...newestFirst)
    .limit(limit);
}

export type FreshResource = Pick<ResourceCard, "id" | "kind" | "topic" | "title" | "url" | "source" | "featured">;

/** The latest arrivals and staff picks, whichever happened last (hub widget). */
export async function listFreshResources(limit = 3): Promise<FreshResource[]> {
  return db
    .select({ id: t.id, kind: t.kind, topic: t.topic, title: t.title, url: t.url, source: t.source, featured: t.featured })
    .from(t)
    .where(published)
    .orderBy(sql`greatest(${t.publishedAt}, coalesce(${t.featuredAt}, ${t.publishedAt})) desc nulls last`, ...newestFirst)
    .limit(limit);
}

// ---------------------------------------------------------------------------------------------
// One resource
// ---------------------------------------------------------------------------------------------

const author = alias(user, "resource_author");

export type ResourceDetail = Omit<ResourceCard, "saved"> & {
  body: string;
  status: ContentStatus;
  verifiedAt: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  editedAt: Date | null;
  /** Who shared it. Null for club picks. */
  author: Person | null;
  saved: boolean;
  markedHelpful: boolean;
  isOwn: boolean;
  /** The viewer added this club pick and it isn't approved yet. */
  isOwnPick: boolean;
  canEdit: boolean;
  canMarkHelpful: boolean;
  /** Filter hits, for reviewers. */
  flags: string[];
  /** Staff tools for this viewer (null for members). `version` goes back with an approval. */
  staff: { canDecide: boolean; version: string } | null;
};

/** A resource the viewer may open: published, their own, or anything for moderators. */
export async function getResource(viewer: LibraryViewer, id: string): Promise<ResourceDetail | null> {
  if (!isResourceId(id)) return null;
  const [row] = await db
    .select({
      item: t,
      author: { id: author.id, username: author.username, displayName: author.name, avatar: author.avatar, role: author.role },
      saved: markedBy(viewer, "save"),
      markedHelpful: markedBy(viewer, "helpful"),
    })
    .from(t)
    .leftJoin(author, eq(author.id, t.authorId))
    .where(eq(t.id, id))
    .limit(1);
  if (!row || !canView(viewer, row.item)) return null;
  const { item } = row;
  const isOwn = item.authorId === viewer.id;
  const canPost = can(viewer, "content.post");
  const moderator = can(viewer, "content.moderate");
  return {
    id: item.id,
    kind: item.kind,
    topic: item.topic,
    title: item.title,
    description: item.description,
    audience: item.audience,
    url: item.url,
    body: item.body,
    featured: item.featured,
    source: item.source,
    status: item.status,
    helpfulCount: item.helpfulCount,
    verifiedAt: item.verifiedAt,
    publishedAt: item.publishedAt,
    createdAt: item.createdAt,
    editedAt: item.editedAt,
    author: row.author ? { ...row.author, avatar: toAvatar(row.author.avatar) } : null,
    saved: Boolean(row.saved),
    markedHelpful: Boolean(row.markedHelpful),
    isOwn,
    isOwnPick: item.source === "staff" && item.createdBy === viewer.id && item.publishedAt === null,
    canEdit: isOwn && canPost,
    canMarkHelpful: canPost && item.status === "published" && (item.authorId ?? item.createdBy) !== viewer.id,
    flags: moderator ? item.flags : [],
    staff: can(viewer, "resources.manage") ? { canDecide: canDecide(viewer, item), version: resourceVersion(item) } : null,
  };
}

/** More published resources on the same topic: staff picks and the most helpful first. */
export async function listRelated(viewer: LibraryViewer, item: Pick<ResourceCard, "id" | "topic">, limit = 3): Promise<ResourceCard[]> {
  return db
    .select(cardColumns(viewer))
    .from(t)
    .where(and(published, eq(t.topic, item.topic), ne(t.id, item.id)))
    .orderBy(desc(t.featured), desc(t.helpfulCount), ...newestFirst)
    .limit(limit);
}

/** `version` goes back with the save, so it can't overwrite a change someone else made meanwhile. */
export type EditableResource = Pick<ResourceDetail, "id" | "kind" | "topic" | "title" | "description" | "audience" | "url" | "body" | "status"> & { version: string };

/** The viewer's own resource for the edit form (never someone else's). */
export async function getOwnResource(viewer: LibraryViewer, id: string): Promise<EditableResource | null> {
  if (!isResourceId(id) || viewer.banned) return null;
  const [row] = await db
    .select({
      id: t.id, kind: t.kind, topic: t.topic, title: t.title, description: t.description, audience: t.audience, url: t.url, body: t.body, status: t.status,
    })
    .from(t)
    .where(and(eq(t.id, id), eq(t.authorId, viewer.id)))
    .limit(1);
  return row ? { ...row, version: resourceVersion(row) } : null;
}

// ---------------------------------------------------------------------------------------------
// The viewer's own lists
// ---------------------------------------------------------------------------------------------

/** What the viewer saved, last saved first. Private to them. */
export async function listSaved(viewer: LibraryViewer): Promise<ResourceCard[]> {
  if (viewer.banned) return [];
  return db
    .select(cardColumns(viewer))
    .from(resourcesMarks)
    .innerJoin(t, eq(t.id, resourcesMarks.itemId))
    .where(and(eq(resourcesMarks.userId, viewer.id), eq(resourcesMarks.kind, "save"), published))
    .orderBy(desc(resourcesMarks.createdAt), ...newestFirst)
    .limit(200);
}

export type SharedResource = Pick<ResourceDetail, "id" | "kind" | "topic" | "title" | "description" | "url" | "source" | "status" | "helpfulCount" | "createdAt" | "publishedAt" | "editedAt">;

/** Everything the viewer shared, whatever its status, newest first. */
export async function listShared(viewer: LibraryViewer): Promise<SharedResource[]> {
  if (viewer.banned) return [];
  return db
    .select({
      id: t.id, kind: t.kind, topic: t.topic, title: t.title, description: t.description, url: t.url, source: t.source, status: t.status,
      helpfulCount: t.helpfulCount, createdAt: t.createdAt, publishedAt: t.publishedAt, editedAt: t.editedAt,
    })
    .from(t)
    .where(eq(t.authorId, viewer.id))
    .orderBy(desc(sql`coalesce(${t.editedAt}, ${t.createdAt})`), desc(t.id))
    .limit(200);
}

export type LibraryTabCounts = { saved: number; shared: number; waiting: number };

/** Numbers for the tabs: saved and still in the library, shared, and shared but not approved yet. */
export async function countMine(viewer: LibraryViewer): Promise<LibraryTabCounts> {
  if (viewer.banned) return { saved: 0, shared: 0, waiting: 0 };
  const [[saved], [shared]] = await Promise.all([
    db
      .select({ n: count() })
      .from(resourcesMarks)
      .innerJoin(t, eq(t.id, resourcesMarks.itemId))
      .where(and(eq(resourcesMarks.userId, viewer.id), eq(resourcesMarks.kind, "save"), published)),
    db
      .select({ n: count(), waiting: sql<number>`(count(*) filter (where ${t.status} = 'pending'))::int` })
      .from(t)
      .where(eq(t.authorId, viewer.id)),
  ]);
  return { saved: Number(saved.n), shared: Number(shared.n), waiting: Number(shared.waiting) };
}

// ---------------------------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------------------------

export type CollectionSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  emoji: string;
  tone: Tone;
  published: boolean;
  /** Published resources in it. */
  itemCount: number;
};

const visibleItems = sql<number>`(select count(*)::int from resources_collection_items ci join resources_items i on i.id = ci.item_id where ci.collection_id = "resources_collections"."id" and i.status = 'published')`;

const collectionColumns = {
  id: resourcesCollections.id,
  slug: resourcesCollections.slug,
  title: resourcesCollections.title,
  description: resourcesCollections.description,
  emoji: resourcesCollections.emoji,
  tone: resourcesCollections.tone,
  published: resourcesCollections.published,
  itemCount: visibleItems,
};
const collectionOrder = [asc(resourcesCollections.position), asc(resourcesCollections.title)];

/** Published collections that have something in them, in display order. */
export async function listCollections(): Promise<CollectionSummary[]> {
  const rows = await db.select(collectionColumns).from(resourcesCollections).where(eq(resourcesCollections.published, true)).orderBy(...collectionOrder);
  return rows.map((row) => ({ ...row, itemCount: Number(row.itemCount) })).filter((row) => row.itemCount > 0);
}

/** A collection with its published resources in order. Drafts open for staff only. */
export async function getCollection(viewer: LibraryViewer, slug: string): Promise<(CollectionSummary & { items: ResourceCard[] }) | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const [row] = await db.select(collectionColumns).from(resourcesCollections).where(eq(resourcesCollections.slug, slug)).limit(1);
  if (!row || (!row.published && !can(viewer, "resources.manage"))) return null;
  const items = await db
    .select(cardColumns(viewer))
    .from(resourcesCollectionItems)
    .innerJoin(t, eq(t.id, resourcesCollectionItems.itemId))
    .where(and(eq(resourcesCollectionItems.collectionId, row.id), published))
    .orderBy(asc(resourcesCollectionItems.position), asc(t.title));
  return { ...row, itemCount: items.length, items };
}

/** Published collections a resource belongs to. */
export async function listCollectionsWith(itemId: string): Promise<Pick<CollectionSummary, "slug" | "title" | "emoji" | "tone">[]> {
  return db
    .select({ slug: resourcesCollections.slug, title: resourcesCollections.title, emoji: resourcesCollections.emoji, tone: resourcesCollections.tone })
    .from(resourcesCollectionItems)
    .innerJoin(resourcesCollections, eq(resourcesCollections.id, resourcesCollectionItems.collectionId))
    .where(and(eq(resourcesCollectionItems.itemId, itemId), eq(resourcesCollections.published, true)))
    .orderBy(...collectionOrder);
}

// ---------------------------------------------------------------------------------------------
// For other modules
// ---------------------------------------------------------------------------------------------

export type ResourceOption = { id: string; title: string; description: string; kind: ResourceKind; topic: ResourceTopic; href: string };

/** Published resources for a picker (class materials), alphabetical, optionally narrowed by a search. */
export async function listResourceOptions(opts: { q?: string; limit?: number } = {}): Promise<ResourceOption[]> {
  const rows = await db
    .select({ id: t.id, title: t.title, description: t.description, kind: t.kind, topic: t.topic })
    .from(t)
    .where(and(published, searchFilter(opts.q ?? "").where))
    .orderBy(asc(sql`lower(${t.title})`))
    .limit(Math.min(Math.max(opts.limit ?? 200, 1), 500));
  return rows.map((row) => ({ ...row, href: `/resources/${row.id}` }));
}

/** Published links last checked (or, for member links, approved) six months ago or more. */
const dueForCheck = (now: Date) =>
  and(
    published,
    isNotNull(t.url),
    sql`coalesce(${t.verifiedAt}, to_char(${t.publishedAt} at time zone ${CLUB_TZ}, 'YYYY-MM')) <= ${recheckCutoff(clubMonthKey(now))}`,
  );

/** Work waiting in the library, for the admin overview (null for anyone who can't manage it). */
export async function getLibraryAttention(viewer: LibraryViewer, now: Date = new Date()): Promise<{ pending: number; dueForCheck: number } | null> {
  if (!can(viewer, "resources.manage")) return null;
  // The same rule as the review itself: a leader isn't asked to look at what they added.
  const reviewable =
    viewer.role === "admin"
      ? eq(t.status, "pending")
      : and(eq(t.status, "pending"), not(or(sql`${t.authorId} is not distinct from ${viewer.id}`, sql`${t.createdBy} is not distinct from ${viewer.id}`)!));
  const [row] = await db
    .select({
      pending: sql<number>`(count(*) filter (where ${reviewable}))::int`,
      due: sql<number>`(count(*) filter (where ${dueForCheck(now)}))::int`,
    })
    .from(t);
  return { pending: Number(row.pending), dueForCheck: Number(row.due) };
}

// ---------------------------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------------------------

export type StaffResource = Pick<
  ResourceDetail,
  "id" | "kind" | "topic" | "title" | "url" | "featured" | "source" | "status" | "helpfulCount" | "verifiedAt" | "createdAt" | "editedAt"
> & {
  saveCount: number;
  dueForCheck: boolean;
  authorName: string | null;
  canDecide: boolean;
  /** Goes back with an approval or an edit (see `resourceVersion`). */
  version: string;
};

function staffFilter(view: StaffView, now: Date): SQL | undefined {
  if (view === "all") return undefined;
  if (view === "picks") return eq(t.featured, true);
  if (view === "check") return dueForCheck(now);
  return eq(t.status, view);
}

/** The whole library for staff: every status, with counts per view for the current search. */
export async function listForStaff(
  viewer: LibraryViewer,
  params: StaffParams,
  now: Date = new Date(),
): Promise<{ items: StaffResource[]; total: number; page: number; totalPages: number; counts: Record<StaffView, number> }> {
  assertLibrarian(viewer);
  const base = and(
    searchFilter(params.q).where,
    params.topic ? eq(t.topic, params.topic) : undefined,
    params.source ? eq(t.source, params.source) : undefined,
  );
  const tallyOf = (view: StaffView) => sql<number>`(count(*) filter (where ${staffFilter(view, now) ?? sql`true`}))::int`;
  const [row] = await db
    .select({
      published: tallyOf("published"), picks: tallyOf("picks"), pending: tallyOf("pending"), check: tallyOf("check"),
      hidden: tallyOf("hidden"), rejected: tallyOf("rejected"), all: tallyOf("all"),
    })
    .from(t)
    .where(base);
  const counts = Object.fromEntries(STAFF_VIEWS.map((view) => [view, Number(row[view])])) as Record<StaffView, number>;
  const total = counts[params.view];
  const totalPages = pageCount(total, STAFF_PAGE_SIZE);
  const page = clampPage(params.page, totalPages);
  const order =
    params.view === "pending"
      ? [asc(sql`coalesce(${t.editedAt}, ${t.createdAt})`), asc(t.id)]
      : params.view === "check"
        ? [sql`${t.verifiedAt} asc nulls first`, asc(t.title)]
        : params.view === "picks"
          ? [desc(t.featuredAt), ...newestFirst]
          : [desc(sql`coalesce(${t.publishedAt}, ${t.createdAt})`), desc(t.id)];
  const rows = total
    ? await db
        .select({ item: t, authorName: author.name, due: sql<boolean>`coalesce((${dueForCheck(now)}), false)` })
        .from(t)
        .leftJoin(author, eq(author.id, t.authorId))
        .where(and(base, staffFilter(params.view, now)))
        .orderBy(...order)
        .limit(STAFF_PAGE_SIZE)
        .offset((page - 1) * STAFF_PAGE_SIZE)
    : [];
  return {
    items: rows.map(({ item, authorName, due }) => ({
      id: item.id, kind: item.kind, topic: item.topic, title: item.title, url: item.url, featured: item.featured, source: item.source,
      status: item.status, helpfulCount: item.helpfulCount, saveCount: item.saveCount, verifiedAt: item.verifiedAt, createdAt: item.createdAt,
      editedAt: item.editedAt, authorName, dueForCheck: Boolean(due), canDecide: canDecide(viewer, item), version: resourceVersion(item),
    })),
    total, page, totalPages, counts,
  };
}

export type StaffResourceDetail = StaffResource &
  Pick<ResourceDetail, "description" | "audience" | "body" | "flags" | "publishedAt"> & {
    author: Person | null;
    addedBy: string | null;
    reviewedBy: string | null;
    reviewedAt: Date | null;
    editedByName: string | null;
    collections: { id: string; title: string; published: boolean }[];
  };

const adder = alias(user, "resource_adder");
const reviewer = alias(user, "resource_reviewer");
const editor = alias(user, "resource_editor");

export async function getForStaff(viewer: LibraryViewer, id: string, now: Date = new Date()): Promise<StaffResourceDetail | null> {
  assertLibrarian(viewer);
  if (!isResourceId(id)) return null;
  const [[row], collections] = await Promise.all([
    db
      .select({
        item: t,
        due: sql<boolean>`coalesce((${dueForCheck(now)}), false)`,
        author: { id: author.id, username: author.username, displayName: author.name, avatar: author.avatar, role: author.role },
        addedBy: adder.name,
        reviewedBy: reviewer.name,
        editedByName: editor.name,
      })
      .from(t)
      .leftJoin(author, eq(author.id, t.authorId))
      .leftJoin(adder, eq(adder.id, t.createdBy))
      .leftJoin(reviewer, eq(reviewer.id, t.reviewedBy))
      .leftJoin(editor, eq(editor.id, t.editedBy))
      .where(eq(t.id, id))
      .limit(1),
    db
      .select({ id: resourcesCollections.id, title: resourcesCollections.title, published: resourcesCollections.published })
      .from(resourcesCollectionItems)
      .innerJoin(resourcesCollections, eq(resourcesCollections.id, resourcesCollectionItems.collectionId))
      .where(eq(resourcesCollectionItems.itemId, id))
      .orderBy(...collectionOrder),
  ]);
  if (!row) return null;
  const { item } = row;
  return {
    id: item.id, kind: item.kind, topic: item.topic, title: item.title, description: item.description, audience: item.audience, url: item.url,
    body: item.body, featured: item.featured, source: item.source, status: item.status, flags: item.flags, helpfulCount: item.helpfulCount,
    saveCount: item.saveCount, verifiedAt: item.verifiedAt, publishedAt: item.publishedAt, createdAt: item.createdAt, editedAt: item.editedAt,
    reviewedAt: item.reviewedAt, dueForCheck: Boolean(row.due), canDecide: canDecide(viewer, item), version: resourceVersion(item),
    author: row.author ? { ...row.author, avatar: toAvatar(row.author.avatar) } : null,
    authorName: row.author?.displayName ?? null, addedBy: row.addedBy, reviewedBy: row.reviewedBy, editedByName: row.editedByName, collections,
  };
}

export type StaffCollection = CollectionSummary & { source: ResourceSource; totalItems: number };

const staffCollectionColumns = {
  ...collectionColumns,
  source: resourcesCollections.source,
  totalItems: sql<number>`(select count(*)::int from resources_collection_items ci where ci.collection_id = "resources_collections"."id")`,
};

export async function listCollectionsForStaff(viewer: LibraryViewer): Promise<StaffCollection[]> {
  assertLibrarian(viewer);
  const rows = await db.select(staffCollectionColumns).from(resourcesCollections).orderBy(...collectionOrder);
  return rows.map((row) => ({ ...row, itemCount: Number(row.itemCount), totalItems: Number(row.totalItems) }));
}

export type CollectionEntry = Pick<ResourceCard, "id" | "kind" | "topic" | "title" | "url" | "source"> & { status: ContentStatus };

export async function getCollectionForStaff(viewer: LibraryViewer, id: string): Promise<(StaffCollection & { items: CollectionEntry[] }) | null> {
  assertLibrarian(viewer);
  if (!isResourceId(id)) return null;
  const [row] = await db.select(staffCollectionColumns).from(resourcesCollections).where(eq(resourcesCollections.id, id)).limit(1);
  if (!row) return null;
  const items = await db
    .select({ id: t.id, kind: t.kind, topic: t.topic, title: t.title, url: t.url, source: t.source, status: t.status })
    .from(resourcesCollectionItems)
    .innerJoin(t, eq(t.id, resourcesCollectionItems.itemId))
    .where(eq(resourcesCollectionItems.collectionId, id))
    .orderBy(asc(resourcesCollectionItems.position), asc(t.title));
  return { ...row, itemCount: Number(row.itemCount), totalItems: Number(row.totalItems), items };
}

/** Published resources that could be added to a collection. */
export async function listCollectionCandidates(viewer: LibraryViewer, collectionId: string, q: string, limit = 12): Promise<Omit<CollectionEntry, "status">[]> {
  assertLibrarian(viewer);
  const search = searchFilter(q);
  const already = exists(
    db
      .select({ one: sql`1` })
      .from(resourcesCollectionItems)
      .where(and(eq(resourcesCollectionItems.collectionId, collectionId), eq(resourcesCollectionItems.itemId, t.id))),
  );
  return db
    .select({ id: t.id, kind: t.kind, topic: t.topic, title: t.title, url: t.url, source: t.source })
    .from(t)
    .where(and(published, search.where, sql`not ${already}`))
    .orderBy(...(search.rank ? [search.rank] : []), ...newestFirst)
    .limit(limit);
}

