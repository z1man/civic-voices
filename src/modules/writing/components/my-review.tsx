"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { StatusBadge } from "@/components/shared/status-badge";
import { useUnsavedText } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useReady } from "@/hooks/use-ready";
import { useServerAction } from "@/hooks/use-server-action";
import type { ContentStatus } from "@/lib/moderation/types";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { deleteReviewAction, saveReviewAction } from "../actions";
import { REVIEW_FIELDS, WRITING_LIMITS, type ReviewField } from "../constants";
import type { ReviewView } from "../queries";
import { REVIEW_ICONS, ReviewParts } from "./review-parts";

type Notes = Record<ReviewField, string>;
const EMPTY: Notes = { glow: "", grow: "", question: "" };

/** Glow, grow and one question, with sentence starters for anyone who doesn't know how to begin. */
function ReviewForm({
  draftId,
  version,
  writerName,
  existing,
  onDone,
}: {
  draftId: string;
  version: number;
  writerName: string;
  existing: ReviewView | null;
  onDone?: () => void;
}) {
  const id = useId();
  const ready = useReady();
  const [notes, setNotes] = useState<Notes>(existing ? { glow: existing.glow, grow: existing.grow, question: existing.question } : EMPTY);
  const { pending, result, run } = useServerAction<{ id: string; status: ContentStatus }>();
  const form = useRef<HTMLFormElement>(null);
  const boxes = useRef<Partial<Record<ReviewField, HTMLTextAreaElement | null>>>({});
  useUnsavedText(form, result);

  // After a refused send, go on at the first box that needs attention.
  useEffect(() => {
    if (result && !result.ok) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [result]);

  function start(field: ReviewField, words: string) {
    const box = boxes.current[field];
    const text = notes[field].trim() ? `${notes[field].trimEnd()} ${words}` : words;
    setNotes({ ...notes, [field]: text });
    // After React has put the text in the box: continue typing at its end.
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(text.length, text.length);
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    run(() => saveReviewAction({ draftId, version, ...notes }), { toastError: false, onSuccess: onDone });
  }

  return (
    <form ref={form} inert={!ready} onSubmit={submit} noValidate className="grid gap-5">
      {REVIEW_FIELDS.map((field) => {
        const Icon = REVIEW_ICONS[field.name];
        const tone = toneClasses(field.tone);
        const error = getFieldError(result, field.name);
        const fieldId = `${id}-${field.name}`;
        return (
          <div key={field.name} className="grid gap-2">
            <Label htmlFor={fieldId} className="text-sm font-semibold">
              <span aria-hidden className={cn("grid size-7 place-items-center rounded-lg", tone.soft)}>
                <Icon className="size-4" />
              </span>
              {field.label}
            </Label>
            <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
              {field.hint}
            </p>
            <Textarea
              ref={(element) => {
                boxes.current[field.name] = element;
              }}
              id={fieldId}
              name={field.name}
              value={notes[field.name]}
              onChange={(event) => setNotes({ ...notes, [field.name]: event.target.value })}
              maxLength={WRITING_LIMITS.review}
              rows={3}
              required
              placeholder={field.placeholder}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${fieldId}-hint${error ? ` ${fieldId}-error` : ""}`}
              className="min-h-20 resize-y bg-card"
            />
            {error && (
              <p id={`${fieldId}-error`} role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <div role="group" aria-label={`Ways to start: ${field.label}`} className="flex flex-wrap gap-1.5">
              {field.starters.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => start(field.name, starter)}
                  className="rounded-full bg-muted px-2.5 py-1.5 text-xs text-muted-foreground transition-colors outline-none hover:bg-secondary hover:text-secondary-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {starter.trim().replace(/:$/, "")}…
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <FormMessage result={result && !result.ok ? result : null} />
      <p className="text-xs leading-relaxed text-muted-foreground">
        Only {writerName}, you, and moderators can read this. No scores, no grades. Please leave out private details about anyone.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner aria-hidden data-icon="inline-start" />}
          {existing ? "Save my changes" : "Send my feedback"}
        </Button>
        {onDone && existing && (
          <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function DeleteReviewButton({ id, label = "Delete" }: { id: string; label?: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      title="Delete your feedback?"
      description="The writer can't read it any more. Rewards you already earned stay yours."
      confirmLabel="Delete it"
      trigger={
        <Button type="button" size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          {label}
        </Button>
      }
      onConfirm={async () => {
        const result = await deleteReviewAction(id);
        if (result.ok) router.refresh();
        return result;
      }}
    />
  );
}

const STATUS_NOTES: Record<ContentStatus, string> = {
  published: "The writer can read your feedback.",
  pending: "A moderator checks it first. Then the writer can read it.",
  hidden: "A moderator hid this. You can change it, and it will be checked again.",
  rejected: "This wasn't approved. You can change it, and it will be checked again.",
};

/** The reader's own feedback: the form first, then what they sent with a way to change or delete it. */
export function MyReview({ draftId, version, writerName, review }: { draftId: string; version: number; writerName: string; review: ReviewView | null }) {
  const [editing, setEditing] = useState(false);
  const showsForm = !review || editing;
  const card = useRef<HTMLDivElement>(null);
  const shown = useRef(showsForm);
  // The button that was just used (send, change, cancel, delete) is gone after the switch, so keep the keyboard here.
  useEffect(() => {
    if (shown.current === showsForm) return;
    shown.current = showsForm;
    (editing ? card.current?.querySelector("textarea") : card.current)?.focus();
  }, [showsForm, editing]);

  return (
    <div ref={card} tabIndex={-1} className="outline-none">
      {showsForm ? (
        // No key: when the writer shares a newer version, `review` turns null while someone is still changing theirs,
        // and what they typed has to stay.
        <ReviewForm draftId={draftId} version={version} writerName={writerName} existing={review} onDone={() => setEditing(false)} />
      ) : (
        <SentReview review={review} onChange={() => setEditing(true)} />
      )}
    </div>
  );
}

function SentReview({ review, onChange }: { review: ReviewView; onChange: () => void }) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={review.status} label={review.status === "published" ? "Sent" : undefined} />
        <p role="status" className="text-sm text-muted-foreground">
          {STATUS_NOTES[review.status]}
        </p>
      </div>
      <ReviewParts review={review} />
      <div className="-ml-2 flex flex-wrap gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={onChange}>
          <Pencil aria-hidden data-icon="inline-start" />
          Change my feedback
        </Button>
        <DeleteReviewButton id={review.id} />
      </div>
    </div>
  );
}
