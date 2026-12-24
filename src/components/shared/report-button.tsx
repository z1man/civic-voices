"use client";

import { useId, useState, useTransition } from "react";
import { Flag, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { tryAction } from "@/lib/actions";
import { createReportAction } from "@/lib/moderation/actions";
import { REPORT_REASONS, type ReportReason } from "@/lib/moderation/types";
import { cn } from "@/lib/utils";

const DETAILS_MAX = 500;

export type ReportButtonProps = {
  /** Moderation source type, e.g. "forum_post" (matches the module's ModerationSource.type). */
  targetType: string;
  /** Id of the reported item. */
  targetId: string;
  /** What is being reported, used in the dialog title ("Report this reply"). Default "post". */
  noun?: string;
  /** Button text. Default "Report". */
  label?: string;
  /** Render a compact icon-only button (still has an accessible name). */
  iconOnly?: boolean;
  className?: string;
};

/**
 * Confidential "Report" control required on every piece of user-generated content. Opens a dialog with
 * the standard reasons and optional details, then calls `createReportAction`.
 *
 *   <ReportButton targetType="forum_post" targetId={post.id} noun="reply" />
 */
export function ReportButton({ targetType, targetId, noun = "post", label = "Report", iconOnly = false, className }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  function reset() {
    setReason("");
    setDetails("");
    setError(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setError("Please choose a reason.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await tryAction(createReportAction({ targetType, targetId, reason, details: details.trim() || undefined }));
      if (result.ok) {
        toast.success("Thanks for speaking up. A moderator will take a look.");
        setOpen(false);
        reset();
      } else {
        setError(result.error);
      }
    });
  }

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
        <Button
          type="button"
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          aria-label={iconOnly ? `${label} this ${noun}` : undefined}
          className={cn("text-muted-foreground hover:bg-coral-soft hover:text-coral-ink", className)}
        >
          <Flag aria-hidden data-icon={iconOnly ? undefined : "inline-start"} />
          {!iconOnly && label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-5" aria-describedby={`${id}-desc`}>
          <DialogHeader className="gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-coral-soft">
                <Emoji name="triangular-flag" size={28} decorative />
              </span>
              <DialogTitle className="font-display text-xl font-semibold">Report this {noun}</DialogTitle>
            </div>
            <DialogDescription id={`${id}-desc`}>
              Reports are confidential — only moderators see them. If someone might be in danger, please also tell a
              trusted adult right away.
            </DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-2.5">
            <legend className="mb-2.5 text-sm font-semibold">What&apos;s wrong?</legend>
            <RadioGroup
              value={reason}
              onValueChange={(value) => {
                setReason(value as ReportReason);
                setError(null);
              }}
              aria-invalid={error && !reason ? true : undefined}
              className="gap-2"
            >
              {REPORT_REASONS.map((r) => (
                <Label
                  key={r.id}
                  htmlFor={`${id}-${r.id}`}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3 font-normal transition-colors",
                    "hover:bg-muted/60 has-data-checked:border-primary/40 has-data-checked:bg-primary/6",
                  )}
                >
                  <RadioGroupItem id={`${id}-${r.id}`} value={r.id} />
                  <span className="text-sm">{r.label}</span>
                </Label>
              ))}
            </RadioGroup>
          </fieldset>

          <div className="grid gap-2">
            <Label htmlFor={`${id}-details`} className="text-sm font-semibold">
              Details <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id={`${id}-details`}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={DETAILS_MAX}
              rows={3}
              placeholder="Anything else a moderator should know?"
              className="min-h-20 resize-y"
              aria-describedby={`${id}-details-hint`}
            />
            <p id={`${id}-details-hint`} className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>Please don&apos;t include anyone&apos;s personal information.</span>
              <span className="tabular-nums">
                {details.length}/{DETAILS_MAX}
              </span>
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/8 px-3 py-2 text-sm font-medium text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden className="size-3.5" /> Reviewed by club leaders and the advisor.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={pending}>
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
                {pending && <Spinner data-icon="inline-start" aria-hidden />}
                Send report
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
