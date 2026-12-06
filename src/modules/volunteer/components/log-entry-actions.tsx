"use client";

import { useCallback, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { deleteLogAction } from "../actions";
import type { OpportunityOption } from "../queries";
import { LogHoursForm, type LogFormValues } from "./log-form";

/** Edit (dialog) and delete (confirmation) for an entry that is still waiting for review. */
export function LogEntryActions({
  log,
  options,
  today,
  earliest,
  label,
}: {
  log: LogFormValues;
  options: OpportunityOption[];
  today: string;
  earliest: string;
  /** Names the entry for screen readers, e.g. "Hopelink, Dec 5". */
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-9 sm:h-8">
            <Pencil aria-hidden data-icon="inline-start" />
            Edit<span className="sr-only"> entry: {label}</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-semibold">Edit entry</DialogTitle>
            <DialogDescription>You can change an entry until the club advisor reviews it.</DialogDescription>
          </DialogHeader>
          <LogHoursForm options={options} today={today} earliest={earliest} initial={log} onDone={close} onCancel={close} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        destructive
        title="Delete this entry?"
        description={`${label} will be removed from your log. This can't be undone.`}
        confirmLabel="Delete entry"
        onConfirm={() => deleteLogAction(log.id)}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="h-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-8">
            <Trash2 aria-hidden data-icon="inline-start" />
            Delete<span className="sr-only"> entry: {label}</span>
          </Button>
        }
      />
    </div>
  );
}
