/**
 * Kitchen pantry ingredients and dishes (owned by the kitchen module — extend freely, but never rename
 * an id that may be stored in someone's inventory). Client-safe. Merged into the global catalog in
 * `@/lib/items/catalog`.
 *
 * Recipes use harvested crops (ids from `FARM_CROPS`, e.g. "tomato") plus pantry items bought with
 * coins (e.g. "egg"). Cooking timers must be server-authoritative.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { ItemDef } from "@/lib/items/catalog";

export type PantryDef = {
  id: string;
  name: string;
  emoji: EmojiName;
  description: string;
  /** Coins to buy one. */
  price: number;
};

export type RecipeDef = {
  /** Also the id of the cooked dish item. */
  id: string;
  name: string;
  emoji: EmojiName;
  description: string;
  /** item id → quantity (crops and pantry items). */
  ingredients: Readonly<Record<string, number>>;
  /** Real minutes to cook. */
  cookMinutes: number;
  /** Coins for selling one dish. */
  sellPrice: number;
  /** XP per dish cooked (reason "kitchen_cook"). */
  xp: number;
};

export const KITCHEN_PANTRY: readonly PantryDef[] = [
  { id: "rice", name: "Rice", emoji: "cooked-rice", description: "A pantry staple.", price: 4 },
  { id: "flour", name: "Flour", emoji: "sheaf-of-rice", description: "For breads, noodles, and bakes.", price: 3 },
  { id: "egg", name: "Egg", emoji: "egg", description: "Fresh from a local farm.", price: 3 },
  { id: "milk", name: "Milk", emoji: "glass-of-milk", description: "Cold and creamy.", price: 3 },
  { id: "butter", name: "Butter", emoji: "butter", description: "Makes everything golden.", price: 4 },
  { id: "cheese", name: "Cheese", emoji: "cheese-wedge", description: "Melty and delicious.", price: 6 },
  { id: "bread", name: "Bread", emoji: "bread", description: "A fresh loaf for sandwiches.", price: 5 },
  { id: "tortilla", name: "Tortilla", emoji: "flatbread", description: "Soft flatbread for wraps and tacos.", price: 3 },
  { id: "beans", name: "Beans", emoji: "beans", description: "Protein-packed and filling.", price: 3 },
  { id: "honey", name: "Honey", emoji: "honey-pot", description: "Natural sweetness.", price: 5 },
  { id: "salt", name: "Salt", emoji: "salt", description: "Just a pinch.", price: 1 },
];

export const KITCHEN_RECIPES: readonly RecipeDef[] = [
  { id: "garden-salad", name: "Garden Salad", emoji: "green-salad", description: "Fresh greens straight from the farm.", ingredients: { "leafy-green": 2, cucumber: 1, tomato: 1 }, cookMinutes: 5, sellPrice: 65, xp: 6 },
  { id: "golden-fries", name: "Golden Fries", emoji: "french-fries", description: "Crispy potatoes with a sprinkle of salt.", ingredients: { potato: 2, salt: 1 }, cookMinutes: 10, sellPrice: 40, xp: 5 },
  { id: "buttered-popcorn", name: "Buttered Popcorn", emoji: "popcorn", description: "Movie-night favorite.", ingredients: { "ear-of-corn": 1, butter: 1, salt: 1 }, cookMinutes: 5, sellPrice: 36, xp: 5 },
  { id: "veggie-sandwich", name: "Veggie Sandwich", emoji: "sandwich", description: "Layers of crunch on fresh bread.", ingredients: { bread: 1, cheese: 1, tomato: 1, "leafy-green": 1 }, cookMinutes: 5, sellPrice: 48, xp: 6 },
  { id: "garden-wrap", name: "Garden Wrap", emoji: "stuffed-flatbread", description: "A rolled-up garden to go.", ingredients: { tortilla: 1, "leafy-green": 1, cucumber: 1, cheese: 1 }, cookMinutes: 5, sellPrice: 46, xp: 6 },
  { id: "berry-pancakes", name: "Berry Pancakes", emoji: "pancakes", description: "Fluffy stacks dotted with blueberries.", ingredients: { flour: 1, egg: 1, milk: 1, blueberries: 1 }, cookMinutes: 15, sellPrice: 70, xp: 8 },
  { id: "veggie-frittata", name: "Veggie Frittata", emoji: "shallow-pan-of-food", description: "Eggs baked with peppers and onions.", ingredients: { egg: 2, "bell-pepper": 1, onion: 1, cheese: 1 }, cookMinutes: 20, sellPrice: 78, xp: 9 },
  { id: "garden-pizza", name: "Garden Pizza", emoji: "pizza", description: "Tomato, peppers, and lots of cheese.", ingredients: { flour: 1, tomato: 2, cheese: 1, "bell-pepper": 1 }, cookMinutes: 25, sellPrice: 90, xp: 10 },
  { id: "tomato-spaghetti", name: "Tomato Spaghetti", emoji: "spaghetti", description: "Fresh pasta with garlicky tomato sauce.", ingredients: { flour: 1, egg: 1, tomato: 2, garlic: 1 }, cookMinutes: 25, sellPrice: 76, xp: 10 },
  { id: "harvest-stew", name: "Harvest Stew", emoji: "pot-of-food", description: "A cozy pot of root vegetables.", ingredients: { potato: 1, carrot: 2, onion: 1, salt: 1 }, cookMinutes: 30, sellPrice: 72, xp: 9 },
  { id: "veggie-curry", name: "Veggie Curry", emoji: "curry-rice", description: "Warm spices over rice.", ingredients: { rice: 1, potato: 1, carrot: 1, onion: 1 }, cookMinutes: 30, sellPrice: 62, xp: 9 },
  { id: "garden-tacos", name: "Garden Tacos", emoji: "taco", description: "Beans, tomato, and a little heat.", ingredients: { tortilla: 2, beans: 1, tomato: 1, "hot-pepper": 1 }, cookMinutes: 15, sellPrice: 78, xp: 9 },
  { id: "noodle-bowl", name: "Veggie Noodle Bowl", emoji: "steaming-bowl", description: "Hand-pulled noodles with broccoli.", ingredients: { flour: 1, egg: 1, broccoli: 1, onion: 1 }, cookMinutes: 20, sellPrice: 60, xp: 9 },
  { id: "garden-bento", name: "Garden Bento", emoji: "bento-box", description: "A tidy box of rice, eggplant, and peas.", ingredients: { rice: 1, eggplant: 1, "pea-pod": 1, egg: 1 }, cookMinutes: 20, sellPrice: 64, xp: 10 },
  { id: "sunflower-bread", name: "Sunflower Seed Bread", emoji: "baguette-bread", description: "A crusty loaf with toasted seeds.", ingredients: { flour: 2, sunflower: 1, butter: 1, salt: 1 }, cookMinutes: 35, sellPrice: 80, xp: 11 },
  { id: "strawberry-shortcake", name: "Strawberry Shortcake", emoji: "shortcake", description: "Light cake with sweet strawberries.", ingredients: { flour: 1, milk: 1, butter: 1, strawberry: 2 }, cookMinutes: 30, sellPrice: 74, xp: 11 },
  { id: "blueberry-pie", name: "Blueberry Pie", emoji: "pie", description: "A golden crust full of berries.", ingredients: { flour: 1, butter: 1, honey: 1, blueberries: 2 }, cookMinutes: 40, sellPrice: 120, xp: 12 },
  { id: "watermelon-sorbet", name: "Watermelon Sorbet", emoji: "shaved-ice", description: "Icy, pink, and refreshing.", ingredients: { watermelon: 1, honey: 1 }, cookMinutes: 15, sellPrice: 90, xp: 9 },
  { id: "grape-spritzer", name: "Grape Spritzer", emoji: "cup-with-straw", description: "Sparkling grape juice with honey.", ingredients: { grapes: 1, honey: 1 }, cookMinutes: 5, sellPrice: 110, xp: 10 },
];

export function getRecipe(recipeId: string): RecipeDef | undefined {
  return KITCHEN_RECIPES.find((recipe) => recipe.id === recipeId);
}

/** Pantry ingredients + dishes as catalog items. */
export const KITCHEN_ITEMS: readonly ItemDef[] = [
  ...KITCHEN_PANTRY.map(
    (p): ItemDef => ({ id: p.id, name: p.name, emoji: p.emoji, kind: "ingredient", description: p.description, buyPrice: p.price }),
  ),
  ...KITCHEN_RECIPES.map(
    (r): ItemDef => ({ id: r.id, name: r.name, emoji: r.emoji, kind: "dish", description: r.description, sellPrice: r.sellPrice }),
  ),
];
