"use client";

import { useId, useState, useTransition } from "react";
import { BellRing, CalendarX2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { tryAction, type ActionResult } from "@/lib/actions";
import { formatClub } from "@/lib/time";
import { cancelMeetingAction, deleteSpecialMeetingAction, restoreMeetingAction, sendReminderAction } from "../actions";
import { MEETING_LIMITS } from "../constants";

/** Cancel (with a reason members will see) or restore a meeting; special meetings can also be deleted. */
export function MeetingStatusControls({
  meetingId,
  dateLabel,
  cancelled,
  special,
  rsvps,
  attended,
}: {
  meetingId: string;
  dateLabel: string;
  cancelled: boolean;
  special: boolean;
  rsvps: number;
  attended: number;
}) {
  return (
    <div className="grid gap-2">
      {cancelled ? (
        <ConfirmDialog
          title={`Restore the ${dateLabel} meeting?`}
          description="It goes back on the schedule and members who RSVP'd going or maybe get a notification."
          confirmLabel="Restore meeting"
          emoji="party-popper"
          onConfirm={() => restoreMeetingAction(meetingId)}
          trigger={
            <Button type="button" variant="outline" className="w-full justify-start">
              <RotateCcw aria-hidden data-icon="inline-start" />
              Restore meeting
            </Button>
          }
        />
      ) : (
        <CancelMeetingDialog meetingId={meetingId} dateLabel={dateLabel} attended={attended} />
      )}
      {special && (
        <ConfirmDialog
          destructive
          title="Delete this special meeting?"
          description={`This removes it from the schedule along with ${rsvps} ${rsvps === 1 ? "RSVP" : "RSVPs"} and ${attended} ${attended === 1 ? "check-in" : "check-ins"}. XP already earned stays. This can't be undone.`}
          confirmLabel="Delete meeting"
          emoji="warning"
          onConfirm={() => deleteSpecialMeetingAction(meetingId)}
          trigger={
            <Button type="button" variant="ghost" className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 aria-hidden data-icon="inline-start" />
              Delete special meeting
            </Button>
          }
        />
      )}
    </div>
  );
}

function CancelMeetingDialog({ meetingId, dateLabel, attended }: { meetingId: string; dateLabel: string; attended: number }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const next = await tryAction(cancelMeetingAction(meetingId, reason));
      setResult(next);
      if (next.ok) {
        toast.success(next.message ?? "Meeting cancelled.");
        setOpen(false);
        setReason("");
        setResult(null);
      }
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="w-full justify-start" disabled={attended > 0}>
            <CalendarX2 aria-hidden data-icon="inline-start" />
            Cancel meeting…
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit} className="grid gap-5">
            <DialogHeader className="pr-8">
              <DialogTitle className="font-display text-xl leading-tight font-semibold">Cancel the {dateLabel} meeting?</DialogTitle>
              <DialogDescription>
                Members see the reason on the meeting page, and everyone who RSVP&apos;d going or maybe gets a notification. You can restore it
                later.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-reason`}>Reason members will see</Label>
              <Textarea
                id={`${id}-reason`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                minLength={MEETING_LIMITS.reasonMin}
                maxLength={MEETING_LIMITS.reason}
                rows={3}
                required
                placeholder="e.g. School is closed for snow — see you next Tuesday!"
              />
            </div>
            <FormMessage result={result && !result.ok ? result : null} />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={pending}>
                  Keep meeting
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                disabled={pending || reason.trim().length < MEETING_LIMITS.reasonMin}
                aria-busy={pending || undefined}
                className="bg-destructive text-white hover:bg-destructive/90 dark:text-background"
              >
                {pending && <Spinner aria-hidden data-icon="inline-start" />}
                Cancel meeting
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {attended > 0 && <p className="text-xs text-muted-foreground">Members already checked in, so this meeting can&apos;t be cancelled.</p>}
    </>
  );
}

/** One in-app reminder per meeting to members who RSVP'd going or maybe. */
export function ReminderButton({
  meetingId,
  recipients,
  sentAt,
  blockedReason,
}: {
  meetingId: string;
  recipients: number;
  sentAt: string | null;
  blockedReason: string | null;
}) {
  if (sentAt) {
    return (
      <p className="flex items-start gap-2 text-sm text-leaf-ink">
        <BellRing aria-hidden className="mt-0.5 size-4 shrink-0" />
        Reminder sent {formatClub(sentAt, "EEE, MMM d 'at' h:mm a")}. One reminder per meeting keeps notifications calm.
      </p>
    );
  }
  if (blockedReason) return <p className="text-sm text-muted-foreground">{blockedReason}</p>;
  if (recipients === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nobody has answered “Going” or “Maybe” yet. The button for a reminder appears here as soon as someone does.
      </p>
    );
  }
  return (
    <ConfirmDialog
      title={`Send a reminder to ${recipients} ${recipients === 1 ? "member" : "members"}?`}
      description="Members who answered “Going” or “Maybe” get one notification with the time and place. You can send one reminder per meeting."
      confirmLabel="Send reminder"
      emoji="alarm-clock"
      onConfirm={() => sendReminderAction(meetingId)}
      trigger={
        <Button type="button" variant="outline" className="w-full justify-start">
          <BellRing aria-hidden data-icon="inline-start" />
          Send reminder · {recipients}
        </Button>
      }
    />
  );
}
