"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, Newspaper, PenLine, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { deleteDraftAction, reopenDraftAction, sendToBlogAction } from "../actions";
import { GENRE_META, type WorkspacePanel } from "../constants";
import type { MyDraft } from "../queries";
import { displayTitle, timeLabel } from "../service";
import { GenreChip } from "./chips";
import { CompareDialog, type Comparison } from "./editor-dialogs";
import { claimFocus, moveFocusWith } from "./stage-focus";
import { StagePath } from "./stage-path";
import { copyText, fetchVersion } from "./use-draft-autosave";
import { useReadFeedback } from "./use-read-feedback";
import { WorkspacePanels } from "./workspace-panels";

/** A finished piece: read-only, with the next steps up front (Blog Studio, reopen, start another). */
export function FinishedPiece({ draft, blogBlocked, initialPanel }: { draft: MyDraft; blogBlocked: string | null; initialPanel: WorkspacePanel | null }) {
  const router = useRouter();
  const reopen = useServerAction();
  const [panel, setPanel] = useState<WorkspacePanel>(initialPanel ?? (draft.reviews.length > 0 ? "feedback" : "versions"));
  const newFeedback = useReadFeedback(draft, panel === "feedback");
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [comparing, setComparing] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const { title, body, genre, wordCount } = draft.snapshot;

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (claimFocus(draft.id)) heading.current?.focus();
  }, [draft.id]);

  return (
    <>
      <PageHeader
        size="compact"
        title={displayTitle(title)}
        emoji={GENRE_META[genre].emoji}
        tone={GENRE_META[genre].tone}
        breadcrumb={[{ label: "Writing Lab", href: "/writing" }, { label: displayTitle(title) }]}
        actions={<StagePath stage="finished" hadReaders={draft.versions.some((version) => version.wasShared)} onBlog={draft.blogHref !== null} />}
        className="mb-5 pb-5 sm:mb-6 sm:pb-5"
      />

      <section aria-labelledby="finished-title" className="mb-6 flex flex-col gap-4 rounded-xl bg-leaf-soft/70 p-4 ring-1 ring-leaf/30 ring-inset sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 text-sm leading-relaxed">
          <h2 ref={heading} id="finished-title" tabIndex={-1} className="font-display text-lg font-semibold outline-none">
            {draft.finishedAt ? `Finished on ${formatClub(draft.finishedAt, "MMMM d, yyyy")}` : "Finished"}
          </h2>
          <p className="mt-0.5 text-foreground/80">
            {draft.blogHref
              ? "A copy is in Blog Studio. Changes you make here don't change that copy."
              : (blogBlocked ?? "Only you can read it here. To publish it, send a copy to Blog Studio: it stays a private draft until you submit it and a reviewer approves it.")}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {draft.blogHref ? (
            <Button asChild size="lg">
              <Link href={draft.blogHref}>
                Open in Blog Studio
                <ArrowUpRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          ) : (
            !blogBlocked && (
              <ConfirmDialog
                emoji="newspaper"
                title="Send a copy to Blog Studio?"
                description="It becomes a private blog draft with this title and text. You can add a cover and topics there. Nothing is public until you submit it and a reviewer approves it."
                confirmLabel="Send the copy"
                trigger={
                  <Button type="button" size="lg">
                    <Newspaper aria-hidden data-icon="inline-start" />
                    Send to Blog Studio
                  </Button>
                }
                onConfirm={async () => {
                  const result = await sendToBlogAction(draft.id);
                  if (result.ok) router.push(result.data.href);
                  return result;
                }}
              />
            )
          )}
          <Button type="button" size="lg" variant="outline" disabled={reopen.pending} aria-busy={reopen.pending || undefined} onClick={() => reopen.run(() => reopenDraftAction(draft.id), { onSuccess: () => moveFocusWith(draft.id) })}>
            {reopen.pending ? <Spinner aria-hidden data-icon="inline-start" /> : <PenLine aria-hidden data-icon="inline-start" />}
            Reopen
          </Button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0">
          <article aria-label={displayTitle(title)} className="rounded-xl bg-card px-5 py-6 shadow-xs ring-1 ring-foreground/8 sm:px-8 sm:py-8">
            <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
              <GenreChip genre={genre} />
              <span>{plural(wordCount, "word")}</span>
              <span>{timeLabel(genre, wordCount)}</span>
            </div>
            <Markdown source={body} />
          </article>
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="ghost" size="sm" onClick={() => void copyText(title, body)}>
              <Copy aria-hidden data-icon="inline-start" />
              Copy all text
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/writing/new">
                <Plus aria-hidden data-icon="inline-start" />
                Start another piece
              </Link>
            </Button>
            <ConfirmDialog
              destructive
              title="Delete this piece?"
              description={
                draft.blogHref
                  ? "This deletes the text here, its versions, and its feedback. The copy in Blog Studio stays. It can't be undone."
                  : "This deletes the text, its versions, and its feedback. It can't be undone."
              }
              confirmLabel="Delete it"
              trigger={
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                  <Trash2 aria-hidden data-icon="inline-start" />
                  Delete
                </Button>
              }
              onConfirm={async () => {
                const result = await deleteDraftAction(draft.id);
                if (result.ok) router.replace("/writing");
                return result;
              }}
            />
          </div>
        </div>
        <aside aria-label="Feedback and versions" className="min-w-0 lg:sticky lg:top-20">
          <WorkspacePanels
            draft={draft}
            genre={genre}
            panel={panel}
            onPanelChange={setPanel}
            newFeedback={newFeedback}
            onCompare={(number) => {
              opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              setComparison({ number, loaded: fetchVersion(draft.id, number) });
              setComparing(true);
            }}
          />
        </aside>
      </div>
      <CompareDialog open={comparing} onOpenChange={setComparing} returnFocus={opener} comparison={comparison} now={{ title, body, genre }} pending={false} />
    </>
  );
}
