// Library seed (all environments): the starter library in content/resources (library.json + pages/*.md), upserted
// by key without touching anything staff changed. Development also gets two resources shared by member_demo.
import "server-only";
import { and, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import type { SeedContext } from "@/lib/seed/types";
import { RESOURCE_TYPE } from "./constants";
import { loadLibraryContent, type LibraryCollection, type LibraryEntry } from "./content";
import { resourcesCollectionItems, resourcesCollections, resourcesItems, resourcesMarks } from "./schema";
import { normalizeUrl } from "./service";

const t = resourcesItems;
const c = resourcesCollections;

const CONTENT_COLUMNS = ["kind", "topic", "title", "description", "audience", "url", "urlKey", "body"] as const;

/** The later of two link checks, so "Mark as checked" on the site stays. A new address only has the file's check. */
function lastCheck(row: Pick<typeof t.$inferSelect, "url" | "verifiedAt">, entry: Pick<LibraryEntry, "url" | "verifiedAt">): string | null {
  if (row.url !== entry.url) return entry.verifiedAt;
  return (row.verifiedAt ?? "") > (entry.verifiedAt ?? "") ? row.verifiedAt : entry.verifiedAt;
}

export type SyncResult = { added: number; updated: number; archived: number; skipped: string[] };

/**
 * Upsert the starter resources. A row follows the file until someone on staff edits it (`edited_at`) or decides
 * about it (`reviewed_at`). `featured` applies when a resource is first added; after that it belongs to staff.
 * Resources that left the file are archived. A link a member already shared is left to that member's entry.
 */
export async function syncResources(
  db: Database,
  entries: readonly LibraryEntry[],
  now: Date = new Date(),
): Promise<SyncResult & { ids: Map<string, string> }> {
  const keys = entries.map((entry) => entry.key);
  const links = entries.map((entry) => entry.urlKey).filter((key): key is string => key !== null);
  const rows = await db
    .select()
    .from(t)
    .where(or(eq(t.source, "content"), links.length ? inArray(t.urlKey, links) : undefined));
  const byKey = new Map(rows.flatMap((row) => (row.seedKey ? [[row.seedKey, row] as const] : [])));
  const byLink = new Map(rows.flatMap((row) => (row.urlKey ? [[row.urlKey, row] as const] : [])));
  const result = { added: 0, updated: 0, archived: 0, skipped: [] as string[], ids: new Map<string, string>() };

  // The first entry in the file gets the newest date, so a fresh library lists in the file's order.
  for (const [index, entry] of entries.entries()) {
    const { key, featured, ...content } = entry;
    const existing = byKey.get(key);
    const holder = entry.urlKey ? byLink.get(entry.urlKey) : undefined;
    if (holder && holder.id !== existing?.id) {
      result.skipped.push(key);
      if (holder.status === "published") result.ids.set(key, holder.id);
      continue;
    }
    if (!existing) {
      const publishedAt = new Date(now.getTime() - index * 1000);
      const [created] = await db
        .insert(t)
        .values({
          ...content, seedKey: key, source: "content", status: "published", featured, featuredAt: featured ? publishedAt : null,
          publishedAt, createdAt: publishedAt, updatedAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: t.id });
      if (!created) {
        result.skipped.push(key);
        continue;
      }
      result.ids.set(key, created.id);
      result.added++;
      continue;
    }
    result.ids.set(key, existing.id);
    const verifiedAt = lastCheck(existing, entry);
    const stale = verifiedAt !== existing.verifiedAt || CONTENT_COLUMNS.some((column) => existing[column] !== content[column]);
    // Archived by an earlier seed (nobody on staff decided that): it is back in the file, so show it again.
    const restore = existing.status === "hidden" && !existing.reviewedAt;
    if (!existing.editedAt && (stale || restore)) {
      await db
        .update(t)
        .set({ ...content, verifiedAt, ...(restore ? { status: "published" as const } : {}), updatedAt: now })
        .where(and(eq(t.id, existing.id), isNull(t.editedAt)));
      result.updated++;
    }
  }

  const archived = await db
    .update(t)
    .set({ status: "hidden", featured: false, featuredAt: null, updatedAt: now })
    .where(
      and(eq(t.source, "content"), eq(t.status, "published"), isNull(t.editedAt), isNull(t.reviewedAt), keys.length ? notInArray(t.seedKey, keys) : undefined),
    )
    .returning({ id: t.id });
  result.archived = archived.length;
  return result;
}

/** Upsert the starter collections; one that staff edited (its text or its list) is left alone. */
export async function syncCollections(
  db: Database,
  collections: readonly LibraryCollection[],
  ids: ReadonlyMap<string, string>,
  now: Date = new Date(),
): Promise<{ added: number; updated: number }> {
  let added = 0;
  let updated = 0;
  for (const [position, { slug, items, ...fields }] of collections.entries()) {
    const wanted = items.flatMap((key) => ids.get(key) ?? []);
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(c)
        .values({ slug, ...fields, position, published: true, source: "content", createdAt: now, updatedAt: now })
        .onConflictDoNothing({ target: c.slug })
        .returning({ id: c.id });
      const [collection] = await tx.select().from(c).where(eq(c.slug, slug)).for("update");
      if (!created && (collection.source !== "content" || collection.editedAt)) return;
      const current = await tx
        .select({ itemId: resourcesCollectionItems.itemId })
        .from(resourcesCollectionItems)
        .where(eq(resourcesCollectionItems.collectionId, collection.id))
        .orderBy(resourcesCollectionItems.position);
      const sameText = (Object.keys(fields) as (keyof typeof fields)[]).every((field) => collection[field] === fields[field]);
      const sameItems = current.length === wanted.length && current.every((row, index) => row.itemId === wanted[index]);
      if (sameText && sameItems) return;
      if (!sameText) await tx.update(c).set({ ...fields, updatedAt: now }).where(eq(c.id, collection.id));
      if (!sameItems) {
        await tx.delete(resourcesCollectionItems).where(eq(resourcesCollectionItems.collectionId, collection.id));
        if (wanted.length) {
          await tx.insert(resourcesCollectionItems).values(wanted.map((itemId, index) => ({ collectionId: collection.id, itemId, position: index })));
        }
      }
      if (created) added++;
      else updated++;
    });
  }
  return { added, updated };
}

/** Deleting an account removes its marks without touching the counts, so every run recounts what drifted. */
export async function healMarkCounts(db: Database): Promise<number> {
  const result = (await db.execute(sql`
    update resources_items i
    set helpful_count = m.helpful, save_count = m.saves
    from (
      select r.id, (count(k.kind) filter (where k.kind = 'helpful'))::int as helpful, (count(k.kind) filter (where k.kind = 'save'))::int as saves
      from resources_items r left join resources_marks k on k.item_id = r.id
      group by r.id
    ) m
    where m.id = i.id and (i.helpful_count <> m.helpful or i.save_count <> m.saves)
    returning i.id
  `)) as unknown as { rows?: unknown[] };
  return result.rows?.length ?? 0;
}

const DEMO_SHARED = {
  id: "7c1d5b0e-2f4a-4c3b-9a6d-5e8f7a6b5c41",
  kind: "article",
  topic: "speaking",
  title: "Speeches: writing for people who can only listen",
  description: "A handout from the UNC Writing Center on what changes when your audience hears your words once and can't reread them.",
  audience: "Anyone turning an essay into a talk",
  url: "https://writingcenter.unc.edu/tips-and-tools/speeches/",
} as const;

const DEMO_PENDING = {
  id: "3e9a4f6c-8b7d-4e2f-8c1a-0d9b8a7c6e52",
  kind: "article",
  topic: "civics",
  title: "How laws are made (USAGov)",
  description: "The short official version of how a bill gets through Congress, with the differences between the House and the Senate.",
  audience: "Good for a quick review before the government quiz",
  url: "https://www.usa.gov/how-laws-are-made",
} as const;

/** Development only: one approved and one waiting resource from member_demo, and a few marks. */
async function seedDemo(db: Database, demo: { memberId: string; leaderId?: string }, adminId: string): Promise<number> {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const shared = new Date(now - 6 * day);
  const approved = new Date(now - 5 * day);
  const waiting = new Date(now - 5 * 60 * 60 * 1000);
  const common = { authorId: demo.memberId, createdBy: demo.memberId, source: "member" as const };
  const created = await db
    .insert(t)
    .values([
      {
        ...DEMO_SHARED, ...common, urlKey: normalizeUrl(DEMO_SHARED.url), status: "published",
        publishedAt: approved, reviewedBy: adminId, reviewedAt: approved, createdAt: shared, updatedAt: approved,
      },
      { ...DEMO_PENDING, ...common, urlKey: normalizeUrl(DEMO_PENDING.url), status: "pending", createdAt: waiting, updatedAt: waiting },
    ])
    .onConflictDoNothing()
    .returning({ id: t.id });
  if (!created.some((row) => row.id === DEMO_SHARED.id)) return created.length;
  await award(demo.memberId, REWARDS.resource_shared, "resource_shared", { db, refType: RESOURCE_TYPE, refId: DEMO_SHARED.id, once: true });
  await awardBadge(demo.memberId, "resource-sharer", { db });
  const picks = await db.select({ id: t.id }).from(t).where(and(eq(t.source, "content"), eq(t.featured, true))).orderBy(sql`${t.publishedAt} desc`).limit(2);
  const marks = [
    ...picks.map((row) => ({ itemId: row.id, userId: demo.memberId, kind: "save" as const })),
    ...(demo.leaderId ? [DEMO_SHARED.id, ...picks.slice(0, 1).map((row) => row.id)].map((itemId) => ({ itemId, userId: demo.leaderId!, kind: "helpful" as const })) : []),
  ];
  if (marks.length) await db.insert(resourcesMarks).values(marks).onConflictDoNothing();
  return created.length;
}

export async function seed({ db, env, adminId, demo, log }: SeedContext): Promise<void> {
  const library = loadLibraryContent();
  const resources = await syncResources(db, library.resources);
  const collections = await syncCollections(db, library.collections, resources.ids);
  log(
    `${library.resources.length} library resources checked; ${resources.added} added, ${resources.updated} updated, ${resources.archived} archived. ` +
      `${library.collections.length} collections; ${collections.added} added, ${collections.updated} updated. Staff edits preserved.`,
  );
  if (resources.skipped.length) log(`Already shared by someone, so not added again: ${resources.skipped.join(", ")}.`);
  if (env === "development" && demo.memberId) {
    const created = await seedDemo(db, { memberId: demo.memberId, leaderId: demo.leaderId }, adminId);
    if (created) log(`${created} demo resource(s) shared by member_demo.`);
  }
  const healed = await healMarkCounts(db);
  if (healed) log(`Recounted marks on ${healed} resource(s).`);
}
