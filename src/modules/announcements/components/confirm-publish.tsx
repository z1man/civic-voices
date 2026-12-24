"use client";

import { TriangleAlert, type LucideIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { AnnouncementAudience, AnnouncementCategory } from "../constants";
import type { PlanLine } from "../service";
import { NotificationPreview, PublishPlan } from "./publish-plan";

/**
 * The last look before people see an announcement: who, when, how many notifications, and what the notification
 * says. Used by the editor and by the announcement's staff page.
 */
export function ConfirmPublish({
  open,
  onOpenChange,
  title,
  confirmLabel,
  cancelLabel,
  icon: Icon,
  plan,
  audience,
  notification,
  warning,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  icon: LucideIcon;
  plan: readonly PlanLine[];
  audience: AnnouncementAudience;
  /** Null when nobody will be notified. */
  notification: { title: string; body: string; category: AnnouncementCategory } | null;
  warning?: string | null;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto max-sm:max-w-[calc(100vw-2rem)]">
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle className="font-display text-xl font-semibold">{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {audience === "public"
              ? "Anyone can read, copy, and share public news, even after you take it down."
              : "Check the details once more before it goes out."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {warning && (
          <p className="flex items-start gap-2 rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {warning}
          </p>
        )}
        <PublishPlan lines={plan} audience={audience} className="rounded-xl bg-muted/50 p-4" />
        {notification && (
          <div className="grid gap-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">The notification they get</p>
            <NotificationPreview {...notification} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button type="button" disabled={pending} aria-busy={pending || undefined} onClick={onConfirm}>
            {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Icon aria-hidden data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
