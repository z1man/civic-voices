"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, Check, EyeOff, MessageCircleReply, Pencil, RotateCcw, ShieldCheck, ThumbsUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import type { ContentStatus } from "@/lib/moderation/types";
import { cn } from "@/lib/utils";
import { deleteIdeaAction, moderateIdeaAction, setIdeaOutcomeAction, voteForIdeaAction } from "../actions";
import { EVENT_LIMITS, type IdeaOutcome } from "../constants";
import { IdeaForm } from "./idea-form";

const wouldGo = (votes: number) => `${votes} ${votes === 1 ? "person" : "people"} would go`;

/** "I'd go": a toggle with the number of people who would. Never says who. */
export function VoteButton({ ideaId, title, votes, voted }: { ideaId: string; title: string; votes: number; voted: boolean }) {
  const countId = useId();
  const [shown, setShown] = useOptimistic({ votes, voted });
  const [, startTransition] = useTransition();

  function toggle() {
    const next = !shown.voted;
    startTransition(async () => {
      setShown({ voted: next, votes: Math.max(0, shown.votes + (next ? 1 : -1)) });
      try {
        const result = await voteForIdeaAction(ideaId, next);
        if (!result.ok) toast.error(result.error);
      } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        toast.error("Your vote wasn't saved. Please try again.");
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-pressed={shown.voted}
        aria-label={`I'd go: ${title}`}
        aria-describedby={countId}
        onClick={toggle}
        className={cn(
          "h-auto min-w-16 flex-col gap-0.5 rounded-xl px-3 py-2",
          shown.voted && "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/15",
        )}
      >
        <span className="flex items-center gap-1.5 font-display text-lg leading-none font-semibold tabular-nums">
          {shown.voted ? <Check aria-hidden className="size-4" /> : <ThumbsUp aria-hidden className="size-4" />}
          {shown.votes}
        </span>
        <span className="text-xs font-medium">I&apos;d go</span>
      </Button>
      <span id={countId} className="sr-only">
        {wouldGo(shown.votes)}
      </span>
    </>
  );
}

/** The same number, for your own idea, answered ideas and guests. */
export function VoteCount({ votes }: { votes: number }) {
  return (
    <div className="grid min-w-16 place-items-center gap-0.5 rounded-xl bg-muted/60 px-3 py-2 text-center">
      <span aria-hidden className="font-display text-lg leading-none font-semibold tabular-nums">
        {votes}
      </span>
      <span aria-hidden className="text-xs text-muted-foreground">
        would go
      </span>
      <span className="sr-only">{wouldGo(votes)}</span>
    </div>
  );
}

/** Edit (until the team answers) and delete, for the author. The form opens in place of the text. */
export function OwnIdea({
  idea,
  editable,
  children,
}: {
  idea: { id: string; title: string; details: string };
  editable: boolean;
  children: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <div className="rounded-xl bg-muted/40 p-4">
        <IdeaForm idea={idea} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <>
      {children}
      <div className="mt-3 flex flex-wrap gap-1">
        {editable && (
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setEditing(true)}>
            <Pencil aria-hidden data-icon="inline-start" />
            Edit
          </Button>
        )}
        <ConfirmDialog
          destructive
          title="Delete your idea?"
          description="It disappears from the board together with its votes. This can't be undone."
          confirmLabel="Delete idea"
          onConfirm={() => deleteIdeaAction(idea.id)}
          trigger={
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
              <Trash2 aria-hidden data-icon="inline-start" />
              Delete
            </Button>
          }
        />
      </div>
    </>
  );
}

/** Approve or hide (moderators; student leaders never their own ideas). */
export function ModerateIdea({ ideaId, status, version }: { ideaId: string; status: ContentStatus; /** `contentVersion` of the text on screen. */ version: string }) {
  const { pending, run } = useServerAction();
  if (status === "published") {
    return (
      <ConfirmDialog
        destructive
        title="Hide this idea?"
        description="Members won't see it anymore. Its author still does, marked as hidden. You can put it back later: Admin console → Events → Ideas → Hidden."
        confirmLabel="Hide idea"
        onConfirm={() => moderateIdeaAction(ideaId, "hidden")}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
            <EyeOff aria-hidden data-icon="inline-start" />
            Hide
          </Button>
        }
      />
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => run(() => moderateIdeaAction(ideaId, "published", version))}
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <ShieldCheck aria-hidden data-icon="inline-start" />}
      {status === "pending" ? "Approve" : "Put back"}
    </Button>
  );
}

/** The organizer's answer: plan it as an event, or explain kindly why not. */
export function AnswerIdea({ ideaId, title, outcome, canReopen }: { ideaId: string; title: string; outcome: IdeaOutcome; canReopen: boolean }) {
  const { pending, run } = useServerAction();
  if (outcome !== "open") {
    return canReopen ? (
      <Button type="button" variant="outline" size="sm" disabled={pending} aria-busy={pending || undefined} onClick={() => run(() => setIdeaOutcomeAction(ideaId, "open"))}>
        {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <RotateCcw aria-hidden data-icon="inline-start" />}
        Open for votes again
      </Button>
    ) : null;
  }
  return (
    <>
      <Button asChild size="sm">
        <Link href={`/admin/events/new?idea=${ideaId}`} aria-label={`Plan this event: ${title}`}>
          <CalendarPlus aria-hidden data-icon="inline-start" />
          Plan this event
        </Link>
      </Button>
      <DeclineIdea ideaId={ideaId} title={title} />
    </>
  );
}

function DeclineIdea({ ideaId, title }: { ideaId: string; title: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { pending, result, run, reset } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={`Not this time: ${title}`}>
          <MessageCircleReply aria-hidden data-icon="inline-start" />
          Not this time
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => setIdeaOutcomeAction(ideaId, "declined", note), {
              toastError: false,
              onSuccess: () => {
                setOpen(false);
                setNote("");
              },
            });
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">Not this time?</DialogTitle>
            <DialogDescription>“{title}” stays on the board with your answer, and its author gets a notification. You can open it for votes again later.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-note`}>Your answer</Label>
            <Textarea
              id={`${id}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={EVENT_LIMITS.ideaNote}
              required
              placeholder="e.g. We can't use the gym this term. Let's look again in the fall."
              aria-describedby={`${id}-hint`}
            />
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
              Every member can read this. Thank them, and say what would make it possible.
            </p>
          </div>
          <FormMessage result={result && !result.ok ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Back
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending || note.trim().length < EVENT_LIMITS.ideaNoteMin} aria-busy={pending || undefined}>
              {pending && <Spinner aria-hidden data-icon="inline-start" />}
              Post answer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
