"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, CloudUpload, LockKeyhole, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { saveNoteAction } from "../actions";
import { NOTE_MAX } from "../constants";
import { createNoteAutosave, type NoteAutosave, type NoteBackup, type NoteBackupStore, type NoteState } from "../note-autosave";
import type { SavedNote } from "../types";

/** Unsaved text for one member and lesson. It lives in this browser tab only and goes away once it's saved. */
function tabBackup(key: string): NoteBackupStore {
  return {
    read() {
      try {
        const kept: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
        const backup = kept as NoteBackup | null;
        return backup && typeof backup.text === "string" ? { text: backup.text, basedOn: backup.basedOn ?? null } : null;
      } catch {
        return null;
      }
    },
    write(backup) {
      try {
        sessionStorage.setItem(key, JSON.stringify(backup));
      } catch {
        // Storage can be full or blocked; the text is still on screen and still being saved.
      }
    },
    clear() {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Nothing to clean up without storage.
      }
    },
  };
}

/** Without a session, the proxy sends the request to the sign-in page and the action never gets to answer. */
async function isSignedOut(): Promise<boolean> {
  try {
    const response = await fetch("/learn/notes", { method: "HEAD", redirect: "manual", cache: "no-store" });
    return response.type === "opaqueredirect";
  } catch {
    return false;
  }
}

/** Stays with the member the page was opened for, also when it's rendered again for someone who signed in later. */
function useNoteAutosave({ userId, lessonId, initial }: LessonNotesProps) {
  const [autosave] = useState(() => createNoteAutosave({
    initial,
    save: async (note, leaving) => {
      try {
        return await saveNoteAction({ lessonId, account: userId, ...note }, leaving);
      } catch (error) {
        if (await isSignedOut()) return { ok: true, data: { status: "signed-out" } };
        throw error;
      }
    },
    backup: tabBackup(`lesson-note:${userId}:${lessonId}`),
  }));
  const state = useSyncExternalStore(autosave.subscribe, autosave.getState, autosave.getState);

  useEffect(() => {
    autosave.start();
    const flush = () => autosave.flush();
    const warn = (event: BeforeUnloadEvent) => {
      if (!autosave.hasUnsavedText()) return;
      // The save goes out while the browser asks, so either answer keeps the text.
      autosave.flush();
      event.preventDefault();
    };
    // Also on the way back: perhaps they signed in again in another tab or window.
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("focus", flush);
    window.addEventListener("online", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("focus", flush);
      window.removeEventListener("online", flush);
      window.removeEventListener("beforeunload", warn);
      autosave.stop();
    };
  }, [autosave]);

  return { autosave, state };
}

const savedLabel = (savedAt: string) => `Saved ${formatClub(savedAt, "MMM d, h:mm a")}`;

/** Why saving stopped, and the way forward: for the note's owner, or for whoever signed in after them. */
const STOPPED = {
  "signed-out": {
    title: "Not saved: you're signed out.",
    help: "Sign in again in another tab, then come back here. Your text stays on this page.",
  },
  "other-account": {
    title: "Not saved: this page was opened with another account.",
    help: "Sign in with that account in another tab, then come back here. Or reload the page to see your own note.",
  },
};

/** What screen readers hear. "Saving…" is left out: it would interrupt after every pause in typing. */
function announcement(state: NoteState): string {
  if (state.status === "retrying") return `Couldn't save your note. Trying again. ${state.problem ?? ""}`.trim();
  if (state.status === "too-long") return `Your note is too long to save. Shorten it by ${plural(state.text.length - NOTE_MAX, "character")}.`;
  if (state.status === "signed-out" || state.status === "other-account") return `${STOPPED[state.status].title} ${STOPPED[state.status].help}`;
  return state.status === "saved" && state.savedAt ? "Note saved." : "";
}

function NoteStatusLine({ state }: { state: NoteState }) {
  const line = "inline-flex min-w-0 items-start gap-1.5";
  const icon = "mt-px size-3.5 shrink-0";
  switch (state.status) {
    case "saving":
      return <span className={line}><CloudUpload aria-hidden className={icon} />Saving…</span>;
    case "retrying":
      return (
        <span className={cn(line, "font-medium text-destructive")}>
          <CircleAlert aria-hidden className={icon} />
          <span>Couldn&apos;t save, retrying…{state.problem && <span className="mt-0.5 block font-normal">{state.problem}</span>}</span>
        </span>
      );
    case "too-long":
      return (
        <span className={cn(line, "font-medium text-destructive")}>
          <CircleAlert aria-hidden className={icon} />
          Shorten it by {plural(state.text.length - NOTE_MAX, "character")} to save it
        </span>
      );
    case "conflict":
      return <span className={cn(line, "font-medium text-sun-ink")}><CircleAlert aria-hidden className={icon} />Not saved yet: choose a version</span>;
    case "signed-out":
    case "other-account":
      return (
        <span className={cn(line, "font-medium text-destructive")}>
          <CircleAlert aria-hidden className={icon} />
          <span>{STOPPED[state.status].title}<span className="mt-0.5 block font-normal">{STOPPED[state.status].help}</span></span>
        </span>
      );
    default:
      return state.savedAt
        ? <span className={line}><CircleCheck aria-hidden className={cn(icon, "text-leaf-ink")} />{savedLabel(state.savedAt)}</span>
        : <span className={line}><LockKeyhole aria-hidden className={icon} />Only you can see your notes</span>;
  }
}

function VersionChoice({ autosave, state }: { autosave: NoteAutosave; state: NoteState }) {
  if (!state.other) return null;
  return (
    <div role="alert" className="mt-3 rounded-lg bg-sun-soft p-3 text-sm ring-1 ring-sun/50 ring-inset">
      <p className="font-semibold">You also changed this note somewhere else</p>
      <p className="mt-1 text-muted-foreground">{savedLabel(state.other.savedAt)}:</p>
      <p tabIndex={0} aria-label="The other version" className="mt-1 max-h-28 overflow-y-auto rounded-md bg-card/80 p-2 text-sm whitespace-pre-wrap wrap-anywhere">{state.other.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={autosave.keepMine}>Keep the text above</Button>
        <Button type="button" size="sm" variant="outline" onClick={autosave.takeOther}>Use the other version</Button>
      </div>
    </div>
  );
}

function NoteEditor({ autosave, state, ready, className, textareaClassName }: {
  autosave: NoteAutosave; state: NoteState;
  /** False until the page is interactive, so nothing typed before that can get lost. */
  ready: boolean;
  className?: string; textareaClassName?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <Textarea
        aria-label="Notes for this lesson"
        aria-describedby={`${id}-status`}
        aria-invalid={state.status === "too-long" ? true : undefined}
        value={state.text}
        readOnly={!ready}
        placeholder="Write down an idea, a question, or something to try…"
        onChange={(event) => autosave.edit(event.target.value)}
        onBlur={() => autosave.flush()}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
            event.preventDefault();
            autosave.flush();
          }
        }}
        className={cn("resize-none bg-background/60 leading-relaxed md:text-[0.9375rem]", textareaClassName)}
      />
      <div id={`${id}-status`} className="mt-2 flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <NoteStatusLine state={state} />
        {state.text.length > NOTE_MAX * 0.8 && (
          <span className={cn("shrink-0 tabular-nums", state.text.length > NOTE_MAX && "font-semibold text-destructive")}>
            {state.text.length.toLocaleString("en-US")}/{NOTE_MAX.toLocaleString("en-US")}
          </span>
        )}
      </div>
      <VersionChoice autosave={autosave} state={state} />
    </div>
  );
}

export type LessonNotesProps = {
  /** Whose page this is. Saves carry it, so they can't land in the note of someone who signed in later. */
  userId: string;
  lessonId: string;
  initial: SavedNote | null;
};

const subscribeToNothing = () => () => {};

/**
 * The member's private note for one lesson, saved while they type. On wide screens it sits next to the text; on
 * smaller ones a "Notes" button opens the same note in a sheet, so the reader never loses their place. Give it a
 * `key` with the lesson id only: unsaved text has to stay on screen when the page is rendered for another account.
 */
export function LessonNotes(props: LessonNotesProps) {
  const { autosave, state } = useNoteAutosave(props);
  const ready = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const attention = state.status !== "saved" && state.status !== "saving";

  return (
    <>
      <p role="status" className="sr-only">{announcement(state)}</p>
      <section aria-labelledby="lesson-notes-title" className="hidden rounded-2xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 xl:block print:hidden">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="lesson-notes-title" className="flex items-center gap-2 font-display text-lg font-semibold">
            <NotebookPen aria-hidden className="size-4 text-primary" />
            My notes
          </h2>
          <Link href="/learn/notes" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">All notes</Link>
        </div>
        <NoteEditor autosave={autosave} state={state} ready={ready} textareaClassName="max-h-[38svh] min-h-36" />
      </section>

      <Sheet>
        <SheetTrigger asChild>
          <Button type="button" size="lg" className="fixed right-4 bottom-4 z-30 h-12 rounded-full px-5 shadow-lg xl:hidden print:hidden">
            <NotebookPen aria-hidden data-icon="inline-start" />
            Notes
            {(attention || state.text) && (
              <span className={cn("size-2 rounded-full", attention ? "bg-sun ring-2 ring-sun/40" : "bg-primary-foreground/80")}>
                <span className="sr-only">{attention ? "(needs your attention)" : "(you have a note)"}</span>
              </span>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="mx-auto max-h-[85svh] max-w-2xl gap-0 rounded-t-2xl print:hidden">
          <SheetHeader className="pb-3">
            <SheetTitle className="flex items-center gap-2 text-xl font-semibold">
              <NotebookPen aria-hidden className="size-5 text-primary" />
              My notes
            </SheetTitle>
            <SheetDescription>
              Only you can see these. Find them all under <Link href="/learn/notes" className="font-medium text-primary underline-offset-4 hover:underline">Notes</Link>.
            </SheetDescription>
          </SheetHeader>
          <NoteEditor autosave={autosave} state={state} ready={ready} className="overflow-y-auto px-4 pt-1 pb-5" textareaClassName="h-[38svh] field-sizing-fixed" />
        </SheetContent>
      </Sheet>
    </>
  );
}
