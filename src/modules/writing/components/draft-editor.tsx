"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenText, Clock3, Copy, Download, Eye, EyeOff, History, Lightbulb, LockKeyhole, MessageCircleHeart, MoreHorizontal, PanelRightClose, PanelRightOpen, Send, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { celebrate } from "@/components/shared/celebrate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { useReady } from "@/hooks/use-ready";
import { useServerAction } from "@/hooks/use-server-action";
import { cn } from "@/lib/utils";
import {
  askForFeedbackAction,
  deleteDraftAction,
  finishDraftAction,
  resolveConflictAction,
  restoreVersionAction,
  saveVersionAction,
  takeBackAction,
  type EditorResult,
} from "../actions";
import type { AutosaveState } from "../autosave";
import { GENRE_META, WRITING_LIMITS, type WorkspacePanel } from "../constants";
import type { ReplacedText } from "../mutations";
import type { MyDraft } from "../queries";
import { countWords, displayTitle, readerHref, readinessBlocker, sameWriting, type Blocker } from "../service";
import { DiffView } from "./diff-view";
import { CompareDialog, SaveVersionDialog, ShareDialog, type Comparison } from "./editor-dialogs";
import { GoalCard } from "./goal-card";
import { SaveStatus } from "./save-status";
import { claimFocus, moveFocusWith } from "./stage-focus";
import { StagePath } from "./stage-path";
import { TitleField } from "./title-field";
import { copyText, fetchVersion, useDraftAutosave } from "./use-draft-autosave";
import { useReadFeedback } from "./use-read-feedback";
import { WorkspacePanels } from "./workspace-panels";

export type DraftEditorProps = {
  draft: MyDraft;
  /** Why this account can't share (null when it can). */
  sharingBlocked: string | null;
  /** This writer's pieces wait for a moderator first. */
  needsApproval: boolean;
  initialPanel: WorkspacePanel | null;
};

const CHOOSE_FIRST = "First choose which text to go on with. Both are safe.";

const NARROW = "(max-width: 1023px)";

/** On a phone, the three buttons share one row; on the narrowest ones, they need two. */
const BAR_BUTTON = "max-sm:flex-1 max-sm:px-1.5 max-[24rem]:px-1 max-[24rem]:text-[0.8125rem]";
/** True below the `lg` breakpoint, where the side panel becomes a sheet. */
function useIsNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

function downloadText(title: string, body: string) {
  const url = URL.createObjectURL(new Blob([`# ${displayTitle(title)}\n\n${body}\n`], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${displayTitle(title).replace(/[^\p{L}\p{N} -]+/gu, "").trim().replace(/\s+/g, "-").slice(0, 60) || "draft"}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------------------------
// Notices above the text
// ---------------------------------------------------------------------------------------------

/** The version that is with readers, what that means right now, and how to undo it. */
function ShareNotice({ draft, changedSince, onShareAgain, onTakeBack }: { draft: MyDraft; changedSince: boolean; onShareAgain: () => void; onTakeBack: () => void }) {
  const { share } = draft;
  if (!share) return null;
  const copy = {
    published: {
      Icon: Eye,
      title: `Version ${share.version} is with readers`,
      text: "Every member can read it until you take it back. What you change here stays private.",
      className: "bg-sky-soft/70 ring-sky/30",
      icon: "text-sky-ink",
    },
    pending: {
      Icon: Clock3,
      title: `Version ${share.version} is waiting for approval`,
      text: "A moderator reads it before members can. For now only you and moderators can open it.",
      className: "bg-sun-soft/70 ring-sun/40",
      icon: "text-sun-ink",
    },
    hidden: {
      Icon: EyeOff,
      title: `A moderator hid version ${share.version}`,
      text: "Members can't read it. Change what needs changing, then share again and a moderator will take another look.",
      className: "bg-coral-soft/70 ring-coral/30",
      icon: "text-coral-ink",
    },
    rejected: {
      Icon: EyeOff,
      title: `Version ${share.version} wasn't approved`,
      text: "Members can't read it. Change what needs changing, then share again and a moderator will take another look.",
      className: "bg-coral-soft/70 ring-coral/30",
      icon: "text-coral-ink",
    },
  }[share.status];
  return (
    <section aria-label="Sharing" className={cn("mb-5 flex flex-col gap-3 rounded-xl p-4 ring-1 ring-inset sm:flex-row sm:items-center sm:justify-between", copy.className)}>
      <div className="flex min-w-0 items-start gap-3">
        <copy.Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", copy.icon)} />
        <div className="min-w-0 text-sm leading-relaxed">
          <p className="font-semibold">{copy.title}</p>
          <p className="text-foreground/80">{copy.text}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-1.5">
        <Button asChild size="sm" variant="ghost">
          <Link href={readerHref(draft.id)}>What readers see</Link>
        </Button>
        {changedSince && (
          <Button type="button" size="sm" variant="outline" onClick={onShareAgain}>
            Share my latest text
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" onClick={onTakeBack}>
          <Undo2 aria-hidden data-icon="inline-start" />
          Take it back
        </Button>
      </div>
    </section>
  );
}

function ConflictNotice({ state, pending, onKeep }: { state: AutosaveState; pending: boolean; onKeep: (keep: "mine" | "theirs") => void }) {
  const { conflict, text } = state;
  if (!conflict) return null;
  return (
    <section role="alert" data-conflict className="mb-5 rounded-xl bg-sun-soft p-4 text-sm ring-1 ring-sun/50 ring-inset sm:p-5">
      <div className="flex items-start gap-3">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-sun-ink" />
        <div className="min-w-0 flex-1 leading-relaxed">
          <h2 className="font-display text-base font-semibold">This piece changed somewhere else</h2>
          <p className="mt-1">
            Another tab or device saved newer text <RelativeTime date={conflict.savedAt} />. Saving is paused here so nothing gets overwritten. Pick the text
            you want to go on with. The other one is saved as a version, so you can&apos;t lose either.
          </p>
          <details className="mt-3">
            <summary className="w-fit cursor-pointer rounded-md font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              See how they differ
            </summary>
            <div tabIndex={0} role="region" aria-label="Differences" className="mt-2 max-h-72 overflow-y-auto rounded-lg bg-card p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <p className="mb-2 text-xs text-muted-foreground">From the newer text to the text in this tab:</p>
              <DiffView before={`${conflict.title}\n\n${conflict.body}`} after={`${text.title}\n\n${text.body}`} />
            </div>
          </details>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => onKeep("mine")}>
              {pending && <Spinner aria-hidden data-icon="inline-start" />}
              Keep the text in this tab
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onKeep("theirs")}>
              Use the newer text
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// The editor
// ---------------------------------------------------------------------------------------------

/** A calm place to write one piece: autosave, a word goal, the prompt and tips at hand, versions, and the way to readers. */
export function DraftEditor({ draft, sharingBlocked, needsApproval, initialPanel }: DraftEditorProps) {
  const router = useRouter();
  const { autosave, editor, state } = useDraftAutosave(draft.id, draft.snapshot);
  const { text } = state;
  const countedBody = useDeferredValue(text.body);
  const words = useMemo(() => countWords(countedBody), [countedBody]);
  const root = useRef<HTMLDivElement>(null);
  const ready = useReady();

  const narrow = useIsNarrow();
  const [panel, setPanel] = useState<WorkspacePanel>(initialPanel ?? "prompt");
  const [sheetOpen, setSheetOpen] = useState(initialPanel !== null);
  const [focused, setFocused] = useState(false);
  // A notification for this piece was opened while already writing it: only the `?panel=` in the address changed.
  const [requestedPanel, setRequestedPanel] = useState(initialPanel);
  if (initialPanel !== requestedPanel) {
    setRequestedPanel(initialPanel);
    if (initialPanel) {
      setPanel(initialPanel);
      setSheetOpen(true);
      setFocused(false);
    }
  }

  const [dialog, setDialog] = useState<"version" | "share" | "finish" | "take-back" | "delete" | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [comparing, setComparing] = useState(false);
  const replacing = useServerAction<ReplacedText>();
  const opener = useRef<HTMLElement | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  const takenBack = useRef(false);
  const sheetOpener = useRef<HTMLElement | null>(null);

  const genre = GENRE_META[text.genre];

  const newFeedback = useReadFeedback(draft, panel === "feedback" && !focused && (sheetOpen || !narrow));

  // Just reopened: go on in the text.
  useEffect(() => {
    if (claimFocus(draft.id)) goTo("body");
  }, [draft.id]);

  // The same once a text is chosen: the notice with its buttons is gone, and the box can be used again.
  const settled = useRef(false);
  useEffect(() => {
    if (replacing.pending || !settled.current) return;
    settled.current = false;
    goTo("body");
  }, [replacing.pending]);

  /** Save first, then act on exactly the text on screen. */
  async function withSavedText<T>(action: (revision: number) => Promise<EditorResult<T>>): Promise<EditorResult<T>> {
    if (!(await autosave.flush())) {
      return { ok: false, error: autosave.getState().conflict ? CHOOSE_FIRST : "Your latest words aren't saved yet, so this has to wait a moment. Please try again." };
    }
    const result = await action(autosave.getState().revision);
    if (!result.ok && result.current) autosave.reconcile(result.current);
    return result;
  }

  function goTo(field: Blocker["field"]) {
    root.current?.querySelector<HTMLElement>(`textarea[name="${field}"]`)?.focus();
  }

  function open(next: "version" | "share" | "finish" | "take-back") {
    if (state.conflict && next !== "take-back") {
      toast.error(CHOOSE_FIRST);
      root.current?.querySelector<HTMLElement>("[data-conflict] button")?.focus();
      return;
    }
    takenBack.current = false;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog(next);
  }

  /** Open a dialog only when the piece is ready for it; otherwise say what is missing and go there. */
  function openWhenReady(next: "share" | "finish") {
    const blocker = state.conflict || (next === "share" && sharingBlocked) ? null : readinessBlocker({ title: text.title, words: countWords(text.body) }, next);
    if (!blocker) return open(next);
    toast.error(blocker.message);
    goTo(blocker.field);
  }

  async function restore(number: number) {
    const result = await withSavedText((revision) => restoreVersionAction({ id: draft.id, revision, number }));
    if (result.ok) {
      autosave.adopt(result.data);
      setComparing(false);
      setSheetOpen(false);
    }
    return result;
  }

  function settleConflict(keep: "mine" | "theirs") {
    const { conflict } = autosave.getState();
    if (!conflict) return;
    replacing.run(
      async () => {
        const result: EditorResult<ReplacedText> = await resolveConflictAction({ ...text, id: draft.id, editor, number: autosave.nextNumber(), revision: conflict.revision, keep });
        if (!result.ok && result.current) autosave.reconcile(result.current);
        return result;
      },
      {
        onSuccess: (current) => {
          settled.current = true;
          autosave.adopt(current);
        },
      },
    );
  }

  function compare(number: number) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setComparison({ number, loaded: fetchVersion(draft.id, number) });
    setComparing(true);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "s") return;
    event.preventDefault();
    void autosave.flush().then((safe) => {
      if (safe) toast.success("Everything is saved.");
      else toast.error("Couldn't save yet. Your text is still here.");
    });
  }

  function openSheet(next: WorkspacePanel) {
    sheetOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPanel(next);
    setSheetOpen(true);
  }

  const changedSinceShare = !!draft.share && !sameWriting(text, draft.share.writing);
  const panels = (
    <WorkspacePanels
      draft={draft}
      genre={text.genre}
      panel={panel}
      onPanelChange={setPanel}
      newFeedback={newFeedback}
      onCompare={compare}
      onRestore={restore}
    />
  );
  const closeDialog = (open: boolean) => {
    if (!open) setDialog(null);
  };

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <PageHeader
        size="compact"
        title={draft.prompt?.title ?? `${genre.label} draft`}
        emoji={genre.emoji}
        tone={genre.tone}
        breadcrumb={[{ label: "Writing Lab", href: "/writing" }, { label: displayTitle(text.title) }]}
        actions={<StagePath stage={draft.stage} hadReaders={draft.versions.some((version) => version.wasShared)} onBlog={false} />}
        className={cn("mb-5 pb-5 sm:mb-6 sm:pb-5", focused && "hidden")}
      />
      {focused && <h1 className="sr-only">{displayTitle(text.title)}</h1>}

      <ConflictNotice state={state} pending={replacing.pending} onKeep={settleConflict} />
      {!focused && <ShareNotice draft={draft} changedSince={changedSinceShare} onShareAgain={() => openWhenReady("share")} onTakeBack={() => open("take-back")} />}

      <div className={cn("grid gap-6", !focused && "lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start")}>
        <div className={cn("min-w-0", focused && "mx-auto w-full max-w-3xl")}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <LockKeyhole aria-hidden className="size-4 shrink-0" />
              {draft.share ? "Your changes are private and save by themselves." : "Only you can read this. It saves by itself."}
            </p>
            <div className="flex w-full flex-wrap gap-1.5 lg:hidden">
              <Button type="button" size="sm" variant="outline" onClick={() => openSheet("prompt")}>
                <Lightbulb aria-hidden data-icon="inline-start" />
                {draft.prompt ? "Prompt" : "Tips"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => openSheet("feedback")}>
                <MessageCircleHeart aria-hidden data-icon="inline-start" />
                Feedback{draft.reviews.length > 0 && ` (${newFeedback > 0 ? `${newFeedback} new` : draft.reviews.length})`}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => openSheet("versions")}>
                <History aria-hidden data-icon="inline-start" />
                Versions{draft.versions.length > 0 && ` (${draft.versions.length})`}
              </Button>
            </div>
            <Button type="button" size="sm" variant="ghost" aria-pressed={focused} onClick={() => setFocused(!focused)} className="ml-auto hidden text-muted-foreground lg:inline-flex">
              {focused ? <PanelRightOpen aria-hidden data-icon="inline-start" /> : <PanelRightClose aria-hidden data-icon="inline-start" />}
              Focus mode
            </Button>
          </div>

          {/* Leaving a field saves right away. */}
          <div inert={!ready} onBlur={() => void autosave.flush()} className="grid gap-3">
            <TitleField value={text.title} disabled={replacing.pending} onChange={(title) => autosave.edit({ title })} onEnter={() => goTo("body")} />
            <MarkdownEditor
              name="body"
              aria-label="Your draft"
              value={text.body}
              onValueChange={(body) => autosave.edit({ body })}
              maxLength={WRITING_LIMITS.body}
              rows={16}
              disabled={replacing.pending}
              placeholder="Start anywhere. The first sentence doesn't have to be the best one."
              helperText={false}
              className={cn(
                "[&_textarea]:max-h-none [&_textarea]:min-h-[46svh] [&_textarea]:text-base [&_textarea]:leading-[1.8] sm:[&_textarea]:px-6 sm:[&_textarea]:py-5 sm:[&_textarea]:text-[1.0625rem]",
                // In focus mode the whole box fits between the top bar and the action bar.
                focused ? "lg:[&_textarea]:h-[calc(100svh-22rem)]" : "lg:[&_textarea]:max-h-[calc(100svh-19rem)]",
              )}
            />
            {text.body.length >= WRITING_LIMITS.body && (
              <p role="status" className="text-sm text-sun-ink">
                This is as long as one piece can be. If you pasted a longer text, its end didn&apos;t fit. You can put the rest in a second piece.
              </p>
            )}
          </div>
          <div className="mt-4 lg:hidden">
            <GoalCard genre={text.genre} words={words} target={text.wordTarget} onChange={(change) => autosave.edit(change)} />
          </div>
        </div>

        {!focused && (
          <aside aria-label="Goal, prompt, feedback and versions" className="hidden min-w-0 lg:sticky lg:top-20 lg:block">
            <div className="-m-1 grid max-h-[calc(100svh-10.5rem)] gap-4 overflow-y-auto p-1">
              <GoalCard genre={text.genre} words={words} target={text.wordTarget} onChange={(change) => autosave.edit(change)} />
              <h2 className="sr-only">Beside your draft</h2>
              {!narrow && panels}
            </div>
          </aside>
        )}
      </div>

      <div data-action-bar className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-border/80 bg-background/90 px-4 py-2.5 backdrop-blur-md supports-[backdrop-filter]:bg-background/75 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3 sm:flex-none sm:justify-start">
            <SaveStatus state={state} ready={ready} onRetry={() => void autosave.retry()} />
            <p className={cn("shrink-0 text-xs text-muted-foreground tabular-nums", !focused && "lg:hidden")}>
              {words.toLocaleString("en-US")}
              {text.wordTarget ? ` / ${text.wordTarget.toLocaleString("en-US")}` : ""} words
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-1.5 max-[24rem]:gap-1 sm:ml-auto sm:w-auto">
            <Button type="button" variant="ghost" size="lg" className={BAR_BUTTON} onClick={() => open("version")}>
              Save a version
            </Button>
            <ConfirmDialog
              open={dialog === "finish"}
              onOpenChange={(next) => (next ? openWhenReady("finish") : setDialog(null))}
              trigger={
                <Button type="button" variant="outline" size="lg" className={BAR_BUTTON}>
                  Finish
                </Button>
              }
              emoji="clapping-hands"
              title="Finish this piece?"
              description={
                draft.share
                  ? "This keeps a final version and ends sharing: members can't read it any more, and your feedback stays here. You can reopen it anytime."
                  : "This keeps a final version and locks the text, so you can send it to Blog Studio. You can reopen it anytime."
              }
              confirmLabel="Finish it"
              cancelLabel="Keep writing"
              onConfirm={async () => {
                const result = await withSavedText((revision) => finishDraftAction({ id: draft.id, revision }));
                if (result.ok) {
                  moveFocusWith(draft.id);
                  void celebrate();
                }
                return result;
              }}
            />
            <Button ref={shareButton} type="button" size="lg" className={BAR_BUTTON} onClick={() => openWhenReady("share")}>
              <Send aria-hidden data-icon="inline-start" className="max-sm:hidden" />
              Ask for feedback
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button ref={menuButton} type="button" variant="ghost" size="icon-lg" aria-label="More options">
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={() => void copyText(text.title, text.body)}>
                  <Copy aria-hidden />
                  Copy all text
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => downloadText(text.title, text.body)}>
                  <Download aria-hidden />
                  Download a copy
                </DropdownMenuItem>
                {text.genre === "speech" && (
                  <DropdownMenuItem asChild>
                    <Link href="/speech/timer">
                      <BookOpenText aria-hidden />
                      Practice with the timer
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
                  <Trash2 aria-hidden />
                  Delete this draft
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <Sheet open={sheetOpen && narrow} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[80svh] rounded-t-2xl"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            sheetOpener.current?.focus();
          }}
        >
          <SheetHeader className="pb-0">
            <SheetTitle className="font-display text-lg font-semibold">Beside your draft</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">{panels}</div>
        </SheetContent>
      </Sheet>

      <SaveVersionDialog
        open={dialog === "version"}
        onOpenChange={closeDialog}
        returnFocus={opener}
        onSave={(note) => withSavedText((revision) => saveVersionAction({ id: draft.id, revision, note }))}
      />
      <ShareDialog
        open={dialog === "share"}
        onOpenChange={closeDialog}
        returnFocus={opener}
        blockedReason={sharingBlocked}
        replaces={draft.share?.version ?? null}
        needsApproval={needsApproval || draft.held}
        lastFocus={draft.share?.focus ?? ""}
        onShare={(input) => withSavedText((revision) => askForFeedbackAction({ id: draft.id, revision, ...input }))}
      />
      <ConfirmDialog
        open={dialog === "take-back"}
        onOpenChange={(next) => {
          closeDialog(next);
          // Once it is back, the notice and its button are gone. Asking for feedback again is what comes next.
          if (!next) window.setTimeout(() => (takenBack.current ? shareButton : opener).current?.focus());
        }}
        trigger={<span hidden />}
        title="Take this piece back?"
        description="Members stop seeing it right away. Feedback you already have stays here, and you can share again whenever you like."
        confirmLabel="Take it back"
        cancelLabel="Leave it shared"
        onConfirm={async () => {
          const result = await takeBackAction(draft.id);
          takenBack.current = result.ok;
          return result;
        }}
      />
      <ConfirmDialog
        destructive
        open={dialog === "delete"}
        onOpenChange={(next) => {
          closeDialog(next);
          // It was opened from a menu item that is gone by now, so hand the focus back to the menu button.
          if (!next) window.setTimeout(() => menuButton.current?.focus());
        }}
        trigger={<span hidden />}
        title="Delete this draft?"
        description={
          draft.reviews.length > 0
            ? "This deletes your text, its versions, and the feedback on it. It can't be undone."
            : "This deletes your text and its versions. It can't be undone."
        }
        confirmLabel="Delete it"
        onConfirm={async () => {
          const result = await deleteDraftAction(draft.id);
          // Replace, so "Back" doesn't lead to a draft that is gone.
          if (result.ok) router.replace("/writing");
          return result;
        }}
      />
      <CompareDialog
        open={comparing}
        onOpenChange={setComparing}
        returnFocus={opener}
        comparison={comparison}
        now={text}
        pending={replacing.pending}
        onRestore={(number) => replacing.run(() => restore(number))}
      />
    </div>
  );
}
