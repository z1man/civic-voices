/**
 * Item catalog shared by the farm and kitchen (and any future shop). Client-safe.
 *
 * Items are defined by their owning modules and merged here:
 * - `src/modules/farm/items.ts`    → seeds and crops (`FARM_ITEMS`, details in `FARM_CROPS`)
 * - `src/modules/kitchen/items.ts` → pantry ingredients and dishes (`KITCHEN_ITEMS`, details in
 *   `KITCHEN_PANTRY` / `KITCHEN_RECIPES`)
 *
 * Item ids are global and stable (they are stored in `inventory.item_id`) — never rename one.
 * Server helpers (add/remove/inventory) live in `@/lib/items`.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import { FARM_ITEMS } from "@/modules/farm/items";
import { KITCHEN_ITEMS } from "@/modules/kitchen/items";

export type ItemKind = "seed" | "crop" | "ingredient" | "dish";

export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  seed: "Seeds",
  crop: "Harvest",
  ingredient: "Pantry",
  dish: "Dishes",
};

export type ItemDef = {
  /** Global, stable id, e.g. "seed-carrot", "carrot", "egg", "garden-salad". */
  id: string;
  name: string;
  /** Fluent emoji key (see `@/lib/emoji`). */
  emoji: EmojiName;
  kind: ItemKind;
  description: string;
  /** Price in coins to buy from a shop (omit if it can't be bought). */
  buyPrice?: number;
  /** Coins received when sold (omit if it can't be sold). */
  sellPrice?: number;
};

function buildCatalog(lists: readonly (readonly ItemDef[])[]): Record<string, ItemDef> {
  const catalog: Record<string, ItemDef> = {};
  for (const list of lists) {
    for (const item of list) {
      if (catalog[item.id]) throw new Error(`Duplicate item id "${item.id}" in the item catalog`);
      catalog[item.id] = item;
    }
  }
  return catalog;
}

/** Every item, keyed by id. */
export const ITEMS: Readonly<Record<string, ItemDef>> = buildCatalog([FARM_ITEMS, KITCHEN_ITEMS]);

export const ITEM_LIST: readonly ItemDef[] = Object.values(ITEMS);

export function getItemDef(id: string): ItemDef | undefined {
  return Object.prototype.hasOwnProperty.call(ITEMS, id) ? ITEMS[id] : undefined;
}

export function isItemId(id: string): boolean {
  return getItemDef(id) !== undefined;
}
