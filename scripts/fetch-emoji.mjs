/**
 * Downloads a curated set of Microsoft Fluent Emoji 3D images (MIT License,
 * https://github.com/microsoft/fluentui-emoji) and converts them to small WebP files.
 *
 *   node scripts/fetch-emoji.mjs
 *
 * Outputs:
 *   public/emoji/3d/<slug>.webp
 *   public/emoji/LICENSE.txt
 *   src/lib/emoji-manifest.ts  (generated: slug -> { src, glyph, label })
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "emoji", "3d");
const RAW = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/";
const SIZE = 160;

/** slug -> Fluent folder name (when it differs from the slug title-cased). */
const ALIASES = {
  bullseye: "Bullseye",
  lock: "Locked",
  "ballot-box": "Ballot box with ballot",
  busts: "Busts in silhouette",
  gem: "Gem stone",
  "first-medal": "1st place medal",
  "second-medal": "2nd place medal",
  "third-medal": "3rd place medal",
  globe: "Globe showing americas",
  "check-mark": "Check mark button",
  hourglass: "Hourglass done",
  heart: "Red heart",
  hundred: "Hundred points",
  map: "World map",
  "sweet-potato": "Roasted sweet potato",
  teacup: "Teacup without handle",
  "fish-cake": "Fish cake with swirl",
  cow: "Cow face",
  pig: "Pig face",
  "bar-chart": "Bar chart",
  "chart-increasing": "Chart increasing",
  "speech-balloon": "Speech balloon",
  "thought-balloon": "Thought balloon",
  "red-question-mark": "Red question mark",
  "t-rex": "T-rex",
  "hatching-chick": "Hatching chick",
  "spouting-whale": "Spouting whale",
  "polar-bear": "Polar bear",
  "lady-beetle": "Lady beetle",
  "house-with-garden": "House with garden",
  "cherry-blossom": "Cherry blossom",
  "four-leaf-clover": "Four leaf clover",
  "deciduous-tree": "Deciduous tree",
  "evergreen-tree": "Evergreen tree",
  "fallen-leaf": "Fallen leaf",
  "sheaf-of-rice": "Sheaf of rice",
  "ear-of-corn": "Ear of corn",
  "leafy-green": "Leafy green",
  "hot-pepper": "Hot pepper",
  "bell-pepper": "Bell pepper",
  "pea-pod": "Pea pod",
  "ginger-root": "Ginger root",
  "kiwi-fruit": "Kiwi fruit",
  "green-apple": "Green apple",
  "red-apple": "Red apple",
  "pot-of-food": "Pot of food",
  "shallow-pan-of-food": "Shallow pan of food",
  "bowl-with-spoon": "Bowl with spoon",
  "fork-and-knife": "Fork and knife",
  "fork-and-knife-with-plate": "Fork and knife with plate",
  "kitchen-knife": "Kitchen knife",
  "cheese-wedge": "Cheese wedge",
  "glass-of-milk": "Glass of milk",
  "rice-ball": "Rice ball",
  "cooked-rice": "Cooked rice",
  "curry-rice": "Curry rice",
  "steaming-bowl": "Steaming bowl",
  "green-salad": "Green salad",
  "birthday-cake": "Birthday cake",
  "bento-box": "Bento box",
  "french-fries": "French fries",
  "stuffed-flatbread": "Stuffed flatbread",
  "baguette-bread": "Baguette bread",
  "honey-pot": "Honey pot",
  "hot-beverage": "Hot beverage",
  "bubble-tea": "Bubble tea",
  "ice-cream": "Ice cream",
  "shaved-ice": "Shaved ice",
  "soft-ice-cream": "Soft ice cream",
  "chocolate-bar": "Chocolate bar",
  "fried-shrimp": "Fried shrimp",
  "moon-cake": "Moon cake",
  "fortune-cookie": "Fortune cookie",
  "takeout-box": "Takeout box",
  "canned-food": "Canned food",
  "hot-dog": "Hot dog",
  "poultry-leg": "Poultry leg",
  "meat-on-bone": "Meat on bone",
  "cut-of-meat": "Cut of meat",
  "beverage-box": "Beverage box",
  "cup-with-straw": "Cup with straw",
  "cat-face": "Cat face",
  "dog-face": "Dog face",
  "tiger-face": "Tiger face",
  "dragon-face": "Dragon face",
  "rabbit-face": "Rabbit face",
  "monkey-face": "Monkey face",
  "high-voltage": "High voltage",
  "graduation-cap": "Graduation cap",
  "open-book": "Open book",
  "video-game": "Video game",
  "triangular-flag": "Triangular flag",
  "input-numbers": "Input numbers",
  "ping-pong": "Ping pong",
  "white-circle": "White circle",
  "black-circle": "Black circle",
  "glowing-star": "Glowing star",
  "party-popper": "Party popper",
  "confetti-ball": "Confetti ball",
  "sports-medal": "Sports medal",
  "light-bulb": "Light bulb",
  "classical-building": "Classical building",
  "raising-hands": "Raising hands",
  "clapping-hands": "Clapping hands",
  "waving-hand": "Waving hand",
  "thumbs-up": "Thumbs up",
  "writing-hand": "Writing hand",
  "sun-behind-cloud": "Sun behind cloud",
  "cloud-with-rain": "Cloud with rain",
  "shopping-cart": "Shopping cart",
  "money-bag": "Money bag",
  "alarm-clock": "Alarm clock",
  "cross-mark": "Cross mark",
  "fountain-pen": "Fountain pen",
  "artist-palette": "Artist palette",
  "sparkling-heart": "Sparkling heart",
  "puzzle-piece": "Puzzle piece",
  "game-die": "Game die",
  "magic-wand": "Magic wand",
  "card-index": "Card index",
  "spiral-notepad": "Spiral notepad",
  "pushpin": "Pushpin",
  "label": "Label",
  "bookmark-tabs": "Bookmark tabs",
  "loudspeaker": "Loudspeaker",
  "megaphone": "Megaphone",
  "people-hugging": "People hugging",
  "smiling-face-with-sunglasses": "Smiling face with sunglasses",
  "star-struck": "Star-struck",
  "partying-face": "Partying face",
  "thinking-face": "Thinking face",
  "nerd-face": "Nerd face",
  "slightly-smiling-face": "Slightly smiling face",
};

const SLUGS = {
  ui: ["house", "trophy", "graduation-cap", "bullseye", "high-voltage", "microphone", "memo", "speech-balloon", "thought-balloon", "red-question-mark", "open-book", "books", "newspaper", "calendar", "handshake", "video-game", "bar-chart", "chart-increasing", "shield", "triangular-flag", "busts", "ticket", "gear", "scroll", "clipboard", "input-numbers", "bomb", "brain", "joker", "ballot-box", "brick", "ping-pong", "keyboard", "white-circle", "black-circle", "coin", "gem", "star", "glowing-star", "sparkles", "fire", "party-popper", "confetti-ball", "first-medal", "second-medal", "third-medal", "sports-medal", "crown", "rocket", "light-bulb", "megaphone", "loudspeaker", "classical-building", "cityscape", "globe", "raising-hands", "clapping-hands", "waving-hand", "thumbs-up", "writing-hand", "sun", "sun-behind-cloud", "cloud-with-rain", "rainbow", "droplet", "snowflake", "basket", "shopping-cart", "package", "money-bag", "bell", "lock", "key", "hourglass", "alarm-clock", "stopwatch", "check-mark", "cross-mark", "warning", "notebook", "pencil", "fountain-pen", "artist-palette", "school", "heart", "sparkling-heart", "hundred", "puzzle-piece", "game-die", "magic-wand", "compass", "map", "card-index", "spiral-notepad", "pushpin", "label", "bookmark-tabs", "people-hugging", "smiling-face-with-sunglasses", "star-struck", "partying-face", "thinking-face", "nerd-face", "slightly-smiling-face"],
  farm: ["seedling", "herb", "potted-plant", "sunflower", "tulip", "cherry-blossom", "deciduous-tree", "evergreen-tree", "fallen-leaf", "four-leaf-clover", "sheaf-of-rice", "carrot", "tomato", "ear-of-corn", "potato", "eggplant", "broccoli", "leafy-green", "cucumber", "hot-pepper", "bell-pepper", "onion", "garlic", "strawberry", "watermelon", "grapes", "melon", "pineapple", "peach", "cherries", "mushroom", "avocado", "lemon", "blueberries", "sweet-potato", "peanuts", "chestnut", "pea-pod", "ginger-root", "coconut", "kiwi-fruit", "green-apple", "red-apple", "pear", "banana", "mango", "tangerine", "beans", "olive", "tractor", "house-with-garden", "cow", "pig", "chicken", "rooster", "honeybee", "lady-beetle", "snail", "worm"],
  kitchen: ["cooking", "pot-of-food", "shallow-pan-of-food", "bowl-with-spoon", "fork-and-knife", "fork-and-knife-with-plate", "kitchen-knife", "chopsticks", "spoon", "salt", "butter", "egg", "cheese-wedge", "bread", "glass-of-milk", "rice-ball", "cooked-rice", "curry-rice", "spaghetti", "steaming-bowl", "hamburger", "pizza", "taco", "burrito", "green-salad", "sandwich", "pancakes", "waffle", "cookie", "birthday-cake", "shortcake", "pie", "dumpling", "sushi", "bento-box", "french-fries", "popcorn", "stuffed-flatbread", "falafel", "fondue", "croissant", "baguette-bread", "bagel", "honey-pot", "teacup", "hot-beverage", "bubble-tea", "ice-cream", "shaved-ice", "soft-ice-cream", "doughnut", "custard", "cupcake", "chocolate-bar", "candy", "lollipop", "oden", "fried-shrimp", "fish-cake", "moon-cake", "fortune-cookie", "takeout-box", "canned-food", "hot-dog", "poultry-leg", "meat-on-bone", "bacon", "cut-of-meat", "tamale", "flatbread", "jar", "fish", "shrimp", "beverage-box", "cup-with-straw"],
  avatars: ["fox", "owl", "panda", "cat-face", "dog-face", "lion", "tiger-face", "penguin", "koala", "frog", "unicorn", "dragon-face", "octopus", "butterfly", "turtle", "rabbit-face", "bear", "hamster", "monkey-face", "dolphin", "spouting-whale", "hedgehog", "sloth", "otter", "parrot", "peacock", "flamingo", "hatching-chick", "duck", "llama", "raccoon", "beaver", "t-rex", "seal", "polar-bear", "eagle", "swan", "giraffe", "zebra", "elephant", "kangaroo", "snake"],
};

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const titleFromSlug = (slug) => slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

const treeFile = path.join(ROOT, ".cache", "fluent-tree.json");
if (!existsSync(treeFile)) {
  mkdirSync(path.dirname(treeFile), { recursive: true });
  writeFileSync(treeFile, execSync("gh api repos/microsoft/fluentui-emoji/git/trees/main?recursive=1", { maxBuffer: 64 * 1024 * 1024 }));
}
const tree = JSON.parse(readFileSync(treeFile, "utf8")).tree;
const pngByFolder = new Map();
for (const e of tree) {
  const m = e.path.match(/^assets\/([^/]+)\/(?:Default\/)?3D\/[^/]+\.png$/);
  if (m) pngByFolder.set(norm(m[1]), { folder: m[1], png: e.path });
}

mkdirSync(OUT_DIR, { recursive: true });
const manifest = {};
const missing = [];
const all = [...new Set(Object.values(SLUGS).flat())];

async function fetchBuf(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
  }
  throw new Error(`Failed to fetch ${url}`);
}

const queue = [...all];
async function worker() {
  while (queue.length) {
    const slug = queue.shift();
    const folderName = ALIASES[slug] ?? titleFromSlug(slug);
    const hit = pngByFolder.get(norm(folderName));
    if (!hit) {
      missing.push(`${slug} (${folderName})`);
      continue;
    }
    const encode = (p) => p.split("/").map(encodeURIComponent).join("/");
    const out = path.join(OUT_DIR, `${slug}.webp`);
    if (!existsSync(out)) {
      const png = await fetchBuf(RAW + encode(hit.png));
      await sharp(png).resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82, effort: 5 }).toFile(out);
    }
    let glyph = "";
    let label = hit.folder.toLowerCase();
    try {
      const meta = JSON.parse((await fetchBuf(RAW + encode(`assets/${hit.folder}/metadata.json`))).toString("utf8"));
      glyph = meta.glyph ?? "";
      label = (meta.tts ?? meta.cldr ?? label).toLowerCase();
    } catch {
      // metadata is optional
    }
    manifest[slug] = { src: `/emoji/3d/${slug}.webp`, glyph, label };
  }
}
await Promise.all(Array.from({ length: 12 }, worker));

const groups = Object.fromEntries(Object.entries(SLUGS).map(([g, list]) => [g, list.filter((s) => manifest[s])]));
const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
const ts = `// GENERATED by scripts/fetch-emoji.mjs — do not edit by hand.
// Images: Microsoft Fluent Emoji 3D (MIT License) — see public/emoji/LICENSE.txt.

export type EmojiAsset = { src: string; glyph: string; label: string };

export const EMOJI = ${JSON.stringify(sorted, null, 2)} as const satisfies Record<string, EmojiAsset>;

export type EmojiName = keyof typeof EMOJI;

export const EMOJI_GROUPS = ${JSON.stringify(groups, null, 2)} as const satisfies Record<string, readonly EmojiName[]>;
`;
writeFileSync(path.join(ROOT, "src", "lib", "emoji-manifest.ts"), ts);

const license = await fetchBuf(RAW + "LICENSE");
writeFileSync(
  path.join(ROOT, "public", "emoji", "LICENSE.txt"),
  `Emoji images in this folder are from Microsoft Fluent Emoji\nhttps://github.com/microsoft/fluentui-emoji\nConverted to WebP (${SIZE}px) for this site.\n\n${license.toString("utf8")}`,
);

console.log(`emoji written: ${Object.keys(manifest).length}`);
if (missing.length) console.log(`missing (${missing.length}): ${missing.join(", ")}`);
