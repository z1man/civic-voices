/**
 * Text, search-box and paging helpers shared by every module. Client-safe and pure.
 */

// ---------------------------------------------------------------------------------------------
// Markdown → plain text
// ---------------------------------------------------------------------------------------------

// Members' text of any shape goes through these on the server, so every pattern works on one line and has a length limit:
// no input may take longer than its size.

/** What Markdown sees as the end of a line, also a lone carriage return. */
const LINE_END = /\r\n?|\n/;

/** Indentation, quote marks and list markers in front of a line's own text. */
const LINE_START = /^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*/;

/** The lines outside fenced code blocks, also inside lists and quotes (an unclosed fence hides nothing). */
function proseLines(markdown: string): string[] {
  const lines: string[] = [];
  let fence: { mark: string; skipped: string[] } | null = null;
  for (const line of markdown.split(LINE_END)) {
    const start = line.replace(LINE_START, "");
    // A line that begins with ```code``` and goes on is no fence.
    const mark = /^(`{3,}(?=[^`]*$)|~{3,})/.exec(start)?.[1];
    if (fence) {
      if (mark && mark.startsWith(fence.mark) && start.trim() === mark) {
        fence = null;
        lines.push("");
      } else fence.skipped.push(line);
    } else if (mark) fence = { mark, skipped: [] };
    else lines.push(line);
  }
  return fence ? [...lines, ...fence.skipped] : lines;
}

/** Code, images and links → their text. */
const withoutLinks = (text: string) =>
  text
    .replace(/`{2,}/g, "`")
    .replace(/`([^`\n]{0,1000})`/g, "$1")
    .replace(/!\[([^\]]{0,500})\]\([^)]{0,2000}\)/g, "$1")
    .replace(/\[([^\]]{0,500})\]\([^)]{0,2000}\)/g, "$1");

/** Bold, italic and struck-out text → plain. */
const withoutEmphasis = (line: string) =>
  line
    .replace(/(\*\*|__)(?!\s)(.{1,500}?)(?<!\s)\1/g, "$2")
    .replace(/(^|[^\w*])([*_])(?!\s)(.{1,500}?)(?<!\s)\2(?![\w*])/g, "$1$3")
    .replace(/~~(.{1,500}?)~~/g, "$1");

/** Without a heading, quote or list marker at its start; "" for a rule. */
const withoutBlockMark = (line: string) =>
  /^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/.test(line)
    ? ""
    : line
        .replace(/^ {0,3}#{1,6}[ \t]+/, "")
        .replace(/^ {0,3}>[ \t]?/, "")
        .replace(/^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/, "");

/** Table rows become lists of their cells; the |---|---| row disappears. */
function withoutTable(line: string): string {
  if (line.includes("--") && /^\|?(?:[ \t]*:?-{2,}:?[ \t]*\|)*[ \t]*:?-{2,}:?[ \t]*\|?$/.test(line)) return "";
  if (line.length < 2 || !line.startsWith("|") || !line.endsWith("|")) return line;
  return line.split("|").map((cell) => cell.trim()).filter(Boolean).join(", ");
}

/**
 * Rough Markdown → plain text for excerpts and search snippets (the result is never rendered as HTML).
 * Separate lines that don't end in punctuation (list items, short paragraphs) are joined with " · ".
 */
export function plainText(markdown: string): string {
  const lines = withoutLinks(proseLines(markdown).join("\n"))
    .split("\n")
    .map((line) => withoutTable(withoutEmphasis(withoutBlockMark(line)).trim()).replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return lines
    .map((line, index) => (index < lines.length - 1 && !/[.!?:;,…—–-]$/.test(line) ? `${line} ·` : line))
    .join(" ");
}

/** One line without marks, but every address exactly as it was written: "https://…/_a_/b" is a different page than "…/a/b". */
function readableLine(line: string): string {
  const addresses: string[] = [];
  const keep = (address: string) => `\uE000${addresses.push(address) - 1}\uE001`;
  const marked = line
    .replace(/[\uE000\uE001]/g, "")
    .replace(/^ {0,3}#{1,6}[ \t]+/, "")
    .replace(/^ {0,3}>[ \t]?/, "")
    .replace(/!?\[([^\]]{0,500})\]\(([^)]{0,2000})\)/g, (_, label: string, address: string) => `${label} (${keep(address)})`)
    .replace(/(?:\bhttps?:)?\/\/[^\s<>]+|\bwww\.[^\s<>]+/gi, keep);
  return withoutEmphasis(marked).replace(/\uE000(\d+)\uE001/g, (_, index) => addresses[Number(index)]);
}

/**
 * What someone wrote, line by line, without the marks for bold, headings and quotes. For people who have to judge a text
 * before others see it, so the address behind a link stays visible: "[our park](https://…)" → "our park (https://…)".
 */
export function readableText(markdown: string): string {
  return markdown.split(LINE_END).map(readableLine).join("\n");
}

/** `text` cut to `max` characters on a word boundary, with an ellipsis when shortened. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Plain-text excerpt of a Markdown body. */
export function excerpt(markdown: string, max = 160): string {
  return truncate(plainText(markdown), max);
}

/** Words in a Markdown body (for writing goals and reading time). */
export function countWords(markdown: string): number {
  const text = plainText(markdown).replace(/ · /g, " ");
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Anchor id for a heading, as rendered by `<Markdown headingIds>`. */
export function headingId(text: string): string {
  return `section-${slugify(text, "heading")}`;
}

/** Everything that can hold another one on the same line: quotes, lists and footnotes. */
const CONTAINER = /[ \t]*(?:>|[-+*](?=[ \t])|\d{1,9}[.)](?=[ \t])|\[\^(?:\\.|[^\]\s\\])+\]:)/y;
/** "- - - -" is a line across the page, not a stack of lists. */
const RULE = /[ \t]*([-*])(?:[ \t]*\1){2,}[ \t]*$/y;
const MAX_CONTAINERS = 10;

function limitLine(line: string): string {
  let at = 0;
  for (let depth = 0; depth <= MAX_CONTAINERS; depth++) {
    RULE.lastIndex = at;
    CONTAINER.lastIndex = at;
    if (RULE.test(line) || !CONTAINER.test(line)) return line;
    at = CONTAINER.lastIndex;
  }
  // Right before the character that makes one more of them: "\>", "\-", "12\.", "[^a]\:"
  return `${line.slice(0, at - 1)}\\${line.slice(at - 1)}`;
}

/**
 * Markdown with at most ten quotes, lists and footnotes inside each other per line; what follows them is plain text.
 * Thousands of them ("> > > …" is quick to type) take the parser many seconds and then overflow the renderer's stack, for
 * every reader.
 */
export function limitNesting(markdown: string): string {
  return markdown.split(LINE_END).map(limitLine).join("\n");
}

/** "Opening ##" → "Opening" */
function withoutClosingMarks(heading: string): string {
  let end = heading.length;
  while (end > 0 && heading[end - 1] === "#") end--;
  return end === 0 || /\s/.test(heading[end - 1]) ? heading.slice(0, end) : heading;
}

export type HeadingLink = { id: string; text: string; level: number };

/** The headings of a Markdown document (outside code blocks), for a table of contents. */
export function extractHeadings(markdown: string, maxLevel = 3): HeadingLink[] {
  const seen = new Set<string>();
  const links: HeadingLink[] = [];
  for (const line of proseLines(markdown)) {
    const match = /^ {0,3}(#{1,6})[ \t]+(\S.*)$/.exec(line.trimEnd());
    if (!match || match[1].length > maxLevel) continue;
    // Only inline formatting: the "1." of "# 1. Opening" is part of the heading, not a list marker.
    const text = withoutEmphasis(withoutLinks(withoutClosingMarks(match[2]))).replace(/\s+/g, " ").trim();
    const id = headingId(text);
    if (!text || seen.has(id)) continue;
    seen.add(id);
    links.push({ id, text, level: match[1].length });
  }
  return links;
}

// ---------------------------------------------------------------------------------------------
// Search text
// ---------------------------------------------------------------------------------------------

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function queryPattern(query: string): RegExp | null {
  const needle = query.trim();
  return needle ? new RegExp(escapeRegExp(needle), "giu") : null;
}

/** A window of `text` around the first case-insensitive match of `query` (or its start when there is none). */
export function excerptAround(text: string, query: string, radius = 80): string {
  const pattern = queryPattern(query);
  const index = pattern ? text.search(pattern) : -1;
  if (index < 0) return truncate(text, radius * 2);
  const matchLength = query.trim().length;
  let start = Math.max(0, index - radius);
  let end = Math.min(text.length, index + matchLength + radius);
  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space !== -1 && space < index) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > index + matchLength) end = space;
  }
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

export type HighlightSegment = { text: string; match: boolean };

/**
 * Split `text` into plain and matching (case-insensitive) segments for `<mark>` highlighting. Pass one
 * phrase, or several terms to highlight each of them.
 */
export function highlightSegments(text: string, query: string | readonly string[]): HighlightSegment[] {
  if (!text) return [];
  const needles = (typeof query === "string" ? [query] : [...query]).map((q) => q.trim()).filter(Boolean);
  if (needles.length === 0) return [{ text, match: false }];
  // Longest first, so "civic voices" wins over "civic" at the same position.
  const pattern = new RegExp(needles.sort((a, b) => b.length - a.length).map(escapeRegExp).join("|"), "giu");
  const segments: HighlightSegment[] = [];
  let position = 0;
  for (const found of text.matchAll(pattern)) {
    const index = found.index ?? 0;
    if (found[0].length === 0) continue;
    if (index > position) segments.push({ text: text.slice(position, index), match: false });
    segments.push({ text: found[0], match: true });
    position = index + found[0].length;
  }
  if (position < text.length) segments.push({ text: text.slice(position), match: false });
  return segments;
}

/** Escape `%`, `_` and `\` so user input is matched literally by Postgres `ILIKE` (escape character `\`). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Search box value (a `searchParams` entry) → collapsed whitespace, capped length; "" when absent. */
export function normalizeSearch(raw: unknown, max = 80): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max).trim();
}

// ---------------------------------------------------------------------------------------------
// Numbers & pages
// ---------------------------------------------------------------------------------------------

/** "1 member" / "12 members" */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** `?page=` value → a positive page number (1 when missing or invalid). */
export function parsePage(raw: unknown): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}

export function pageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / perPage));
}

export function clampPage(page: number, totalPages: number): number {
  return Math.min(Math.max(1, Math.floor(page) || 1), Math.max(1, totalPages));
}

// ---------------------------------------------------------------------------------------------
// Slugs & links
// ---------------------------------------------------------------------------------------------

/** "Speak Up: Debate Night!" → "speak-up-debate-night" (ASCII, max 60 characters, never empty). */
export function slugify(value: string, fallback = "item"): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || fallback;
}

/**
 * A link staff or members typed → a safe absolute `https:` URL, or null. Rejects other schemes,
 * embedded credentials and hosts without a dot (so `javascript:`, `http:` and intranet names never render).
 */
export function safeHttpsUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname)) return null;
  return url.toString();
}

/** "https://www.example.org/a" → "example.org" (shown next to external links). */
export function urlHost(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** An in-app path such as "/learn/public-speaking-101" (never "//host", a scheme or a backslash trick). */
export function safeAppPath(value: string): string | null {
  const path = value.trim();
  if (!/^\/(?![/\\])[^\s\\]*$/.test(path)) return null;
  try {
    const url = new URL(path, "https://app.invalid");
    return url.origin === "https://app.invalid" && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
