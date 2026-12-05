import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { inventory } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { getItemDef, type ItemDef, type ItemKind } from "./catalog";

export { ITEMS, ITEM_LIST, ITEM_KIND_LABELS, getItemDef, isItemId, type ItemDef, type ItemKind } from "./catalog";

export type InventoryEntry = { item: ItemDef; qty: number };

type DbOpts = { db?: Database };

function requireItem(itemId: string): ItemDef {
  const item = getItemDef(itemId);
  if (!item) throw new Error(`Unknown item "${itemId}" — add it to the item catalog first`);
  return item;
}

function requireQty(qty: number): number {
  if (!Number.isInteger(qty) || qty <= 0) throw new Error(`Item quantity must be a positive integer (got ${qty})`);
  return qty;
}

/** Add `qty` of an item to a user's inventory. Returns the new quantity. */
export async function addItems(userId: string, itemId: string, qty: number, opts: DbOpts = {}): Promise<number> {
  requireItem(itemId);
  const amount = requireQty(qty);
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .insert(inventory)
    .values({ userId, itemId, qty: amount })
    .onConflictDoUpdate({
      target: [inventory.userId, inventory.itemId],
      set: { qty: sql`${inventory.qty} + ${amount}`, updatedAt: new Date() },
    })
    .returning({ qty: inventory.qty });
  return row.qty;
}

/**
 * Remove `qty` of an item. Throws `UserFacingError` (and changes nothing) if the user has fewer.
 * Returns the remaining quantity.
 */
export async function removeItems(userId: string, itemId: string, qty: number, opts: DbOpts = {}): Promise<number> {
  return (await removeManyItems(userId, { [itemId]: qty }, opts))[itemId] ?? 0;
}

/**
 * Remove several items at once (e.g. a recipe's ingredients) — all or nothing. Throws a
 * `UserFacingError` listing what's missing. Returns the remaining quantity of each item.
 */
export async function removeManyItems(
  userId: string,
  items: Readonly<Record<string, number>>,
  opts: DbOpts = {},
): Promise<Record<string, number>> {
  const wanted = Object.entries(items).map(([itemId, qty]) => ({ item: requireItem(itemId), qty: requireQty(qty) }));
  if (wanted.length === 0) return {};
  const database = opts.db ?? defaultDb;
  return database.transaction(async (tx) => {
    const rows = await tx
      .select({ itemId: inventory.itemId, qty: inventory.qty })
      .from(inventory)
      .where(and(eq(inventory.userId, userId), inArray(inventory.itemId, wanted.map((w) => w.item.id))))
      .for("update");
    const have = new Map(rows.map((row) => [row.itemId, row.qty]));
    const missing = wanted.filter((w) => (have.get(w.item.id) ?? 0) < w.qty);
    if (missing.length) {
      const list = missing.map((w) => `${w.qty} × ${w.item.name} (you have ${have.get(w.item.id) ?? 0})`).join(", ");
      throw new UserFacingError(`You need ${list}.`);
    }
    const remaining: Record<string, number> = {};
    for (const w of wanted) {
      const left = (have.get(w.item.id) ?? 0) - w.qty;
      remaining[w.item.id] = left;
      if (left === 0) {
        await tx.delete(inventory).where(and(eq(inventory.userId, userId), eq(inventory.itemId, w.item.id)));
      } else {
        await tx
          .update(inventory)
          .set({ qty: left, updatedAt: new Date() })
          .where(and(eq(inventory.userId, userId), eq(inventory.itemId, w.item.id)));
      }
    }
    return remaining;
  });
}

/** How many of one item a user has (0 if none). */
export async function getItemQty(userId: string, itemId: string, opts: DbOpts = {}): Promise<number> {
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({ qty: inventory.qty })
    .from(inventory)
    .where(and(eq(inventory.userId, userId), eq(inventory.itemId, itemId)))
    .limit(1);
  return row?.qty ?? 0;
}

const KIND_ORDER: Record<ItemKind, number> = { seed: 0, crop: 1, ingredient: 2, dish: 3 };

/** A user's inventory (optionally one kind), sorted by kind then name. Unknown/retired ids are skipped. */
export async function getInventory(userId: string, opts: DbOpts & { kind?: ItemKind } = {}): Promise<InventoryEntry[]> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ itemId: inventory.itemId, qty: inventory.qty })
    .from(inventory)
    .where(and(eq(inventory.userId, userId), sql`${inventory.qty} > 0`));
  return rows
    .flatMap((row) => {
      const item = getItemDef(row.itemId);
      return item && (!opts.kind || item.kind === opts.kind) ? [{ item, qty: row.qty }] : [];
    })
    .sort((a, b) => KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.item.name.localeCompare(b.item.name));
}
