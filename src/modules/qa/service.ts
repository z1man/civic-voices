/** Pure Q&A helpers (no I/O) — list params, excerpts, search highlighting, answer order. Client-safe. */
import type { ContentStatus } from "@/lib/moderation/types";
import { isQaTag, QA_FILTERS, QA_LIMITS, type QaFilter, type QaTag } from "./constants";

export type QaListParams = { filter: QaFilter; tag: QaTag | null; q: string; page: number };

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Read `/qa` search params defensively (unknown values fall back to the defaults). */
export function parseQaParams(raw: RawParams): QaListParams {
  const filter = first(raw.filter);
  const tag = first(raw.tag);
  const q = (first(raw.q) ?? "").replace(/\s+/g, " ").trim().slice(0, QA_LIMITS.searchMax);
  const page = first(raw.page);
  return {
    filter: (QA_FILTERS as readonly string[]).includes(filter ?? "") ? (filter as QaFilter) : "all",
    tag: isQaTag(tag) ? tag : null,
    q,
    page: page && /^\d{1,5}$/.test(page) ? Math.max(1, Number(page)) : 1,
  };
}

/** `/qa` URL for a set of params; defaults are omitted so links stay short. Page resets unless given. */
export function qaListHref(params: Partial<QaListParams>): string {
  const search = new URLSearchParams();
  if (params.filter && params.filter !== "all") search.set("filter", params.filter);
  if (params.tag) search.set("tag", params.tag);
  if (params.q) search.set("q", params.q);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return query ? `/qa?${query}` : "/qa";
}

/** Escape `%`, `_` and `\` so user text matches literally inside ILIKE patterns. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Markdown → one line of plain text for cards and previews (no HTML, links keep their text). */
export function plainExcerpt(markdown: string, max = 180): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, "")
    .replace(/(\*\*|__|\*|_|~~)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?-]+$/, "")}…`;
}

export type TextPart = { text: string; match: boolean };

/** Split `text` around case-insensitive occurrences of `query` (for <mark> highlighting). */
export function highlightParts(text: string, query: string): TextPart[] {
  const needle = query.trim();
  if (!needle || !text) return text ? [{ text, match: false }] : [];
  const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const parts: TextPart[] = [];
  let last = 0;
  for (const found of text.matchAll(pattern)) {
    const start = found.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start), match: false });
    parts.push({ text: found[0], match: true });
    last = start + found[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), match: false });
  return parts;
}

type SortableAnswer = { id: string; status: ContentStatus; helpfulCount: number; createdAt: Date };

/** True when this answer is the question's accepted answer and still published. */
export function isAcceptedAnswer(answer: Pick<SortableAnswer, "id" | "status">, acceptedAnswerId: string | null): boolean {
  return !!acceptedAnswerId && answer.id === acceptedAnswerId && answer.status === "published";
}

/** Accepted first, then most helpful, then oldest. */
export function sortAnswers<T extends SortableAnswer>(answers: readonly T[], acceptedAnswerId: string | null): T[] {
  return [...answers].sort((a, b) => {
    const accepted = Number(isAcceptedAnswer(b, acceptedAnswerId)) - Number(isAcceptedAnswer(a, acceptedAnswerId));
    if (accepted) return accepted;
    if (b.helpfulCount !== a.helpfulCount) return b.helpfulCount - a.helpfulCount;
    return a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);
  });
}

/**
 * Status after an author edit: hidden/rejected work goes back to the queue (never silently
 * republished); otherwise the fresh screening decides.
 */
export function screenedStatus(previous: ContentStatus, next: ContentStatus): ContentStatus {
  return previous === "hidden" || previous === "rejected" ? "pending" : next;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}
