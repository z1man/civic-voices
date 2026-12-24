"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowUpRight, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { HighlightText } from "@/components/shared/highlight-text";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { deleteNoteAction } from "../actions";
import type { LessonNote } from "../types";

const isLong = (body: string) => body.length > 420 || body.split("\n").length > 8;

/** One of the member's own notes: read it, open its lesson to edit it, or delete it. */
export function NoteCard({ note, userId, terms = [] }: {
  note: LessonNote;
  /** Whose page this is (see `LessonNotes`). */
  userId: string;
  terms?: string[];
}) {
  const id = useId();
  const long = isLong(note.body);
  // A search may have matched further down, so results start unfolded.
  const [open, setOpen] = useState(terms.length > 0);
  return (
    <article aria-labelledby={`${id}-title`} className="flex h-full flex-col rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 print:h-auto print:break-inside-avoid print:p-0 print:shadow-none print:ring-0">
      <header>
        <h3 id={`${id}-title`} className="font-display text-lg leading-snug font-semibold">
          {note.lesson ? (
            <Link href={note.lesson.href} className="underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50">
              <HighlightText text={note.lesson.title} query={terms} />
            </Link>
          ) : "A lesson that isn't available right now"}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">Edited <RelativeTime date={note.updatedAt} /></p>
      </header>
      <p id={`${id}-text`} className={cn("mt-3 text-[0.9375rem] leading-relaxed whitespace-pre-wrap wrap-anywhere", long && !open && "line-clamp-8 print:line-clamp-none")}>
        <HighlightText text={note.body} query={terms} />
      </p>
      <footer className="mt-auto flex flex-wrap items-center gap-1 pt-4 print:hidden">
        {note.lesson && (
          <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-primary hover:text-primary">
            <Link href={note.lesson.href}>Open lesson<span className="sr-only"> {note.lesson.title}</span><ArrowUpRight aria-hidden data-icon="inline-end" /></Link>
          </Button>
        )}
        {long && (
          <Button type="button" variant="ghost" size="sm" aria-expanded={open} aria-controls={`${id}-text`} onClick={() => setOpen(!open)} className={cn(!note.lesson && "-ml-2.5")}>
            {open ? "Show less" : "Show all"}
          </Button>
        )}
        <ConfirmDialog destructive title="Delete this note?" description="It will be gone for good. The lesson and your progress stay as they are." confirmLabel="Delete note"
          trigger={(
            <Button type="button" variant="ghost" size="sm" className="ml-auto text-muted-foreground">
              <Trash2 aria-hidden data-icon="inline-start" />Delete<span className="sr-only"> note{note.lesson && ` on ${note.lesson.title}`}</span>
            </Button>
          )}
          onConfirm={() => deleteNoteAction({ lessonId: note.lessonId, account: userId })} />
      </footer>
    </article>
  );
}
