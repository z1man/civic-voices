"use client";

import { useId, useState } from "react";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { EmojiName } from "@/lib/emoji";

export type ConfirmActionProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  emoji?: EmojiName | (string & {});
  pending: boolean;
  /** Show an optional private note field (moderation decisions are audited with it). */
  note?: { label: string; placeholder?: string };
  onConfirm: (note: string) => void;
  /** Where focus goes when the dialog closes (the menu button that opened it). */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

/** A controlled confirmation step, opened from a menu item (no trigger of its own). */
export function ConfirmAction({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  emoji,
  pending,
  note,
  onConfirm,
  returnFocusRef,
}: ConfirmActionProps) {
  const id = useId();
  const [text, setText] = useState("");
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (!next) setText("");
        onOpenChange(next);
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current?.isConnected) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        }}
      >
        <AlertDialogHeader>
          {emoji && (
            <AlertDialogMedia className="bg-muted/70">
              <Emoji name={emoji} size={40} decorative />
            </AlertDialogMedia>
          )}
          <AlertDialogTitle className="font-display text-xl font-semibold">{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {note && (
          <div className="grid gap-2">
            <Label htmlFor={`${id}-note`}>
              {note.label} <span className="font-normal text-muted-foreground">(optional, kept in the audit log)</span>
            </Label>
            <Textarea
              id={`${id}-note`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={note.placeholder}
              disabled={pending}
            />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            onClick={() => onConfirm(text.trim())}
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
