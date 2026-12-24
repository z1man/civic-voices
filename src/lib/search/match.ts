import "server-only";
import { and, ilike, or, sql, type Column, type SQL } from "drizzle-orm";
import { escapeLike, excerptAround, plainText } from "@/lib/text";
import type { SearchQuery } from "./types";

type Searchable = Column | SQL;

const contains = (column: Searchable, text: string) => ilike(column as SQL, `%${escapeLike(text)}%`);

/** SQL filter: every term appears in at least one of the columns (literal, case-insensitive). */
export function matchesAll(query: SearchQuery, columns: readonly Searchable[]): SQL | undefined {
  return and(...query.terms.map((term) => or(...columns.map((column) => contains(column, term)))));
}

/** SQL sort key: the title contains the whole phrase (0), any of the words (1), or neither (2). */
export function titleRank(title: Searchable, query: SearchQuery): SQL {
  const anyTerm = or(...query.terms.map((term) => contains(title, term)));
  return sql`case when ${contains(title, query.phrase)} then 0 when ${anyTerm} then 1 else 2 end`;
}

/** Plain text of a Markdown body around the phrase, or around the first word that appears in it. */
export function matchExcerpt(markdown: string, query: SearchQuery, radius = 80): string | null {
  const text = plainText(markdown);
  if (!text) return null;
  const lowered = text.toLowerCase();
  const needle = [query.phrase.toLowerCase(), ...query.terms].find((candidate) => lowered.includes(candidate));
  return excerptAround(text, needle ?? "", radius);
}
