"use client";

import { useCallback, useId, useState } from "react";
import { CalendarPlus, CalendarX2, RotateCcw, Trash2 } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { useUnsavedChanges } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDay, isDateKey } from "@/lib/dates";
import { plural } from "@/lib/text";
import { clubDateTime } from "@/lib/time";
import { CLASS_LIMITS } from "../../constants";
import {
  cancelSessionAction,
  createSessionsAction,
  deleteSessionAction,
  restoreSessionAction,
  updateSessionAction,
  updateSessionNotesAction,
  type CreatedState,
  type SavedState,
} from "../actions";
import { STAFF_LIMITS } from "../constants";
import { seriesDates, sessionTitles } from "../logic";
import { BusyButton, CheckField, TextField, useSaved } from "./form";

const failure = (state: CreatedState | SavedState) => (state && !state.ok ? state : null);

/** The class's usual place and online room, shown as what applies when a field stays empty. */
type Usual = { place: string; room: string | null };

function PlaceFields({ usual, location, onlineUrl, state }: { usual: Usual; location?: string; onlineUrl?: string | null; state: CreatedState | SavedState }) {
  return (
    <>
      <TextField
        label="Place"
        optional
        name="location"
        maxLength={CLASS_LIMITS.location}
        defaultValue={location}
        placeholder={usual.place || "e.g. Room 204"}
        hint={usual.place ? `Empty means the usual place, ${usual.place}.` : "Only people in the class see it."}
        error={getFieldError(state, "location")}
      />
      <TextField
        label="Online room"
        optional
        name="onlineUrl"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        maxLength={CLASS_LIMITS.url}
        defaultValue={onlineUrl ?? ""}
        placeholder="https://"
        hint={usual.room ? "Empty means the class's usual online room." : "Students can open it from 15 minutes before the start."}
        error={getFieldError(state, "onlineUrl")}
      />
    </>
  );
}

export type NewSessionDefaults = { date: string; startTime: string; endTime: string };

/** Add one session, or the same time every week. Lists exactly what will be added before it happens. */
export function AddSessionsDialog({
  classId,
  defaults,
  usual,
  existingTitles,
}: {
  classId: string;
  defaults: NewSessionDefaults;
  usual: Usual;
  existingTitles: string[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button">
          <CalendarPlus aria-hidden data-icon="inline-start" />
          Add sessions
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="font-display text-xl leading-tight font-semibold">Add sessions</DialogTitle>
          <DialogDescription>Times are in club time (Pacific). Students see new sessions on their class page and calendar.</DialogDescription>
        </DialogHeader>
        <AddSessionsForm {...{ classId, defaults, usual, existingTitles }} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddSessionsForm({
  classId,
  defaults,
  usual,
  existingTitles,
  onDone,
}: {
  classId: string;
  defaults: NewSessionDefaults;
  usual: Usual;
  existingTitles: string[];
  onDone: () => void;
}) {
  const { state, pending, formProps } = useActionForm<CreatedState>(createSessionsAction, null);
  const close = useCallback(() => onDone(), [onDone]);
  useSaved(state, close);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaults.date);
  const [weekly, setWeekly] = useState(false);
  const [weeks, setWeeks] = useState("6");
  const [numbered, setNumbered] = useState(true);
  const error = (field: string) => getFieldError(state, field);

  const count = weekly ? Math.min(STAFF_LIMITS.seriesWeeks, Math.max(1, Math.floor(Number(weeks)) || 1)) : 1;
  const dates = isDateKey(date) ? seriesDates(date, count) : [];
  const titles = sessionTitles(title.trim() || "Session", count, weekly && numbered, existingTitles);

  return (
    <form {...formProps} noValidate className="grid grid-cols-1 gap-5">
      <input type="hidden" name="classId" value={classId} />
      <TextField
        label="Title"
        name="title"
        required
        maxLength={CLASS_LIMITS.sessionTitle}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={weekly ? "e.g. Workshop" : "e.g. Finding your main point"}
        error={error("title")}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label={weekly ? "First date" : "Date"}
          name="date"
          type="date"
          required
          value={date}
          onChange={(event) => setDate(event.target.value)}
          error={error("date")}
        />
        <TextField label="Starts" name="startTime" type="time" step={300} required defaultValue={defaults.startTime} error={error("startTime")} />
        <TextField label="Ends" name="endTime" type="time" step={300} required defaultValue={defaults.endTime} error={error("endTime")} />
      </div>
      <div className="grid gap-4 rounded-lg bg-muted/50 p-4">
        <CheckField label="Repeat every week" checked={weekly} onCheckedChange={(checked) => setWeekly(checked === true)} />
        {weekly && (
          <>
            <TextField
              label="Number of weeks"
              name="weeks"
              type="number"
              inputMode="numeric"
              min={1}
              max={STAFF_LIMITS.seriesWeeks}
              required
              value={weeks}
              onChange={(event) => setWeeks(event.target.value)}
              hint={`Up to ${STAFF_LIMITS.seriesWeeks}. You can cancel, move, or delete each session on its own later.`}
              error={error("weeks")}
              fieldClassName="max-w-60"
            />
            <CheckField label="Number the titles" name="numbered" checked={numbered} onCheckedChange={(checked) => setNumbered(checked === true)} />
          </>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <PlaceFields usual={usual} state={state} />
      </div>
      {weekly && dates.length > 0 && (
        <div className="rounded-lg p-4 ring-1 ring-foreground/10">
          <p className="text-sm font-medium" aria-live="polite">
            This adds {plural(dates.length, "session")}
          </p>
          <ol className="mt-2 grid max-h-40 gap-1 overflow-y-auto text-sm text-muted-foreground">
            {dates.map((key, index) => (
              <li key={key} className="flex justify-between gap-4">
                <span className="min-w-0 truncate">{titles[index]}</span>
                <span className="shrink-0 tabular-nums">{formatDay(clubDateTime(key, "12:00"))}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <FormMessage result={failure(state)} />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <BusyButton type="submit" busy={pending} busyLabel="Adding…">
          {count === 1 ? "Add session" : `Add ${count} sessions`}
        </BusyButton>
      </DialogFooter>
    </form>
  );
}

export type SessionDetails = { id: string; title: string; date: string; startTime: string; endTime: string; location: string; onlineUrl: string | null };

export function SessionDetailsForm({ classId, session, usual, readOnly, draft }: { classId: string; session: SessionDetails; usual: Usual; readOnly: boolean; draft: boolean }) {
  const { state, pending, formProps } = useActionForm<SavedState>(updateSessionAction, null);
  useSaved(state);
  const error = (field: string) => getFieldError(state, field);
  return (
    <form {...formProps} noValidate>
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="sessionId" value={session.id} />
      <fieldset disabled={readOnly} className="grid min-w-0 grid-cols-1 gap-4 disabled:opacity-70">
        <legend className="sr-only">Session details</legend>
        <TextField label="Title" name="title" required maxLength={CLASS_LIMITS.sessionTitle} defaultValue={session.title} error={error("title")} />
        <TextField label="Date" name="date" type="date" required defaultValue={session.date} error={error("date")} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Starts" name="startTime" type="time" step={300} required defaultValue={session.startTime} error={error("startTime")} />
          <TextField label="Ends" name="endTime" type="time" step={300} required defaultValue={session.endTime} error={error("endTime")} />
        </div>
        <PlaceFields usual={usual} location={session.location} onlineUrl={session.onlineUrl} state={state} />
        <FormMessage result={failure(state)} />
        {!readOnly && (
          <>
            <BusyButton type="submit" busy={pending} busyLabel="Saving…" className="w-fit">
              Save session
            </BusyButton>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {draft ? "The class is still a draft, so students aren't notified." : "Students are notified when the time or place changes, as long as the session is still ahead."}
            </p>
          </>
        )}
      </fieldset>
    </form>
  );
}

const NOTES = {
  plan: {
    label: "Plan",
    placeholder: "1. Warm-up\n2. Today's skill\n3. Practice in pairs",
    helper: "What you'll do. Students see it as soon as you save it.",
    save: "Save plan",
  },
  recap: {
    label: "Recap",
    placeholder: "What we did, and what to do before next time",
    helper: "For anyone who missed the session. First names only, no personal details.",
    save: "Save recap",
  },
} as const;

/** The plan or the recap of a session (Markdown). Saving an empty box removes it. */
export function SessionNotesForm({ classId, sessionId, field, initial, disabled }: { classId: string; sessionId: string; field: "plan" | "recap"; initial: string; disabled: boolean }) {
  const { state, pending, formProps } = useActionForm<SavedState>(updateSessionNotesAction, null, { guard: false });
  useSaved(state);
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  // Not by comparing texts: a co-teacher's edit changes the text, too.
  useUnsavedChanges(value !== initial);
  // After a save, or a co-teacher's edit, the page sends the stored text again. Typed text is never replaced.
  if (saved !== initial) {
    setSaved(initial);
    if (value === saved || value.trim() === initial) setValue(initial);
  }
  const copy = NOTES[field];
  return (
    <form {...formProps} noValidate className="grid gap-3">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="field" value={field} />
      <MarkdownEditor
        name="body"
        aria-label={copy.label}
        rows={6}
        maxLength={CLASS_LIMITS.sessionNotes}
        value={value}
        onValueChange={setValue}
        placeholder={copy.placeholder}
        helperText={copy.helper}
        disabled={disabled}
        error={getFieldError(state, "body")}
      />
      <FormMessage result={state && !state.ok && !state.fieldErrors ? state : null} />
      {!disabled && (
        <div className="flex items-center gap-3">
          <BusyButton type="submit" variant="secondary" busy={pending} busyLabel="Saving…" disabled={value === initial}>
            {copy.save}
          </BusyButton>
          {value !== initial && !pending && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
        </div>
      )}
    </form>
  );
}

export type SessionStatusProps = {
  classId: string;
  sessionId: string;
  title: string;
  /** "Wed, Jan 6" */
  day: string;
  cancelled: boolean;
  ended: boolean;
  /** Students of a draft class aren't notified. */
  draft: boolean;
  marks: number;
  linked: number;
};

export function SessionStatusControls({ classId, sessionId, title, day, cancelled, ended, draft, marks, linked }: SessionStatusProps) {
  const deleted = [
    marks > 0 ? `This also deletes the attendance of ${plural(marks, "student")}; XP they earned stays.` : null,
    linked > 0 ? "Its materials and assignments stay in the class." : null,
    !ended && !cancelled && !draft ? "Students aren't told. If they may be planning to come, cancel the session instead." : null,
    "This can't be undone.",
  ].filter(Boolean);
  return (
    <div className="flex flex-wrap gap-2">
      {cancelled ? (
        <ConfirmDialog
          title={`Restore “${title}”?`}
          description={
            ended
              ? "It counts as a session that took place, and you can take attendance."
              : draft
                ? "It's back on the schedule. The class is still a draft, so nobody is notified."
                : "It's back on the schedule, and the class gets a notification."
          }
          confirmLabel="Restore session"
          onConfirm={() => restoreSessionAction(classId, sessionId)}
          trigger={
            <Button type="button" variant="outline" size="sm">
              <RotateCcw aria-hidden data-icon="inline-start" />
              Restore session
            </Button>
          }
        />
      ) : (
        <CancelSessionDialog {...{ classId, sessionId, title, day, ended, draft }} />
      )}
      <ConfirmDialog
        destructive
        title={`Delete “${title}”?`}
        description={deleted.join(" ")}
        confirmLabel="Delete session"
        onConfirm={() => deleteSessionAction(classId, sessionId)}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 aria-hidden data-icon="inline-start" />
            Delete session
          </Button>
        }
      />
    </div>
  );
}

function CancelSessionDialog({ classId, sessionId, title, day, ended, draft }: Pick<SessionStatusProps, "classId" | "sessionId" | "title" | "day" | "ended" | "draft">) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, result, run, reset } = useServerAction();

  function change(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setReason("");
      reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <CalendarX2 aria-hidden data-icon="inline-start" />
          Cancel session
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => cancelSessionAction(classId, sessionId, reason), { toastError: false, onSuccess: () => setOpen(false) });
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">
              Cancel “{title}” on {day}?
            </DialogTitle>
            <DialogDescription>
              {ended
                ? "It stays on the list as cancelled and doesn't count for attendance. You can restore it later."
                : draft
                  ? "The class is still a draft, so nobody is notified. The session stays on the schedule as cancelled, with your reason. You can restore it later."
                  : "The class gets a notification with your reason, and the session stays on the schedule as cancelled. You can restore it later."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-reason`}>Reason students will see</Label>
            <Textarea
              id={`${id}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={CLASS_LIMITS.reason}
              rows={3}
              required
              placeholder="e.g. School closes early that day. We'll pick this up next week."
            />
          </div>
          <FormMessage result={result && !result.ok ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Keep session
              </Button>
            </DialogClose>
            <BusyButton
              type="submit"
              variant="destructive"
              busy={pending}
              disabled={reason.trim().length < STAFF_LIMITS.textMin}
              className="bg-destructive text-white hover:bg-destructive/90 dark:text-background"
            >
              Cancel session
            </BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
