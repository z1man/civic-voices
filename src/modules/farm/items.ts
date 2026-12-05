/**
 * Farm crops and seeds (owned by the farm module — extend freely, but never rename an id that may be
 * stored in someone's inventory). Client-safe. Merged into the global catalog in `@/lib/items/catalog`.
 *
 * Each crop produces two items: a seed (`seed-<cropId>`, bought with coins) and the harvested crop
 * (`<cropId>`, sold or cooked in the kitchen). Growth timers must be server-authoritative: store
 * `plantedAt` and compare with `growMinutes` on the server.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { ItemDef } from "@/lib/items/catalog";

export type CropDef = {
  /** Also the id of the harvested crop item. */
  id: string;
  name: string;
  /** Fluent emoji key for the grown crop. */
  emoji: EmojiName;
  description: string;
  /** Real minutes from planting to harvest. */
  growMinutes: number;
  /** Coins to buy one seed. */
  seedPrice: number;
  /** Coins for selling one harvested crop. */
  sellPrice: number;
  /** XP per harvest (reason "farm_harvest"). */
  xp: number;
};

export const FARM_CROPS: readonly CropDef[] = [
  { id: "leafy-green", name: "Lettuce", emoji: "leafy-green", description: "Crisp leaves, ready in no time.", growMinutes: 20, seedPrice: 3, sellPrice: 8, xp: 2 },
  { id: "carrot", name: "Carrot", emoji: "carrot", description: "A crunchy classic that grows underground.", growMinutes: 30, seedPrice: 5, sellPrice: 12, xp: 3 },
  { id: "pea-pod", name: "Peas", emoji: "pea-pod", description: "Sweet peas that climb as they grow.", growMinutes: 35, seedPrice: 4, sellPrice: 11, xp: 3 },
  { id: "potato", name: "Potato", emoji: "potato", description: "Hearty and great for cooking.", growMinutes: 40, seedPrice: 5, sellPrice: 13, xp: 3 },
  { id: "tomato", name: "Tomato", emoji: "tomato", description: "Juicy, sun-loving, and in lots of recipes.", growMinutes: 45, seedPrice: 6, sellPrice: 15, xp: 4 },
  { id: "onion", name: "Onion", emoji: "onion", description: "Layers of flavor for soups and stews.", growMinutes: 45, seedPrice: 5, sellPrice: 14, xp: 3 },
  { id: "cucumber", name: "Cucumber", emoji: "cucumber", description: "Cool and crunchy — perfect for salads.", growMinutes: 50, seedPrice: 6, sellPrice: 16, xp: 4 },
  { id: "garlic", name: "Garlic", emoji: "garlic", description: "A little goes a long way.", growMinutes: 60, seedPrice: 6, sellPrice: 17, xp: 4 },
  { id: "ear-of-corn", name: "Corn", emoji: "ear-of-corn", description: "Tall stalks of golden kernels.", growMinutes: 60, seedPrice: 8, sellPrice: 20, xp: 5 },
  { id: "strawberry", name: "Strawberry", emoji: "strawberry", description: "Bright red berries for desserts.", growMinutes: 60, seedPrice: 8, sellPrice: 21, xp: 5 },
  { id: "broccoli", name: "Broccoli", emoji: "broccoli", description: "Tiny green trees, full of vitamins.", growMinutes: 75, seedPrice: 9, sellPrice: 22, xp: 5 },
  { id: "eggplant", name: "Eggplant", emoji: "eggplant", description: "Glossy purple and great roasted.", growMinutes: 90, seedPrice: 10, sellPrice: 26, xp: 6 },
  { id: "bell-pepper", name: "Bell Pepper", emoji: "bell-pepper", description: "Sweet, colorful, and crunchy.", growMinutes: 100, seedPrice: 10, sellPrice: 28, xp: 6 },
  { id: "hot-pepper", name: "Chili Pepper", emoji: "hot-pepper", description: "Small but mighty spicy.", growMinutes: 120, seedPrice: 12, sellPrice: 32, xp: 7 },
  { id: "blueberries", name: "Blueberries", emoji: "blueberries", description: "Little blue bursts of flavor.", growMinutes: 150, seedPrice: 14, sellPrice: 38, xp: 8 },
  { id: "sunflower", name: "Sunflower", emoji: "sunflower", description: "Follows the sun; its seeds are a tasty snack.", growMinutes: 180, seedPrice: 15, sellPrice: 45, xp: 10 },
  { id: "watermelon", name: "Watermelon", emoji: "watermelon", description: "A big summer treat worth the wait.", growMinutes: 240, seedPrice: 20, sellPrice: 60, xp: 12 },
  { id: "grapes", name: "Grapes", emoji: "grapes", description: "Grows slowly on vines — patience pays off.", growMinutes: 300, seedPrice: 25, sellPrice: 75, xp: 14 },
];

export const seedItemId = (cropId: string): string => `seed-${cropId}`;

export function getCrop(cropId: string): CropDef | undefined {
  return FARM_CROPS.find((crop) => crop.id === cropId);
}

/** Seeds + crops as catalog items. */
export const FARM_ITEMS: readonly ItemDef[] = FARM_CROPS.flatMap((crop): ItemDef[] => [
  {
    id: seedItemId(crop.id),
    name: `${crop.name} seeds`,
    emoji: "seedling",
    kind: "seed",
    description: `Plant to grow ${crop.name.toLowerCase()} in about ${crop.growMinutes} minutes.`,
    buyPrice: crop.seedPrice,
  },
  {
    id: crop.id,
    name: crop.name,
    emoji: crop.emoji,
    kind: "crop",
    description: crop.description,
    sellPrice: crop.sellPrice,
  },
]);
