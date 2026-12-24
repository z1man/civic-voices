/**
 * Site-search contract. Every module with findable content exports `searchSources` from
 * `src/modules/<id>/search.ts`; the registry is `src/modules/search/sources.ts`. Client-safe types.
 */
import type { SessionUser } from "@/lib/auth/types";
import type { EmojiName } from "@/lib/emoji-manifest";
import { normalizeSearch } from "@/lib/text";
import type { Tone } from "@/lib/tones";

export const SEARCH_MIN = 2;
export const SEARCH_MAX = 80;
const MAX_TERMS = 6;

export type SearchQuery = {
  /** The whole phrase, whitespace collapsed. */
  phrase: string;
  /** Up to six words; a result must contain every one of them. */
  terms: string[];
};

/** A `?q=` value → a usable query, or null when it is too short to search. */
export function parseSearchQuery(raw: unknown): SearchQuery | null {
  const phrase = normalizeSearch(raw, SEARCH_MAX);
  if (phrase.length < SEARCH_MIN) return null;
  const words = [...new Set(phrase.toLowerCase().split(" "))].filter((word) => /[\p{L}\p{N}]/u.test(word));
  const long = words.filter((word) => word.length >= SEARCH_MIN);
  const terms = (long.length ? long : words).slice(0, MAX_TERMS);
  return terms.length ? { phrase, terms } : null;
}

export type SearchResult = {
  id: string;
  title: string;
  /** Plain text around the match, up to about 180 characters (see `excerptAround`). */
  excerpt: string | null;
  href: string;
  /** Short context, e.g. "Public Speaking 101 · Lesson 2" or "Sat, Jan 23 · 10:00 AM–12:00 PM". */
  meta: string | null;
  emoji: EmojiName | (string & {});
};

export type SearchSource = {
  /** Unique key and `?type=` value, e.g. "course", "thread", "event". */
  type: string;
  /** Plural group heading, e.g. "Courses & lessons". */
  label: string;
  tone: Tone;
  /** Best matches first, at most `limit`, only what `viewer` may open (the same rules as the module's pages). */
  search(viewer: SessionUser, query: SearchQuery, limit: number): Promise<SearchResult[]>;
};

export type SearchGroup = Pick<SearchSource, "type" | "label" | "tone"> & {
  results: SearchResult[];
  /** True when the source had more matches than were returned. */
  hasMore: boolean;
};
