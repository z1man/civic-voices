/**
 * Autosave for one lesson note, without React so its rules can be tested. The text on screen is never replaced
 * or dropped unless the member chooses so: failed saves are retried, saves go out one at a time, a note that changed
 * somewhere else waits for a decision, and saving stops when the page's owner isn't the one signed in anymore.
 */
import type { ActionResult } from "@/lib/actions";
import { NOTE_MAX } from "./constants";
import type { NoteSaveResult, SavedNote } from "./types";

export type NoteStatus =
  /** The server has this text (or there is nothing to keep yet). */
  | "saved"
  /** Newer text is waiting for a pause in typing, or on its way. */
  | "saving"
  /** The last attempt failed and another one is scheduled. */
  | "retrying"
  /** Paused until the text is shorter. */
  | "too-long"
  /** Paused until the member picks one of two versions. */
  | "conflict"
  /** Stopped until the page's owner is signed in again. Nothing retries by itself, only `flush` when they come back. */
  | "signed-out"
  | "other-account";

export type NoteState = {
  text: string;
  status: NoteStatus;
  /** When the stored note was saved (ISO), or null when nothing is stored. */
  savedAt: string | null;
  /** The server's reason for the last failed attempt, if it gave one. */
  problem: string | null;
  /** The version saved somewhere else, while the member still has to choose. */
  other: SavedNote | null;
};

/** Unsaved text kept in the browser tab, so it survives a reload. */
export type NoteBackup = { text: string; basedOn: string | null };
export type NoteBackupStore = { read: () => NoteBackup | null; write: (backup: NoteBackup) => void; clear: () => void };

export type NoteAutosaveOptions = {
  initial: SavedNote | null;
  /** `leaving` marks the last save of a visit. */
  save: (note: { body: string; basedOn: string | null }, leaving: boolean) => Promise<ActionResult<NoteSaveResult>>;
  backup: NoteBackupStore;
};

export const TYPING_PAUSE_MS = 1_000;
/** Someone who never stops typing still gets a save this often. */
export const LONGEST_WAIT_MS = 10_000;
export const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000];

export function createNoteAutosave({ initial, save, backup }: NoteAutosaveOptions) {
  const listeners = new Set<() => void>();
  /** What the server has, as far as this tab knows. */
  let stored = { body: initial?.body ?? "", savedAt: initial?.savedAt ?? null };
  let state: NoteState = { text: stored.body, status: "saved", savedAt: stored.savedAt, problem: null, other: null };

  let timer: ReturnType<typeof setTimeout> | null = null;
  let waitingSince: number | null = null;
  let sending: string | null = null;
  /** Texts whose save got no answer: any of them may have reached the server anyway. */
  const unanswered = new Set<string>();
  let failures = 0;
  /** Saved changes that the pages listing notes don't show yet. */
  let unlisted = false;
  let leaving = false;

  function update(patch: Partial<NoteState>) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  function cancelTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function schedule(delay: number) {
    cancelTimer();
    timer = setTimeout(send, delay);
  }

  /** Remember the current text in the tab while the server doesn't have it. */
  function keepBackup() {
    if (state.text === stored.body) backup.clear();
    else backup.write({ text: state.text, basedOn: stored.savedAt });
  }

  function isPaused() {
    return state.status === "conflict" || state.status === "too-long";
  }

  function send() {
    cancelTimer();
    waitingSince = null;
    if (sending !== null || isPaused()) return;
    if (state.text === stored.body) {
      update({ status: "saved", problem: null });
      return;
    }
    const body = state.text;
    const last = leaving;
    sending = body;
    if (state.status !== "retrying") update({ status: "saving" });
    save({ body, basedOn: stored.savedAt }, last).then(
      (result) => {
        sending = null;
        if (!result.ok) retryLater(result.error);
        else if (result.data.status === "saved") accept({ body, savedAt: result.data.savedAt }, last);
        else if (result.data.status === "conflict") meet(result.data.note, last);
        else stopSaving(result.data.status);
      },
      () => {
        sending = null;
        unanswered.add(body);
        retryLater(null);
      },
    );
  }

  /** The server has `note` now. Text typed since goes out next. */
  function accept(note: { body: string; savedAt: string | null }, listed: boolean) {
    stored = note;
    failures = 0;
    unanswered.clear();
    unlisted = !listed;
    keepBackup();
    if (state.text === note.body) {
      update({ status: "saved", savedAt: note.savedAt, problem: null });
      if (leaving) refreshLists();
      return;
    }
    update({ status: state.text.length > NOTE_MAX ? "too-long" : "saving", savedAt: note.savedAt, problem: null });
    if (leaving) send();
    else if (!timer) schedule(TYPING_PAUSE_MS);
  }

  /** The stored note is not the one this text was built on. */
  function meet(theirs: SavedNote, listed: boolean) {
    // The same text, or this tab's own save whose answer got lost: nothing to decide.
    if (theirs.body === state.text || unanswered.has(theirs.body)) {
      accept(theirs, listed);
      return;
    }
    cancelTimer();
    update({ status: "conflict", other: theirs, problem: null });
  }

  function stopSaving(status: "signed-out" | "other-account") {
    cancelTimer();
    failures = 0;
    if (!isPaused()) update({ status, problem: null });
  }

  function retryLater(problem: string | null) {
    failures += 1;
    if (isPaused()) return;
    update({ status: "retrying", problem });
    if (!leaving) schedule(RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length) - 1]);
  }

  function refreshLists() {
    if (!unlisted) return;
    unlisted = false;
    // Nothing changes in the database; the action refreshes the pages that list notes.
    save({ body: stored.body, basedOn: stored.savedAt }, true).catch(() => {});
  }

  function edit(text: string) {
    update({ text });
    keepBackup();
    if (state.status === "conflict") return;
    if (text.length > NOTE_MAX) {
      cancelTimer();
      update({ status: "too-long" });
      return;
    }
    if (text === stored.body && sending === null) {
      cancelTimer();
      failures = 0;
      update({ status: "saved", problem: null });
      return;
    }
    // Typing on doesn't sign the owner in again.
    if (state.status === "signed-out" || state.status === "other-account") return;
    // While saves are failing, the retry timer decides when the next attempt goes out.
    if (failures > 0) {
      update({ status: "retrying" });
      if (!timer && sending === null) schedule(RETRY_DELAYS_MS[0]);
      return;
    }
    const now = Date.now();
    waitingSince ??= now;
    update({ status: "saving" });
    schedule(Math.max(0, Math.min(TYPING_PAUSE_MS, waitingSince + LONGEST_WAIT_MS - now)));
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    edit,
    /** Save right away (leaving the field, hiding the tab or returning to it, coming back online). */
    flush() {
      if (state.text !== stored.body) send();
    },
    /** True while closing the page would lose something. */
    hasUnsavedText: () => state.text !== stored.body,
    /** Conflict: keep the text on screen and replace the other version. */
    keepMine() {
      if (!state.other) return;
      stored = state.other;
      failures = 0;
      keepBackup();
      update({ status: state.text.length > NOTE_MAX ? "too-long" : "saving", savedAt: stored.savedAt, other: null });
      send();
    },
    /** Conflict: show the other version instead of the text on screen. */
    takeOther() {
      if (!state.other) return;
      stored = state.other;
      failures = 0;
      backup.clear();
      update({ text: stored.body, status: "saved", savedAt: stored.savedAt, problem: null, other: null });
    },
    /** The note is on screen: bring back text that a reload interrupted. */
    start() {
      leaving = false;
      const kept = backup.read();
      if (!kept || kept.text === state.text) return;
      if (kept.text === stored.body) {
        backup.clear();
      } else if (kept.basedOn === stored.savedAt || stored.savedAt === null) {
        edit(kept.text);
      } else {
        update({ text: kept.text, status: "conflict", other: { body: stored.body, savedAt: stored.savedAt } });
      }
    },
    /** The member left the lesson: save what's left. A save that fails now stays in the tab's backup. */
    stop() {
      leaving = true;
      cancelTimer();
      if (sending !== null) return;
      if (state.text !== stored.body) send();
      else refreshLists();
    },
  };
}

export type NoteAutosave = ReturnType<typeof createNoteAutosave>;
