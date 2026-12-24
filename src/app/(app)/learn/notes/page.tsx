import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SearchForm } from "@/components/shared/search-form";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { parseSearchQuery } from "@/lib/search/types";
import { normalizeSearch, plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LearnTabs } from "@/modules/learn/components/learn-tabs";
import { NoteCard } from "@/modules/learn/components/note-card";
import { PrintButton } from "@/modules/learn/components/print-button";
import { listNotes } from "@/modules/learn/notes";
import { READING_PRINT_CSS } from "@/modules/learn/print";
import type { LessonNote } from "@/modules/learn/types";

export const metadata: Metadata = { title: "Notes" };

/** Notes come in course order, so a new group starts whenever the course changes. */
function groupByCourse(notes: LessonNote[]) {
  const groups: { course: LessonNote["course"]; notes: LessonNote[] }[] = [];
  for (const note of notes) {
    const last = groups.at(-1);
    if (last && last.course?.id === note.course?.id) last.notes.push(note);
    else groups.push({ course: note.course, notes: [note] });
  }
  return groups;
}

export default async function NotesPage({ searchParams }: PageProps<"/learn/notes">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { q } = await searchParams;
  const typed = normalizeSearch(q);
  const query = parseSearchQuery(q);
  const notes = await listNotes(viewer, { query });
  const terms = query ? [query.phrase, ...query.terms] : [];

  return (
    <>
      <style>{READING_PRINT_CSS}</style>
      <PageHeader title="Notes" emoji="spiral-notepad" tone="sun" rule={false} className="mb-4 sm:mb-5"
        description="Everything you've written next to your lessons, by course."
        actions={notes.length > 0 && <PrintButton label="Print notes" variant="outline" className="print:hidden" />}>
        <p className="flex items-center gap-2 text-sm text-muted-foreground print:hidden"><LockKeyhole aria-hidden className="size-4" />Only you can read your notes</p>
      </PageHeader>
      <div className="print:hidden"><LearnTabs /></div>

      {(notes.length > 0 || typed) && (
        <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-2 print:hidden">
          <SearchForm action="/learn/notes" label="Search your notes" defaultValue={typed} className="max-w-md" />
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {query ? `${plural(notes.length, "note")} found` : typed ? "Type at least two letters to search" : plural(notes.length, "note")}
          </p>
        </div>
      )}

      {notes.length ? (
        <div className="space-y-10">
          {groupByCourse(notes).map(({ course, notes: group }) => (
            <section key={course?.id ?? "unavailable"} aria-labelledby={`notes-${course?.id ?? "unavailable"}`}>
              <h2 id={`notes-${course?.id ?? "unavailable"}`} className="mb-4 flex items-center gap-3 font-display text-xl font-semibold sm:text-2xl">
                {course && <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg print:hidden", tone(course.tone).softBg)}><Emoji name={course.emoji} size={22} decorative /></span>}
                {course?.title ?? "Lessons being updated"}
              </h2>
              {!course && <p className="-mt-2 mb-4 text-sm text-muted-foreground">Your club leaders are working on these lessons. Your notes are safe, and the links come back with the lessons.</p>}
              <ul className="grid gap-4 lg:grid-cols-2 print:block print:space-y-6">
                {group.map((note) => <li key={note.lessonId}><NoteCard note={note} userId={viewer.id} terms={terms} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      ) : query ? (
        <EmptyState emoji="compass" tone="sun" title={`No notes with “${typed}”`} description="Try a shorter word, or a lesson or course title."
          action={<Button asChild variant="outline"><Link href="/learn/notes">Show all notes</Link></Button>} />
      ) : (
        <EmptyState emoji="spiral-notepad" tone="sun" size="lg" title="Your notes will gather here"
          description="Every lesson has a “My notes” box next to the text. Write down an idea or a question: it saves by itself, and only you can read it."
          action={<Button asChild><Link href="/learn">Open a lesson<ArrowRight aria-hidden /></Link></Button>} />
      )}
    </>
  );
}
