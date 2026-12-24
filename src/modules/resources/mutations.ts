import "server-only";
import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { clubMonthKey } from "@/lib/dates";
import { award, REWARDS } from "@/lib/economy";
import { canView, checkText, screenContent, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { CONTENT_STATUSES, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion } from "@/lib/moderation/version";
import { notifyRoles } from "@/lib/notifications";
import { slugify, urlHost } from "@/lib/text";
import { assertCanDecide, ownerOf, publishesDirectly, requireAccount, requireLibrarian, requirePoster, resourceVersion } from "./access";
import { EDIT_CONFLICT, RESOURCE_LIMITS, RESOURCE_TYPE, type MarkKind } from "./constants";
import { addsLink } from "./links";
import { resourcesCollectionItems, resourcesCollections, resourcesItems, resourcesMarks } from "./schema";
import { normalizeUrl } from "./service";
import {
  collectionIdInputSchema, collectionInputSchema, collectionItemSchema, featureInputSchema, markInputSchema, moveCollectionItemSchema,
  moveCollectionSchema, publishCollectionSchema, resourceIdSchema, resourceInputSchema, urlCheckSchema, type ParsedResource,
} from "./validation";

/**
 * Library write services. Each one validates its input, reloads the acting account inside the transaction,
 * authorizes and locks what it changes. Server Actions in `actions.ts` add rate limits and revalidation.
 */

type Actor = Pick<SessionUser, "id">;
type Item = typeof resourcesItems.$inferSelect;
type Collection = typeof resourcesCollections.$inferSelect;
type Opts = { now?: Date };
/** `expectedVersion`: the `resourceVersion` of what the person had on screen. */
type VersionedOpts = Opts & { expectedVersion?: string };

/** `version` is what the next edit builds on. */
export type SavedResource = { id: string; status: ContentStatus; version: string };
const savedResource = (item: Item): SavedResource => ({ id: item.id, status: item.status, version: resourceVersion(item) });

const unavailable = () => new UserFacingError("That resource isn't available anymore.");
const missingCollection = () => new UserFacingError("That collection isn't available anymore.");

/** The link is already in the library (`existing` when the viewer can open it) or was suggested before. */
export class DuplicateLinkError extends UserFacingError {
  constructor(message: string, readonly existing: { id: string; title: string } | null) {
    super(message);
    this.name = "DuplicateLinkError";
  }
}

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

/** Column values for validated input. */
function contentOf(data: ParsedResource) {
  const url = data.format === "link" ? data.url : null;
  return {
    kind: data.kind,
    topic: data.topic,
    title: data.title,
    description: data.description,
    audience: data.audience,
    url,
    urlKey: url ? normalizeUrl(url) : null,
    body: data.format === "page" ? data.body : "",
  };
}
type Content = ReturnType<typeof contentOf>;

const CONTENT_FIELDS = ["kind", "topic", "title", "description", "audience", "url", "body"] as const satisfies readonly (keyof Content)[];
const changedFields = (item: Item, next: Content) => CONTENT_FIELDS.filter((field) => item[field] !== next[field]);
const wordsOf = (data: Pick<Content, "title" | "description" | "audience" | "body">) =>
  [data.title, data.description, data.audience, data.body].filter(Boolean).join("\n");

async function lockItem(tx: Database, id: string): Promise<Item> {
  const [item] = await tx.select().from(resourcesItems).where(eq(resourcesItems.id, id)).for("update");
  if (!item) throw unavailable();
  return item;
}

/** For edits, on the locked row: the later of two saves is refused, so it can't drop what the first one changed. */
function assertNotEditedSince(expectedVersion: string | undefined, item: Item): void {
  if (expectedVersion !== undefined && expectedVersion !== resourceVersion(item)) throw new UserFacingError(EDIT_CONFLICT);
}

/** A kind explanation for a link that is already here, without giving away what the viewer can't see. */
async function duplicateLink(database: Database, viewer: SessionUser, urlKey: string, exceptId?: string): Promise<DuplicateLinkError | null> {
  const [found] = await database
    .select({ id: resourcesItems.id, title: resourcesItems.title, status: resourcesItems.status, authorId: resourcesItems.authorId })
    .from(resourcesItems)
    .where(and(eq(resourcesItems.urlKey, urlKey), exceptId ? ne(resourcesItems.id, exceptId) : undefined))
    .limit(1);
  if (!found) return null;
  const existing = canView(viewer, found) ? { id: found.id, title: found.title } : null;
  if (found.authorId === viewer.id && found.status !== "published") {
    return new DuplicateLinkError("You already shared this link. You can edit what you wrote about it.", existing);
  }
  if (found.status === "published") return new DuplicateLinkError("Good find! This link is already in the library.", existing);
  return new DuplicateLinkError(
    found.status === "pending"
      ? "Someone already suggested this link. It's waiting for approval."
      : "This link was reviewed before and isn't in the library. Ask a club leader if you think it should be.",
    existing,
  );
}

/** Run a write that can hit the one-row-per-link index; a race with another member gets the same kind message. */
async function withDuplicateCheck<T>(viewer: Actor, urlKey: string | null, exceptId: string | undefined, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (!urlKey || !isUniqueViolation(error, "url_key")) throw error;
    throw (await duplicateLink(db, await requireAccount(viewer), urlKey, exceptId)) ?? error;
  }
}

/** Tell the people who approve resources (never the person who shared it). */
async function notifyReviewers(tx: Database, item: { id: string; title: string; url: string | null }, actor: SessionUser): Promise<void> {
  await notifyRoles(
    rolesWith("content.moderate"),
    {
      type: "resource_submitted",
      title: "A resource is waiting for approval",
      body: `${item.title} · ${item.url ? urlHost(item.url) : "written by a member"}`,
      href: `/resources/${item.id}`,
      emoji: "books",
    },
    { db: tx, exceptUserId: actor.id },
  );
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

/** Is this link new to the library? (The form asks before the member writes a description.) */
export async function checkLink(viewer: Actor, input: unknown): Promise<{ host: string; duplicate: DuplicateLinkError | null }> {
  const data = validated(urlCheckSchema, input);
  const account = await requirePoster(viewer);
  const urlKey = normalizeUrl(data.url);
  return { host: urlHost(data.url), duplicate: urlKey ? await duplicateLink(db, account, urlKey, data.exceptId) : null };
}

/**
 * Share a link or a guide with the club. It always waits for approval, whatever the pre-moderation setting and
 * whoever shares it: a link can lead anywhere.
 */
export async function shareResource(viewer: Actor, input: unknown): Promise<SavedResource> {
  const data = contentOf(validated(resourceInputSchema, input));
  return withDuplicateCheck(viewer, data.urlKey, undefined, () =>
    db.transaction(async (tx) => {
      const actor = await requirePoster(viewer, tx);
      const { flags } = await screenContent(actor, wordsOf(data), { db: tx });
      const duplicate = data.urlKey ? await duplicateLink(tx, actor, data.urlKey) : null;
      if (duplicate) throw duplicate;
      const [item] = await tx
        .insert(resourcesItems)
        .values({ ...data, authorId: actor.id, createdBy: actor.id, source: "member", status: "pending", flags })
        .returning();
      await notifyReviewers(tx, item, actor);
      return savedResource(item);
    }),
  );
}

/** Edit something you shared. Any change goes back to the reviewers and leaves the library until it's approved. */
export async function updateOwnResource(viewer: Actor, id: unknown, input: unknown, opts: VersionedOpts = {}): Promise<SavedResource> {
  const itemId = validated(resourceIdSchema, id);
  const data = contentOf(validated(resourceInputSchema, input));
  const now = opts.now ?? new Date();
  return withDuplicateCheck(viewer, data.urlKey, itemId, () =>
    db.transaction(async (tx) => {
      const actor = await requirePoster(viewer, tx);
      const item = await lockItem(tx, itemId);
      if (item.authorId !== actor.id) throw unavailable();
      const changed = changedFields(item, data);
      if (changed.length === 0) return savedResource(item);
      assertNotEditedSince(opts.expectedVersion, item);
      const duplicate = data.urlKey ? await duplicateLink(tx, actor, data.urlKey, item.id) : null;
      if (duplicate) throw duplicate;
      const { flags } = await screenContent(actor, wordsOf(data), { db: tx });
      const [updated] = await tx
        .update(resourcesItems)
        .set({
          ...data,
          flags,
          status: "pending",
          featured: false,
          featuredAt: null,
          createdBy: actor.id,
          verifiedAt: changed.includes("url") ? null : item.verifiedAt,
          reviewedBy: null,
          reviewedAt: null,
          editedBy: actor.id,
          editedAt: now,
          updatedAt: now,
        })
        .where(eq(resourcesItems.id, item.id))
        .returning();
      if (item.status !== "pending") await notifyReviewers(tx, updated, actor);
      return savedResource(updated);
    }),
  );
}

/**
 * Take your own resource down (also while posting is paused). Staff can delete a club pick they added only
 * until it is approved; after that it is archived instead.
 */
export async function deleteOwnResource(viewer: Actor, id: unknown): Promise<void> {
  const itemId = validated(resourceIdSchema, id);
  await db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const item = await lockItem(tx, itemId);
    const ownPick = item.source === "staff" && item.createdBy === actor.id && !item.publishedAt;
    if (item.authorId !== actor.id && !ownPick) throw unavailable();
    await tx.delete(resourcesItems).where(eq(resourcesItems.id, item.id));
    await audit(
      actor.id,
      "resource.deleted",
      { targetType: RESOURCE_TYPE, targetId: item.id, meta: { title: item.title, status: item.status, source: item.source } },
      { db: tx },
    );
  });
}

export type MarkResult = { active: boolean; helpfulCount: number; saveCount: number };

/**
 * Set (not toggle) a "Save" or "Helpful" mark, so double clicks and retries are harmless. The resource row is
 * locked while the marks are recounted, so the counts stay exact when many people click at once.
 */
export async function setMark(viewer: Actor, input: unknown): Promise<MarkResult> {
  const data = validated(markInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = data.kind === "helpful" ? await requirePoster(viewer, tx) : await requireAccount(viewer, tx);
    const item = await lockItem(tx, data.itemId);
    // Unsaving always works, even after the resource left the library.
    if (item.status !== "published" && data.active) throw unavailable();
    if (data.kind === "helpful" && ownerOf(item) === actor.id) {
      throw new UserFacingError("You can't mark your own resource as helpful, but thank you for sharing it!");
    }
    if (data.active) {
      await tx.insert(resourcesMarks).values({ itemId: item.id, userId: actor.id, kind: data.kind }).onConflictDoNothing();
    } else {
      await tx
        .delete(resourcesMarks)
        .where(and(eq(resourcesMarks.itemId, item.id), eq(resourcesMarks.userId, actor.id), eq(resourcesMarks.kind, data.kind)));
    }
    const marks = (kind: MarkKind) =>
      sql<number>`(select count(*)::int from resources_marks m where m.item_id = ${item.id} and m.kind = ${kind})`;
    const [counts] = await tx
      .update(resourcesItems)
      .set({ helpfulCount: marks("helpful"), saveCount: marks("save") })
      .where(eq(resourcesItems.id, item.id))
      .returning({ helpfulCount: resourcesItems.helpfulCount, saveCount: resourcesItems.saveCount });
    return { active: data.active, ...counts };
  });
}

// ---------------------------------------------------------------------------------------------
// Review (called by the shared moderation queue)
// ---------------------------------------------------------------------------------------------

/**
 * `ModerationSource.setStatus`: only updates this table; `setContentStatus()` adds the audit entry and the
 * author's notification. The first approval of something a member shared earns `resource_shared` and the badge, once.
 */
export async function setResourceStatus(id: string, status: ContentStatus, actorId: string, opts: VersionedOpts = {}): Promise<void> {
  const itemId = validated(resourceIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  const now = opts.now ?? new Date();
  await db.transaction(async (tx) => {
    const actor = await requireLibrarian({ id: actorId }, tx);
    const item = await lockItem(tx, itemId);
    assertCanDecide(actor, item, "review");
    assertSameVersion(opts.expectedVersion, resourceVersion(item));
    const firstApproval = status === "published" && !item.publishedAt;
    await tx
      .update(resourcesItems)
      .set({
        status,
        reviewedBy: actor.id,
        reviewedAt: now,
        updatedAt: now,
        ...(firstApproval ? { publishedAt: now } : {}),
        ...(status === "published" ? {} : { featured: false, featuredAt: null }),
      })
      .where(eq(resourcesItems.id, item.id));
    if (firstApproval && item.authorId) {
      await award(item.authorId, REWARDS.resource_shared, "resource_shared", {
        db: tx, now, refType: RESOURCE_TYPE, refId: item.id, once: true,
      });
      await awardBadge(item.authorId, "resource-sharer", { db: tx });
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: club picks
// ---------------------------------------------------------------------------------------------

/** Staff text is read by every member: no flagged language and no personal contact details. */
function assertCleanText(label: string, value: string): void {
  if (!value.trim()) return;
  const flags = checkText(value).flags.filter((flag) => flag !== "address");
  if (flags.includes("profanity")) throw new UserFacingError(`Please reword the ${label}. Our filter flagged some of its language.`);
  if (flags.length > 0) {
    const kinds = flags.map((flag) => TEXT_FLAG_LABELS[flag].toLowerCase()).join(", ");
    throw new UserFacingError(`Please remove personal contact details (${kinds}) from the ${label}. Every member can read it.`);
  }
}

/**
 * Add a club pick, or edit any resource (`id`). The advisor's changes apply right away. When a student leader
 * adds a pick, replaces a link or edits something of their own, it waits for another leader or the advisor.
 */
export async function saveClubResource(viewer: Actor, id: unknown, input: unknown, opts: VersionedOpts = {}): Promise<SavedResource & { created: boolean }> {
  const itemId = id === null || id === undefined ? null : validated(resourceIdSchema, id);
  const data = contentOf(validated(resourceInputSchema, input));
  const now = opts.now ?? new Date();
  assertCleanText("title", data.title);
  assertCleanText("description", data.description);
  assertCleanText("audience", data.audience);
  assertCleanText("text", data.body);

  return withDuplicateCheck(viewer, data.urlKey, itemId ?? undefined, () =>
    db.transaction(async (tx) => {
      const actor = await requireLibrarian(viewer, tx, { writesText: true });
      const trusted = publishesDirectly(actor);
      const existing = itemId ? await lockItem(tx, itemId) : null;
      const changed = existing ? changedFields(existing, data) : [];
      if (existing) {
        if (changed.length === 0) return { ...savedResource(existing), created: false };
        assertNotEditedSince(opts.expectedVersion, existing);
      }
      const duplicate = data.urlKey ? await duplicateLink(tx, actor, data.urlKey, existing?.id) : null;
      if (duplicate) throw duplicate;

      if (!existing) {
        const [item] = await tx
          .insert(resourcesItems)
          .values({
            ...data,
            createdBy: actor.id,
            source: "staff",
            status: trusted ? "published" : "pending",
            verifiedAt: data.url ? clubMonthKey(now) : null,
            createdAt: now,
            updatedAt: now,
            ...(trusted ? { publishedAt: now, reviewedBy: actor.id, reviewedAt: now } : {}),
          })
          .returning();
        if (!trusted) await notifyReviewers(tx, item, actor);
        await audit(
          actor.id,
          "resource.created",
          { targetType: RESOURCE_TYPE, targetId: item.id, meta: { title: item.title, url: item.url, status: item.status } },
          { db: tx },
        );
        return { ...savedResource(item), created: true };
      }

      const newLink = changed.includes("url") || addsLink(existing.body, data.body);
      const own = existing.authorId === actor.id || existing.createdBy === actor.id;
      const needsReview = !trusted && (own || newLink);
      const status: ContentStatus = needsReview ? "pending" : existing.status;
      const [item] = await tx
        .update(resourcesItems)
        .set({
          ...data,
          flags: checkText(wordsOf(data)).flags,
          status,
          ...(status === "published" ? {} : { featured: false, featuredAt: null }),
          ...(newLink ? { createdBy: actor.id } : {}),
          ...(changed.includes("url") ? { verifiedAt: data.url ? clubMonthKey(now) : null } : {}),
          ...(needsReview ? { reviewedBy: null, reviewedAt: null } : {}),
          editedBy: actor.id,
          editedAt: now,
          updatedAt: now,
        })
        .where(eq(resourcesItems.id, existing.id))
        .returning();
      if (needsReview && existing.status !== "pending") await notifyReviewers(tx, item, actor);
      await audit(
        actor.id,
        "resource.updated",
        {
          targetType: RESOURCE_TYPE,
          targetId: item.id,
          meta: { title: item.title, changed, status, ...(changed.includes("url") ? { fromUrl: existing.url, toUrl: item.url } : {}) },
        },
        { db: tx },
      );
      return { ...savedResource(item), created: false };
    }),
  );
}

/** Mark or unmark a staff pick. Only published resources, and leaders never feature something they added. */
export async function setFeatured(viewer: Actor, input: unknown, opts: Opts = {}): Promise<{ id: string; featured: boolean }> {
  const data = validated(featureInputSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    const item = await lockItem(tx, data.id);
    if (data.featured) {
      assertCanDecide(actor, item, "feature");
      if (item.status !== "published") throw new UserFacingError("Only resources in the library can be staff picks. Approve it first.");
    }
    if (item.featured !== data.featured) {
      await tx
        .update(resourcesItems)
        .set({ featured: data.featured, featuredAt: data.featured ? now : null, updatedAt: now })
        .where(eq(resourcesItems.id, item.id));
      await audit(
        actor.id,
        data.featured ? "resource.featured" : "resource.unfeatured",
        { targetType: RESOURCE_TYPE, targetId: item.id, meta: { title: item.title } },
        { db: tx },
      );
    }
    return { id: item.id, featured: data.featured };
  });
}

/** Record that someone on staff opened the link this month and it still belongs here. */
export async function markChecked(viewer: Actor, id: unknown, opts: Opts = {}): Promise<{ id: string; verifiedAt: string }> {
  const itemId = validated(resourceIdSchema, id);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    const item = await lockItem(tx, itemId);
    if (!item.url) throw new UserFacingError("Only links need checking.");
    const verifiedAt = clubMonthKey(now);
    if (item.verifiedAt !== verifiedAt) {
      await tx.update(resourcesItems).set({ verifiedAt, updatedAt: now }).where(eq(resourcesItems.id, item.id));
      await audit(actor.id, "resource.checked", { targetType: RESOURCE_TYPE, targetId: item.id, meta: { title: item.title, verifiedAt } }, { db: tx });
    }
    return { id: item.id, verifiedAt };
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: collections
// ---------------------------------------------------------------------------------------------

const COLLECTION_TYPE = "resource_collection";

async function lockCollection(tx: Database, id: string): Promise<Collection> {
  const [collection] = await tx.select().from(resourcesCollections).where(eq(resourcesCollections.id, id)).for("update");
  if (!collection) throw missingCollection();
  return collection;
}

/** Serialize changes to the order (and slugs) of the whole list. */
async function lockCollectionList(tx: Database): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('resources_collections'))`);
}

async function uniqueCollectionSlug(tx: Database, title: string): Promise<string> {
  const base = slugify(title, "collection").slice(0, 52).replace(/-+$/, "");
  const taken = new Set((await tx.select({ slug: resourcesCollections.slug }).from(resourcesCollections)).map((row) => row.slug));
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken.has(slug)) return slug;
  }
}

/** Create a collection (as a draft) or edit its title, description and look. The address never changes. */
export async function saveCollection(viewer: Actor, input: unknown, opts: Opts = {}): Promise<{ id: string; slug: string; created: boolean }> {
  const { id, ...data } = validated(collectionInputSchema, input);
  const now = opts.now ?? new Date();
  assertCleanText("title", data.title);
  assertCleanText("description", data.description);
  return db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx, { writesText: true });
    if (id) {
      const collection = await lockCollection(tx, id);
      if ((["title", "description", "emoji", "tone"] as const).every((field) => collection[field] === data[field])) {
        return { id: collection.id, slug: collection.slug, created: false };
      }
      await tx
        .update(resourcesCollections)
        .set({ ...data, editedBy: actor.id, editedAt: now, updatedAt: now })
        .where(eq(resourcesCollections.id, collection.id));
      await audit(actor.id, "resource.collection_updated", { targetType: COLLECTION_TYPE, targetId: collection.id, meta: { title: data.title } }, { db: tx });
      return { id: collection.id, slug: collection.slug, created: false };
    }
    await lockCollectionList(tx);
    const slug = await uniqueCollectionSlug(tx, data.title);
    const [last] = await tx.select({ position: sql<number>`coalesce(max(${resourcesCollections.position}), -1)::int` }).from(resourcesCollections);
    const [created] = await tx
      .insert(resourcesCollections)
      .values({ ...data, slug, position: Number(last.position) + 1, source: "staff", createdBy: actor.id, createdAt: now, updatedAt: now })
      .returning({ id: resourcesCollections.id });
    await audit(actor.id, "resource.collection_created", { targetType: COLLECTION_TYPE, targetId: created.id, meta: { title: data.title } }, { db: tx });
    return { id: created.id, slug, created: true };
  });
}

/** Show a collection to members, or take it back to a draft. It needs at least one published resource. */
export async function setCollectionPublished(viewer: Actor, input: unknown, opts: Opts = {}): Promise<{ id: string; published: boolean }> {
  const data = validated(publishCollectionSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    const collection = await lockCollection(tx, data.id);
    if (data.published) {
      const [{ visible }] = await tx
        .select({ visible: count() })
        .from(resourcesCollectionItems)
        .innerJoin(resourcesItems, eq(resourcesItems.id, resourcesCollectionItems.itemId))
        .where(and(eq(resourcesCollectionItems.collectionId, collection.id), eq(resourcesItems.status, "published")));
      if (Number(visible) === 0) throw new UserFacingError("Add at least one resource before you publish this collection.");
    }
    if (collection.published !== data.published) {
      await tx.update(resourcesCollections).set({ published: data.published, updatedAt: now }).where(eq(resourcesCollections.id, collection.id));
      await audit(
        actor.id,
        data.published ? "resource.collection_published" : "resource.collection_unpublished",
        { targetType: COLLECTION_TYPE, targetId: collection.id, meta: { title: collection.title } },
        { db: tx },
      );
    }
    return { id: collection.id, published: data.published };
  });
}

/** Swap an entry with its neighbor and renumber; null when it is already at that end (or not in the list). */
function reordered<T>(rows: readonly T[], index: number, direction: "up" | "down"): T[] | null {
  const other = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || other < 0 || other >= rows.length) return null;
  const next = [...rows];
  [next[index], next[other]] = [next[other], next[index]];
  return next;
}

export async function moveCollection(viewer: Actor, input: unknown): Promise<void> {
  const data = validated(moveCollectionSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    await lockCollectionList(tx);
    const rows = await tx
      .select({ id: resourcesCollections.id, title: resourcesCollections.title })
      .from(resourcesCollections)
      .orderBy(asc(resourcesCollections.position), asc(resourcesCollections.title));
    const index = rows.findIndex((row) => row.id === data.id);
    if (index === -1) throw missingCollection();
    const next = reordered(rows, index, data.direction);
    if (!next) return;
    for (const [position, row] of next.entries()) {
      await tx.update(resourcesCollections).set({ position }).where(eq(resourcesCollections.id, row.id));
    }
    await audit(
      actor.id,
      "resource.collections_reordered",
      { targetType: COLLECTION_TYPE, targetId: data.id, meta: { title: rows[index].title, direction: data.direction } },
      { db: tx },
    );
  });
}

/** Delete a collection staff created (its resources stay). Collections that come with the site are unpublished instead. */
export async function deleteCollection(viewer: Actor, id: unknown): Promise<void> {
  const collectionId = validated(collectionIdInputSchema, id);
  await db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    const collection = await lockCollection(tx, collectionId);
    if (collection.source === "content") {
      throw new UserFacingError("This collection comes with the site. Unpublish it if members shouldn't see it.");
    }
    await tx.delete(resourcesCollections).where(eq(resourcesCollections.id, collection.id));
    await audit(actor.id, "resource.collection_deleted", { targetType: COLLECTION_TYPE, targetId: collection.id, meta: { title: collection.title } }, { db: tx });
  });
}

async function collectionRows(tx: Database, collectionId: string) {
  return tx
    .select({ itemId: resourcesCollectionItems.itemId, title: resourcesItems.title })
    .from(resourcesCollectionItems)
    .innerJoin(resourcesItems, eq(resourcesItems.id, resourcesCollectionItems.itemId))
    .where(eq(resourcesCollectionItems.collectionId, collectionId))
    .orderBy(asc(resourcesCollectionItems.position), asc(resourcesItems.title));
}

/** Change a collection's list under a lock on the collection; `change` returns what happened (null = nothing to do). */
async function changeCollectionItems(
  viewer: Actor,
  collectionId: string,
  now: Date,
  change: (tx: Database, collection: Collection, rows: Awaited<ReturnType<typeof collectionRows>>) => Promise<Record<string, unknown> | null>,
): Promise<void> {
  await db.transaction(async (tx) => {
    const actor = await requireLibrarian(viewer, tx);
    const collection = await lockCollection(tx, collectionId);
    const meta = await change(tx, collection, await collectionRows(tx, collection.id));
    if (!meta) return;
    await tx
      .update(resourcesCollections)
      .set({ editedBy: actor.id, editedAt: now, updatedAt: now })
      .where(eq(resourcesCollections.id, collection.id));
    await audit(
      actor.id,
      "resource.collection_items_changed",
      { targetType: COLLECTION_TYPE, targetId: collection.id, meta: { title: collection.title, ...meta } },
      { db: tx },
    );
  });
}

/** Add a published resource to the end of a collection. */
export async function addToCollection(viewer: Actor, input: unknown, opts: Opts = {}): Promise<void> {
  const data = validated(collectionItemSchema, input);
  await changeCollectionItems(viewer, data.collectionId, opts.now ?? new Date(), async (tx, collection, rows) => {
    if (rows.some((row) => row.itemId === data.itemId)) return null;
    if (rows.length >= RESOURCE_LIMITS.collectionItems) {
      throw new UserFacingError(`A collection holds up to ${RESOURCE_LIMITS.collectionItems} resources. Remove one first.`);
    }
    const [item] = await tx
      .select({ title: resourcesItems.title, status: resourcesItems.status })
      .from(resourcesItems)
      .where(eq(resourcesItems.id, data.itemId))
      .for("share");
    if (!item) throw unavailable();
    if (item.status !== "published") throw new UserFacingError("Only resources in the library can go into a collection. Approve it first.");
    for (const [position, row] of rows.entries()) {
      await tx
        .update(resourcesCollectionItems)
        .set({ position })
        .where(and(eq(resourcesCollectionItems.collectionId, collection.id), eq(resourcesCollectionItems.itemId, row.itemId)));
    }
    await tx.insert(resourcesCollectionItems).values({ collectionId: collection.id, itemId: data.itemId, position: rows.length });
    return { added: item.title };
  });
}

export async function removeFromCollection(viewer: Actor, input: unknown, opts: Opts = {}): Promise<void> {
  const data = validated(collectionItemSchema, input);
  await changeCollectionItems(viewer, data.collectionId, opts.now ?? new Date(), async (tx, collection, rows) => {
    const row = rows.find((candidate) => candidate.itemId === data.itemId);
    if (!row) return null;
    await tx
      .delete(resourcesCollectionItems)
      .where(and(eq(resourcesCollectionItems.collectionId, collection.id), eq(resourcesCollectionItems.itemId, data.itemId)));
    return { removed: row.title };
  });
}

export async function moveCollectionItem(viewer: Actor, input: unknown, opts: Opts = {}): Promise<void> {
  const data = validated(moveCollectionItemSchema, input);
  await changeCollectionItems(viewer, data.collectionId, opts.now ?? new Date(), async (tx, collection, rows) => {
    const index = rows.findIndex((row) => row.itemId === data.itemId);
    const next = reordered(rows, index, data.direction);
    if (!next) return null;
    for (const [position, row] of next.entries()) {
      await tx
        .update(resourcesCollectionItems)
        .set({ position })
        .where(and(eq(resourcesCollectionItems.collectionId, collection.id), eq(resourcesCollectionItems.itemId, row.itemId)));
    }
    return { moved: rows[index].title, direction: data.direction };
  });
}
