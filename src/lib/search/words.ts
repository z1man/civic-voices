/** The words of a question that say what it is about. Client-safe. */

/** They stand between two words that belong together: "can't I post". */
const SMALL = new Set("a an the my our your his her their this that these i we you he she it they me us".split(" "));
/** They say how something is asked, not what it is about. */
const FILLERS = new Set(
  "am and are as at be because but by can can't cannot could couldn't did do does doesn't don't for from get got had has have how i'm if in into is isn't it's let like need not of on or please should so some something than then there to up want was were what what's when where which who whom whose why will with won't would".split(" "),
);

export const wordsOf = (text: string): string[] => text.toLowerCase().replace(/[’‘]/g, "'").match(/[\p{L}\p{N}]+(?:'\p{L}+)?/gu) ?? [];

/** "posts", "posted" and "posting" all look for "post". */
const stemOf = (word: string) => word.replace(/(?<=\p{L}{4})(?:ing|ed|es|s)$/u, "");

/** Finds the word someone typed in a text's words, whatever its ending. Letters in the middle of a word don't count. */
export function wordFinder(term: string): (word: string) => boolean {
  if (term.length < 3) return (word) => word === term;
  const stem = stemOf(term);
  // "announcement" also finds "announce", but "homework" doesn't find "home".
  return (word) => word.startsWith(stem) || (word.length >= 4 && word.length > stem.length / 2 && stem.startsWith(word));
}

/** Without the smallest words, so that neighbors stay neighbors. */
export const plainWords = (text: string): string[] => wordsOf(text).filter((word) => !SMALL.has(word));

/** "How do I join a class?" → ["join", "class"]. When nothing else is left, the words as they are. */
export function meaningfulWords(text: string): string[] {
  const plain = plainWords(text);
  const meaningful = plain.filter((word) => !FILLERS.has(word));
  return [...new Set(meaningful.length ? meaningful : plain.length ? plain : wordsOf(text))];
}
