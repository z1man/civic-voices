"use client";

import { useContext, useId, useState } from "react";
import { BellRing, CalendarX2, Copy, RotateCcw, RotateCw, Send, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { cancelEventAction, deleteDraftAction, duplicateEventAction, publishEventAction, restoreEventAction, sendReminderAction } from "../../actions";
import { EVENT_LIMITS, type EventAudience } from "../../constants";
import { BusyButton, CheckField, EditorContext, TextareaField } from "./form";

const TITLE = "font-display text-xl leading-tight font-semibold";
const DESTRUCTIVE = "bg-destructive text-white hover:bg-destructive/90 dark:text-background";
const ROW = "w-full justify-start";

/**
 * Who will see the event, and whether every member hears about it. Opened by the editor once everything is saved.
 * Publishes the version in the editor only: if someone else changed the event since, the organizer reads it first.
 */
export function PublishDialog({
  open,
  onOpenChange,
  eventId,
  version,
  title,
  audience,
  over,
  signUpsClosed,
  onLoadLatest,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  version: number;
  title: string;
  audience: EventAudience;
  /** Adding a past event for the record: nobody is notified. */
  over: boolean;
  /** The closing time in the form has already passed. */
  signUpsClosed: boolean;
  onLoadLatest: () => void;
}) {
  const [notify, setNotify] = useState(true);
  const { pending, result, run, reset } = useServerAction<{ slug: string }>();
  const conflict = getFieldError(result, "version") === "conflict";
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pr-8">
          <DialogTitle className={TITLE}>Publish “{title}”?</DialogTitle>
          <DialogDescription>
            {audience === "public" ? "It appears in the members' hub and on the public website, where anyone can read it." : "It appears in the hub for everyone who is signed in."}
            {over
              ? " It's already over, so it goes straight to past events."
              : signUpsClosed
                ? " Nobody can sign up, because the closing time you set has passed. Change it first if people should still be able to."
                : " Members can sign up right away."}
          </DialogDescription>
        </DialogHeader>
        {over ? (
          <p className="text-sm text-muted-foreground">Nobody gets a notification about an event that&apos;s over.</p>
        ) : (
          <CheckField
            label="Tell every member"
            hint="Everyone gets one notification with the date and place."
            checked={notify}
            onCheckedChange={(checked) => setNotify(checked === true)}
            disabled={pending}
          />
        )}
        <FormMessage result={result && !result.ok ? result : null} />
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Not yet
            </Button>
          </DialogClose>
          {conflict ? (
            <Button type="button" onClick={onLoadLatest}>
              <RotateCw aria-hidden data-icon="inline-start" />
              Load the latest version
            </Button>
          ) : (
            <BusyButton
              type="button"
              busy={pending}
              busyLabel="Publishing…"
              onClick={() => run(() => publishEventAction({ eventId, version, notify: notify && !over }), { toastError: false, onSuccess: () => onOpenChange(false) })}
            >
              <Send aria-hidden data-icon="inline-start" />
              Publish event
            </BusyButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Call the event off. The reason goes to everyone who signed up and stays on the event page. */
export function CancelEvent({ eventId, title, people }: { eventId: string; title: string; people: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, result, run, reset } = useServerAction<{ slug: string }>();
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
        <Button type="button" variant="outline" className={ROW}>
          <CalendarX2 aria-hidden data-icon="inline-start" />
          Cancel event
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => cancelEventAction(eventId, reason), {
              toastError: false,
              onSuccess: () => {
                setOpen(false);
                setReason("");
              },
            });
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className={TITLE}>Cancel “{title}”?</DialogTitle>
            <DialogDescription>
              {people > 0 ? `${plural(people, "person", "people")} signed up or waiting will get a notification with your reason.` : "Nobody has signed up yet."} You can restore the
              event later, with every sign-up in place.
            </DialogDescription>
          </DialogHeader>
          <TextareaField
            label="Reason"
            hint="Members see this in the notification and on the event page."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={EVENT_LIMITS.reason}
            rows={3}
            required
            placeholder="e.g. School is closed because of the weather. We'll pick a new date."
          />
          <FormMessage result={result && !result.ok ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Keep event
              </Button>
            </DialogClose>
            <BusyButton type="submit" variant="destructive" className={DESTRUCTIVE} busy={pending} disabled={reason.trim().length < EVENT_LIMITS.reasonMin}>
              Cancel event
            </BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreEvent({ eventId, version, title, people, over }: { eventId: string; version: number; title: string; people: number; over: boolean }) {
  // The editor keeps showing the text it opened, even when the page brings newer data.
  const onScreen = useContext(EditorContext)?.version ?? version;
  return (
    <ConfirmDialog
      title={`Restore “${title}”?`}
      description={
        over
          ? "It moves back to past events. Nobody gets a notification, because the event is over."
          : `It's back on the list at the same time and place. ${people > 0 ? `${plural(people, "person", "people")} who signed up or waited will hear that it's back on.` : "Nobody had signed up."}`
      }
      confirmLabel="Restore event"
      onConfirm={() => restoreEventAction({ eventId, version: onScreen })}
      trigger={
        <Button type="button" variant="outline" className={ROW}>
          <RotateCcw aria-hidden data-icon="inline-start" />
          Restore event
        </Button>
      }
    />
  );
}

/** Opens the copy, so the organizer can check its date right away. It copies what is saved, so unsaved edits come first. */
export function DuplicateEvent({ eventId }: { eventId: string }) {
  const hint = useId();
  const dirty = useContext(EditorContext)?.dirty ?? false;
  const { pending, run } = useServerAction<{ id: string }>();
  return (
    <div>
      {dirty ? (
        <ConfirmDialog
          title="Duplicate without your changes?"
          description="The copy is made from the last saved version. Your unsaved changes won't be in it, and they're lost when it opens. To keep them, save first."
          confirmLabel="Duplicate anyway"
          cancelLabel="Keep editing"
          onConfirm={() => duplicateEventAction(eventId)}
          trigger={
            <Button type="button" variant="outline" className={ROW} aria-describedby={hint}>
              <Copy aria-hidden data-icon="inline-start" />
              Duplicate
            </Button>
          }
        />
      ) : (
        <BusyButton
          type="button"
          variant="outline"
          className={ROW}
          busy={pending}
          busyLabel="Copying…"
          aria-describedby={hint}
          onClick={() => run(() => duplicateEventAction(eventId))}
        >
          {!pending && <Copy aria-hidden data-icon="inline-start" />}
          Duplicate
        </BusyButton>
      )}
      <p id={hint} className="mt-1.5 text-xs text-muted-foreground">
        Makes a new draft with the same details and helper roles, without the people.
      </p>
    </div>
  );
}

export function DeleteDraft({ eventId, title, fromIdea }: { eventId: string; title: string; fromIdea: boolean }) {
  return (
    <ConfirmDialog
      destructive
      title={`Delete “${title}”?`}
      description={`This removes the draft and its helper roles.${fromIdea ? " The member's idea opens for votes again." : ""} This can't be undone.`}
      confirmLabel="Delete draft"
      onConfirm={() => deleteDraftAction(eventId)}
      trigger={
        <Button type="button" variant="ghost" className={`${ROW} text-destructive hover:bg-destructive/10 hover:text-destructive`}>
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete draft
        </Button>
      }
    />
  );
}

/** One reminder, to people with a spot; moving the event to another day allows a new one. */
export function SendReminder({ eventId, recipients }: { eventId: string; recipients: number }) {
  return (
    <ConfirmDialog
      title={`Remind ${plural(recipients, "person", "people")}?`}
      description="Everyone with a spot gets one notification with the time and place. You can send one reminder, and another one if the event moves to a different day."
      confirmLabel="Send reminder"
      onConfirm={() => sendReminderAction(eventId)}
      trigger={
        <Button type="button" variant="outline" className={ROW}>
          <BellRing aria-hidden data-icon="inline-start" />
          Send reminder
        </Button>
      }
    />
  );
}
