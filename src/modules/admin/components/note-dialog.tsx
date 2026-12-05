"use client";

import { useId, useState } from "react";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions";

export type NoteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  notePlaceholder?: string;
  noteHint?: string;
  pending: boolean;
  result: ActionResult<unknown> | null;
  onConfirm: (note: string) => void;
};

/** Confirmation dialog with an optional private note (moderation decisions, report resolutions). */
export function NoteDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  notePlaceholder,
  noteHint = "optional, kept in the audit log",
  pending,
  result,
  onConfirm,
}: NoteDialogProps) {
  const [note, setNote] = useState("");
  const id = useId();
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(note.trim());
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-note`}>
              Note <span className="font-normal text-muted-foreground">({noteHint})</span>
            </Label>
            <Textarea
              id={`${id}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={notePlaceholder}
            />
          </div>
          <FormMessage result={result && !result.ok ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={pending}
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
