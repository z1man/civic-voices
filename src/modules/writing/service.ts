/**
 * Pure Writing Lab logic (client-safe, unit tested): text cleaning, word goals, reading time, the prompt of the
 * week, which versions to keep, readiness checks and links. No database or request access.
 */
import { countWords, plural } from "@/lib/text";
import { clubWeekKey, weeksBetween } from "@/lib/time";
import {
  DRAFT_VIEWS,
  WORDS_PER_MINUTE_READ,
  WORDS_PER_MINUTE_SAY,
  WORKSPACE_PANELS,
  WRITING_GENRES,
  WRITING_LIMITS,
  type DraftView,
  type WorkspacePanel,
  type WritingGenre,
} from "./constants";
import type { Writing } from "./types";

export { countWords };

// ---------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------

/** Characters Postgres can't store in text, plus other control characters nobody types on purpose. */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Unix newlines, no control characters. Trailing spaces stay: the writer may still be typing. */
export function cleanText(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(CONTROL, "");
}

/** One line, single spaces, trimmed (titles and short notes). */
export function cleanLine(value: string): string {
  return cleanText(value).replace(/\s+/g, " ").trim();
}

/** The same piece once it is stored? Compares what a version holds, cleaned the way the server cleans it. */
export function sameWriting(a: Writing, b: Writing): boolean {
  return a.genre === b.genre && cleanLine(a.title) === cleanLine(b.title) && cleanText(a.body) === cleanText(b.body);
}

export function displayTitle(title: string): string {
  return title.trim() || "Untitled draft";
}

/** Every word of the search appears in the prompt's title, text or tips. */
export function matchesPrompt(prompt: { title: string; prompt: string; tips: readonly string[] }, query: string): boolean {
  const text = [prompt.title, prompt.prompt, ...prompt.tips].join("\n").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids are UUIDs; anything else from a URL is rejected before it reaches the database. */
export function isWritingId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ---------------------------------------------------------------------------------------------
// Word goals & time
// ---------------------------------------------------------------------------------------------

export type GoalProgress = {
  /** 0–100, or null without a goal. */
  percent: number | null;
  /** Words to go (0 once reached). */
  remaining: number;
  reached: boolean;
};

export function goalProgress(words: number, target: number | null): GoalProgress {
  if (!target) return { percent: null, remaining: 0, reached: false };
  return {
    percent: Math.min(100, Math.floor((words / target) * 100)),
    remaining: Math.max(0, target - words),
    reached: words >= target,
  };
}

/** One encouraging line under the goal ring. Never scolds for being short or long. */
export function goalMessage(words: number, target: number | null): string {
  if (words === 0) return "Every piece starts with one sentence.";
  const { percent, remaining, reached } = goalProgress(words, target);
  if (percent === null) return "No word goal. Write as much as it needs.";
  if (reached) return words > (target ?? 0) * 1.4 ? "Well past your goal. Trimming can make it even stronger." : "You reached your goal.";
  if (percent >= 75) return `Nearly there: ${plural(remaining, "word")} to go.`;
  if (percent >= 50) return "More than halfway.";
  if (percent >= 20) return "It's taking shape.";
  return "Good start. Keep going.";
}

/** "About 2 min to read", or "About 3 min to say out loud" for speeches. Null for an empty piece. */
export function timeLabel(genre: WritingGenre, words: number): string | null {
  if (words === 0) return null;
  const speech = genre === "speech";
  const minutes = words / (speech ? WORDS_PER_MINUTE_SAY : WORDS_PER_MINUTE_READ);
  const text = minutes < 1 ? "Under a minute" : `About ${Math.round(minutes)} min`;
  return `${text} ${speech ? "to say out loud" : "to read"}`;
}

// ---------------------------------------------------------------------------------------------
// Prompt of the week
// ---------------------------------------------------------------------------------------------

const FIRST_WEEK = "2026-W01";

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Which of `count` prompts belongs to a club week (Monday to Sunday). Steps through the list with a stride that
 * shares no factor with `count`, so neighboring weeks get different genres and nothing repeats until every prompt
 * has had its week.
 */
export function weeklyPromptIndex(count: number, weekKey: string = clubWeekKey()): number {
  if (count <= 1) return 0;
  let stride = Math.max(1, Math.round(count * 0.34));
  while (gcd(stride, count) !== 1) stride += 1;
  const weeks = weeksBetween(FIRST_WEEK, weekKey);
  const step = Number.isFinite(weeks) ? weeks : 0;
  return (((step * stride) % count) + count) % count;
}

// ---------------------------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------------------------

/**
 * The versions to drop so at most `limit` stay: the newest ones win, but `keep` (the version readers see, or one a
 * moderator is looking at) and the newest version are never dropped.
 */
export function versionsToPrune<T extends { number: number }>(
  versions: readonly T[],
  keep: (version: T) => boolean = () => false,
  limit: number = WRITING_LIMITS.versions,
): T[] {
  const newestFirst = [...versions].sort((a, b) => b.number - a.number);
  const kept = new Set(newestFirst.filter((version, index) => index === 0 || keep(version)));
  for (const version of newestFirst) {
    if (kept.size >= limit) break;
    kept.add(version);
  }
  return newestFirst.filter((version) => !kept.has(version));
}

// ---------------------------------------------------------------------------------------------
// Sharing & finishing
// ---------------------------------------------------------------------------------------------

export type Blocker = { field: "title" | "body"; message: string };

/** What is still missing before a piece can go to readers (or be marked finished). Null when it's ready. */
export function readinessBlocker(piece: { title: string; words: number }, purpose: "share" | "finish"): Blocker | null {
  if (piece.title.trim().length < WRITING_LIMITS.titleMin) {
    return { field: "title", message: `Give your piece a title first (at least ${WRITING_LIMITS.titleMin} characters).` };
  }
  if (purpose === "share" && piece.words < WRITING_LIMITS.shareMinWords) {
    return { field: "body", message: `Write a little more before you ask for feedback: at least ${WRITING_LIMITS.shareMinWords} words.` };
  }
  if (piece.words === 0) return { field: "body", message: "Write something before you finish it." };
  return null;
}

// ---------------------------------------------------------------------------------------------
// Links & URL params
// ---------------------------------------------------------------------------------------------

export function draftHref(draftId: string, panel?: WorkspacePanel): string {
  return `/writing/${draftId}${panel ? `?panel=${panel}` : ""}`;
}

export function readerHref(draftId: string): string {
  return `/writing/review/${draftId}`;
}

const first = (raw: string | string[] | undefined) => (Array.isArray(raw) ? raw[0] : raw) ?? "";

export function parseGenre(raw: string | string[] | undefined): WritingGenre | null {
  const value = first(raw);
  return (WRITING_GENRES as readonly string[]).includes(value) ? (value as WritingGenre) : null;
}

export function parseDraftView(raw: string | string[] | undefined): DraftView | null {
  const value = first(raw);
  return (DRAFT_VIEWS as readonly string[]).includes(value) ? (value as DraftView) : null;
}

export function parsePanel(raw: string | string[] | undefined): WorkspacePanel | null {
  const value = first(raw);
  return (WORKSPACE_PANELS as readonly string[]).includes(value) ? (value as WorkspacePanel) : null;
}

/** `?prompt=` value → a prompt id, or null. */
export function parsePromptId(raw: string | string[] | undefined): string | null {
  const value = first(raw);
  return /^wp-\d{3}$/.test(value) ? value : null;
}

/** `?version=` value → a version number, or null. */
export function parseVersionNumber(raw: string | string[] | null | undefined): number | null {
  const value = first(raw ?? undefined);
  return /^[1-9]\d{0,5}$/.test(value) ? Number(value) : null;
}
