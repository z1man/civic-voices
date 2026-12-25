/** Finding a task by the words people use, also in whole sentences. Client-safe: it knows nothing about the contents. */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { SearchQuery } from "@/lib/search/types";
import { meaningfulWords, plainWords, wordFinder, wordsOf } from "@/lib/search/words";
import type { ChapterId } from "./types";

export type GuideEntry = {
  href: string;
  title: string;
  /** "Students · Classes" */
  context: string;
  chapter: ChapterId;
  emoji: EmojiName;
  /** Its topic, and other words for the same thing. */
  keywords: string;
  /** Everything else worth matching, as plain text. */
  text: string;
};

type Indexed = { title: string[]; keywords: string[]; text: string[]; phrases: string; squeezed: string };
const indexes = new WeakMap<GuideEntry, Indexed>();

function indexOf(entry: GuideEntry): Indexed {
  let index = indexes.get(entry);
  if (!index) {
    const [title, keywords] = [wordsOf(entry.title), wordsOf(entry.keywords)];
    const names = [...title, ...keywords];
    index = {
      title,
      keywords,
      text: [...new Set(wordsOf(entry.text))],
      phrases: ` ${plainWords(names.join(" ")).join(" ")} `,
      squeezed: names.join(""),
    };
    indexes.set(entry, index);
  }
  return index;
}

/** How well one word fits: in the title best, then among the other words for it, then anywhere. */
function strength({ title, keywords, text, squeezed }: Indexed, term: string): number {
  const fits = wordFinder(term);
  if (title.some(fits)) return 6;
  if (keywords.some(fits)) return 4;
  if (text.some(fits)) return 1;
  return term.length >= 5 && squeezed.includes(term) ? 4 : 0; // "signup"
}

/**
 * Entries for what someone typed, best first. Rare words count more than common ones, words next to each other more than
 * scattered ones, and the reader's own chapters come first. With `every`, an entry needs all the words that matter.
 */
export function matchEntries(
  entries: readonly GuideEntry[],
  query: SearchQuery,
  chapters: readonly ChapterId[] = [],
  { every = false }: { every?: boolean } = {},
): GuideEntry[] {
  const plain = plainWords(query.phrase);
  const terms = meaningfulWords(query.phrase);
  if (terms.length === 0) return [];
  const pairs = plain.slice(1).map((word, index) => ` ${plain[index]} ${word} `);

  const fits = entries.map((entry) => terms.map((term) => strength(indexOf(entry), term)));
  const rarity = terms.map((_, term) => Math.log(1 + entries.length / Math.max(1, fits.filter((row) => row[term] > 0).length)));
  const scored = entries
    .map((entry, index) => {
      const found = fits[index].filter((fit) => fit > 0).length;
      const words = fits[index].reduce((sum, fit, term) => sum + fit * rarity[term], 0);
      const together = pairs.filter((pair) => indexOf(entry).phrases.includes(pair)).length * 8;
      const own = chapters.includes(entry.chapter) ? 1.5 : entry.chapter === "visitors" || entry.chapter === "students" ? 1.2 : 1;
      return { entry, found, score: (words + together) * own * (found / terms.length) ** 2 };
    })
    .filter(({ found }) => (every ? found === terms.length : found > 0))
    .sort((a, b) => b.score - a.score);
  // A word that is everywhere shouldn't fill the list below a good match.
  const least = every ? 0 : (scored[0]?.score ?? 0) * 0.2;
  return scored.filter(({ score }) => score >= least).map(({ entry }) => entry);
}
