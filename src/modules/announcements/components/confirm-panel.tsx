"use client";

import { useEffect, useRef } from "react";
import { CircleCheck, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { acknowledgeAnnouncementAction } from "../actions";

/**
 * "I've read this" at the end of a post that asks for it. Says who can see the answer before the member gives it.
 * `confirmedLabel` is the formatted time once they have confirmed. `seen` names the text on screen (`textMark`), so an
 * answer to an earlier one isn't taken for this one, and `askedAgainLabel` is when everyone was asked to confirm again.
 */
export function ConfirmPanel({
  id,
  confirmedLabel,
  seen,
  askedAgainLabel,
}: {
  id: string;
  confirmedLabel: string | null;
  seen: string;
  askedAgainLabel: string | null;
}) {
  const { pending, run } = useServerAction<{ acknowledgedAt: string }>();
  const done = useRef<HTMLParagraphElement>(null);
  const justConfirmed = useRef(false);

  // The button is replaced by the confirmation, so move the focus there.
  useEffect(() => {
    if (confirmedLabel && justConfirmed.current) {
      justConfirmed.current = false;
      done.current?.focus();
    }
  }, [confirmedLabel]);

  if (confirmedLabel) {
    return (
      <p
        id="confirm"
        ref={done}
        tabIndex={-1}
        className="flex items-start gap-3 rounded-xl bg-leaf-soft px-4 py-4 font-medium text-leaf-ink ring-1 ring-leaf/30 outline-none sm:px-5"
      >
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
        You confirmed this {confirmedLabel}.
      </p>
    );
  }

  return (
    <section
      id="confirm"
      aria-labelledby="confirm-title"
      className="flex flex-col gap-4 rounded-xl bg-sun-soft px-4 py-5 ring-1 ring-sun/50 sm:flex-row sm:items-center sm:px-5"
    >
      <span aria-hidden className="hidden size-11 shrink-0 place-items-center rounded-xl bg-sun-strong text-on-sun sm:grid">
        <ClipboardCheck className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="confirm-title" className="font-display text-lg font-semibold">
          Please confirm you&apos;ve read this
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {askedAgainLabel && `Everyone was asked to confirm again on ${askedAgainLabel}. Please read it once more, even if you confirmed it before. `}
          Student leaders and the advisor can see who hasn&apos;t confirmed yet.
        </p>
      </div>
      <Button
        type="button"
        size="lg"
        className="h-11 shrink-0 px-5"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => {
          justConfirmed.current = true;
          run(() => acknowledgeAnnouncementAction(id, seen));
        }}
      >
        {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <CircleCheck aria-hidden data-icon="inline-start" />}
        I&apos;ve read this
      </Button>
    </section>
  );
}
