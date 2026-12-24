import { readWorkLink } from "../service";
import type { Backup, Kept } from "./draft-saver";

/**
 * Unsaved text in this browser (`localStorage`), so a closed tab or a lost connection doesn't cost a student their work.
 * School computers are shared, so a copy
 * - belongs to one account and one assignment, and is only ever read for that account;
 * - goes as soon as that text is saved or turned in, or the student chose the other version;
 * - is kept for 48 hours at most. `ForgetOldCopies` clears what nobody came back for, whoever signs in next.
 * Every editor has its own entry: two tabs with the same assignment don't overwrite each other's text.
 */

const PREFIX = "civic-voices:class-work:";
export const KEEP_HOURS = 48;
const KEEP_MS = KEEP_HOURS * 3_600_000;

export type CopyRef = { userId: string; assignmentId: string };

export const copyKey = ({ userId, assignmentId }: CopyRef): string => `${PREFIX}${userId}:${assignmentId}`;

const isText = (value: unknown): value is string => typeof value === "string";

function isCurrent(value: unknown): value is Kept {
  const kept = value as Partial<Kept> | null;
  if (!kept || !isText(kept.id) || !isText(kept.body) || !isText(kept.link) || typeof kept.at !== "number") return false;
  if (!Array.isArray(kept.basedOn) || !kept.basedOn.every(isText)) return false;
  // In both directions, so a clock that was wrong when the text was kept doesn't make it last.
  return Math.abs(Date.now() - kept.at) < KEEP_MS;
}

function readList(storage: Storage, key: string): Kept[] {
  try {
    const list: unknown = JSON.parse(storage.getItem(key) ?? "[]");
    return Array.isArray(list) ? list.filter(isCurrent).sort((a, b) => b.at - a.at) : [];
  } catch {
    return [];
  }
}

function writeList(storage: Storage, key: string, list: Kept[]): void {
  if (list.length > 0) storage.setItem(key, JSON.stringify(list));
  else storage.removeItem(key);
}

/** Private windows and full storage simply go without copies on this device. */
function withStorage<T>(task: (storage: Storage) => T): T | null {
  try {
    return task(window.localStorage);
  } catch {
    return null;
  }
}

function change(key: string, update: (list: Kept[]) => Kept[]): void {
  withStorage((storage) => writeList(storage, key, update(readList(storage, key))));
}

export function deviceCopy(ref: CopyRef): Backup {
  const key = copyKey(ref);
  return {
    list: () => withStorage((storage) => readList(storage, key)) ?? [],
    write: (kept) => change(key, (list) => [kept, ...list.filter(({ id }) => id !== kept.id)]),
    remove: (gone) => change(key, (list) => list.filter(({ id }) => id !== gone)),
  };
}

/** This text is stored on the server, perhaps from another device, so the same text isn't needed here anymore. */
export function forgetStoredCopy(ref: CopyRef, stored: { body: string; linkUrl: string | null }): void {
  change(copyKey(ref), (list) => list.filter((kept) => kept.body !== stored.body || (readWorkLink(kept.link) ?? null) !== stored.linkUrl));
}

/** Copies of any account that are older than 48 hours. */
export function forgetOldCopies(): void {
  withStorage((storage) => {
    for (const key of Object.keys(storage)) {
      if (key.startsWith(PREFIX)) writeList(storage, key, readList(storage, key));
    }
  });
}
