"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleX, Eye, MessageSquareText, Pencil, Rocket, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { celebrate } from "@/components/shared/celebrate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fail, tryAction, type ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { publishPostAction, restorePostAction, reviewPostAction, unpublishPostAction } from "../actions";
import { BLOG_LIMITS, flagLabel, type BlogPostStatus } from "../constants";

type DecisionDialogProps = {
  trigger: React.ReactElement;
  emoji: string;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  /** Note to the writer: required (with a minimum length), optional, or not asked for. */
  note?: { required: boolean; label: string; placeholder: string; hint: string };
  /** Automatic flags the reviewer must confirm they checked. */
  flags?: string[];
  destructive?: boolean;
  /** The text the decision is about. If it changes while the dialog is open, they close it and read the new one first. */
  version?: string;
  onConfirm: (input: { note: string; acknowledgeFlags: boolean }) => Promise<ActionResult<unknown>>;
  onSuccess?: () => void;
};

/** A review decision with an optional/required note to the writer and a flags checkbox. */
function DecisionDialog({ trigger, emoji, title, description, confirmLabel, note, flags = [], destructive, version, onConfirm, onSuccess }: DecisionDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const [openedVersion, setOpenedVersion] = useState(version);
  const outdated = openedVersion !== version;
  const problem = result && !result.ok ? result : outdated ? fail("This post changed while you were deciding. Close this and read the new version first.") : null;
  const tooShort = !!note?.required && text.trim().length < BLOG_LIMITS.noteMin;
  const needsAck = flags.length > 0 && !checked;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tooShort || needsAck) {
      setResult({
        ok: false,
        error: tooShort
          ? `Write a short, kind note for the writer (at least ${BLOG_LIMITS.noteMin} characters).`
          : "Confirm you checked the flagged text first.",
      });
      return;
    }
    startTransition(async () => {
      const next = await tryAction(onConfirm({ note: text.trim(), acknowledgeFlags: checked }));
      setResult(next);
      if (!next.ok) return;
      setOpen(false);
      setText("");
      setChecked(false);
      setResult(null);
      if (next.message) toast.success(next.message);
      onSuccess?.();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setOpenedVersion(version);
        if (outdated) setChecked(false);
        if (!next) setResult(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <DialogHeader className="gap-3 pr-8">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted">
                <Emoji name={emoji} size={28} decorative />
              </span>
              <DialogTitle className="font-display text-xl leading-tight font-semibold">{title}</DialogTitle>
            </div>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          {note && (
            <div className="grid gap-2">
              <Label htmlFor={`${id}-note`} className="text-sm font-semibold">
                {note.label}
                {!note.required && <span className="font-normal text-muted-foreground"> (optional)</span>}
              </Label>
              <Textarea
                id={`${id}-note`}
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={BLOG_LIMITS.note}
                rows={4}
                placeholder={note.placeholder}
                aria-describedby={`${id}-note-hint`}
                aria-invalid={result && !result.ok && tooShort ? true : undefined}
                className="min-h-24 resize-y"
              />
              <p id={`${id}-note-hint`} className="flex justify-between gap-3 text-xs text-muted-foreground">
                <span>{note.hint}</span>
                <span className="tabular-nums">
                  {text.length}/{BLOG_LIMITS.note}
                </span>
              </p>
            </div>
          )}

          {flags.length > 0 && (
            <label className="flex items-start gap-3 rounded-xl bg-sun-soft p-3.5 text-sm text-sun-ink ring-1 ring-sun/40 ring-inset">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
              />
              <span>
                <span className="font-semibold text-foreground">I read the flagged parts and they&apos;re OK to publish.</span> Flagged:{" "}
                {flags.map(flagLabel).join(", ")}.
              </span>
            </label>
          )}

          <FormMessage result={problem} />

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={pending || outdated}
              aria-busy={pending || undefined}
              className={destructive ? "bg-destructive text-white hover:bg-destructive/90 dark:text-background" : undefined}
            >
              {pending && <Spinner aria-hidden data-icon="inline-start" />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type ReviewPanelPost = {
  id: string;
  title: string;
  status: BlogPostStatus;
  moderationStatus: string;
  flags: string[];
  publicHref: string | null;
  canReview: boolean;
  takedownRequested: boolean;
  /** `updatedAt` (ISO) of the version on screen — publishing a newer one is refused. */
  version: string;
};

/** Decisions for one post on /admin/blog/[id]. Student leaders never see buttons for their own posts. */
export function ReviewActions({ post, canModerate }: { post: ReviewPanelPost; canModerate: boolean }) {
  const hidden = post.moderationStatus === "hidden" || post.moderationStatus === "rejected";
  const actions: React.ReactNode[] = [];

  if (post.status === "in_review" && post.canReview) {
    actions.push(
      <DecisionDialog
        key="publish"
        emoji="party-popper"
        title="Publish this post?"
        description={
          <>
            <span className="font-medium text-foreground">“{post.title}”</span> goes live on the public blog with the writer&apos;s
            display name, and they earn the Published Author badge.
          </>
        }
        confirmLabel="Publish"
        flags={post.flags}
        version={post.version}
        trigger={
          <Button size="lg" className="w-full">
            <Rocket aria-hidden data-icon="inline-start" />
            Publish
          </Button>
        }
        onConfirm={({ acknowledgeFlags }) => publishPostAction({ id: post.id, acknowledgeFlags, version: post.version })}
        onSuccess={() => void celebrate("burst")}
      />,
      <DecisionDialog
        key="changes"
        emoji="memo"
        title="Ask for changes"
        description="The post goes back to the writer with your note. They can edit it and submit it again."
        confirmLabel="Send note"
        note={{
          required: true,
          label: "Your note to the writer",
          placeholder: "Start with something that works, then one or two specific changes.",
          hint: "The writer sees this note. Be kind and specific.",
        }}
        trigger={
          <Button size="lg" variant="outline" className="w-full">
            <MessageSquareText aria-hidden data-icon="inline-start" />
            Request changes
          </Button>
        }
        onConfirm={({ note }) => reviewPostAction({ id: post.id, decision: "changes_requested", note })}
      />,
      <DecisionDialog
        key="decline"
        emoji="speech-balloon"
        title="Decline this post?"
        description="It won't be published. The writer can read your note but can't resubmit this post — they can always start a new one."
        confirmLabel="Decline"
        destructive
        note={{
          required: true,
          label: "Your note to the writer",
          placeholder: "Explain kindly why it isn't right for the blog.",
          hint: "The writer sees this note.",
        }}
        trigger={
          <Button size="lg" variant="ghost" className="w-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
            <CircleX aria-hidden data-icon="inline-start" />
            Decline
          </Button>
        }
        onConfirm={({ note }) => reviewPostAction({ id: post.id, decision: "declined", note })}
      />,
    );
  }

  if (post.status === "published" && post.canReview) {
    if (post.publicHref) {
      actions.push(
        <Button key="view" asChild size="lg" variant="outline" className="w-full">
          <Link href={post.publicHref} target="_blank">
            <Eye aria-hidden data-icon="inline-start" />
            View on the blog
            <ArrowUpRight aria-hidden data-icon="inline-end" />
            <span className="sr-only">(opens in a new tab)</span>
          </Link>
        </Button>,
      );
    }
    actions.push(
      <Button key="edit" asChild size="lg" variant="outline" className="w-full">
        <Link href={`/admin/blog/${post.id}/edit`}>
          <Pencil aria-hidden data-icon="inline-start" />
          Edit post
        </Link>
      </Button>,
      <DecisionDialog
        key="unpublish"
        emoji="newspaper"
        title="Unpublish this post?"
        description={
          post.takedownRequested
            ? "It disappears from the public blog, the home page and the feed, and becomes the writer's private draft again."
            : "It disappears from the public blog, the home page and the feed, and goes back to the writer's Blog Studio. The link stays reserved if it's published again."
        }
        confirmLabel="Unpublish"
        destructive
        note={{
          required: false,
          label: "Note to the writer",
          placeholder: post.takedownRequested ? "A kind word, if you like." : "What should change before it goes back up?",
          hint: "The writer sees this note.",
        }}
        trigger={
          <Button size="lg" variant="ghost" className={cn("w-full", post.takedownRequested ? "text-destructive hover:bg-destructive/10" : "text-muted-foreground")}>
            <Undo2 aria-hidden data-icon="inline-start" />
            Unpublish
          </Button>
        }
        onConfirm={({ note }) => unpublishPostAction({ id: post.id, note })}
      />,
    );
  }

  if (hidden && canModerate && post.canReview) {
    actions.push(
      <ConfirmDialog
        // Closes when the text changed, so it is read before anyone clicks again.
        key={`restore-${post.version}`}
        emoji="sparkles"
        title="Restore this post?"
        description="Moderators no longer hide it. If it's published, it shows on the public blog again."
        confirmLabel="Restore"
        trigger={
          <Button size="lg" variant="outline" className="w-full">
            Restore
          </Button>
        }
        onConfirm={() => restorePostAction({ id: post.id, version: post.version })}
      />,
    );
  }

  if (actions.length === 0) return null;
  return <div className="grid gap-2">{actions}</div>;
}
