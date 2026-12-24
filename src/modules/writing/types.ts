/** Shapes shared by the server, the autosave route and the editor (client-safe, JSON-serializable). */
import type { WritingGenre } from "./constants";

/** What the writer can change while typing. Everything here is autosaved together. */
export type DraftText = {
  title: string;
  body: string;
  genre: WritingGenre;
  /** Null: no word goal. */
  wordTarget: number | null;
};

/** The working text as the server has it. */
export type DraftSnapshot = DraftText & {
  revision: number;
  wordCount: number;
  /** ISO time of the last change. */
  savedAt: string;
};

/** What a version holds and readers get. The word goal is only for the writer. */
export type Writing = Pick<DraftText, "title" | "body" | "genre">;

/** The full text of one saved version (loaded on demand). */
export type VersionText = Writing & { number: number; wordCount: number };

export function sameText(a: DraftText, b: DraftText): boolean {
  return a.body === b.body && a.title === b.title && a.genre === b.genre && a.wordTarget === b.wordTarget;
}

/** One save of one editor: the numbers rise, so the server can tell a late save from a new one. */
export type SaveId = { editor: string; number: number };

/** How many reloads in a row can still be recognized as this tab's own. */
export const MAX_LOST_PAGES = 5;

export function formatSaveId({ editor, number }: SaveId): string {
  return `${editor}:${number}`;
}

export function parseSaveId(value: string | null | undefined): SaveId | null {
  if (!value) return null;
  const [editor, number] = value.split(":");
  return { editor, number: Number(number) || 0 };
}
