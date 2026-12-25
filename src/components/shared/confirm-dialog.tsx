"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { noAnswerMessage } from "@/lib/actions";
import type { EmojiName } from "@/lib/emoji";

export type ConfirmDialogProps = {
  /** The element that opens the dialog (rendered with `asChild`), e.g. <Button variant="ghost">Delete</Button>. */
  trigger: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for irreversible actions. */
  destructive?: boolean;
  /** Fluent emoji shown above the title. */
  emoji?: EmojiName | (string & {});
  /**
   * Runs on confirm. May be a Server Action. If it returns an ActionResult with `ok: false`, the error is
   * toasted and the dialog stays open; otherwise the dialog closes (and `result.message` is toasted).
   */
  onConfirm: () => unknown;
  /** Toast shown after success when the result has no message. */
  successMessage?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function isResult(value: unknown): value is { ok: boolean; error?: string; message?: string } {
  return typeof value === "object" && value !== null && "ok" in value;
}

/**
 * Accessible confirmation step for consequential actions (delete, hide, reject, leave).
 *
 *   <ConfirmDialog destructive title="Delete this draft?" description="This can't be undone."
 *     confirmLabel="Delete" trigger={<Button variant="ghost">Delete</Button>}
 *     onConfirm={() => deleteDraftAction(draft.id)} />
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  emoji,
  onConfirm,
  successMessage,
  open: openProp,
  onOpenChange,
}: ConfirmDialogProps) {
  const [openState, setOpenState] = useState(false);
  /** Something that fills the screen hides everything outside of it, so the question opens inside. */
  const [container, setContainer] = useState<Element | null>(null);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (next) setContainer(document.fullscreenElement ?? null);
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      try {
        const result = await onConfirm();
        if (isResult(result) && !result.ok) {
          toast.error(result.error ?? "Something went wrong. Please try again.");
          return;
        }
        const message = (isResult(result) && result.message) || successMessage;
        if (message) toast.success(message);
        setOpen(false);
      } catch (error) {
        toast.error(noAnswerMessage(error));
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent container={container}>
        <AlertDialogHeader>
          {emoji && (
            <AlertDialogMedia className="bg-muted/70">
              <Emoji name={emoji} size={40} decorative />
            </AlertDialogMedia>
          )}
          <AlertDialogTitle className="font-display text-xl font-semibold">{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={pending}
            aria-busy={pending || undefined}
            className={destructive ? "bg-destructive text-white hover:bg-destructive/90 dark:text-background" : undefined}
          >
            {pending && <Spinner data-icon="inline-start" aria-hidden />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
