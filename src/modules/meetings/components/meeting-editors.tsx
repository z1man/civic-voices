"use client";

import { useEffect, useId, useRef } from "react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { updateMeetingDetailsAction, updateMeetingNotesAction, type MeetingFormState } from "../actions";
import { MEETING_LIMITS } from "../constants";

function useSavedToast(state: MeetingFormState, fallback: string) {
  const handled = useRef<MeetingFormState>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? fallback);
  }, [state, fallback]);
}

/** Title, start/end time and location. The date is the meeting's key (cancel + add a special meeting to move it). */
export function MeetingDetailsForm({
  meetingId,
  title,
  startTime,
  endTime,
  location,
  dateLabel,
}: {
  meetingId: string;
  title: string;
  startTime: string;
  endTime: string;
  location: string;
  dateLabel: string;
}) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<MeetingFormState>(updateMeetingDetailsAction, null);
  useSavedToast(state, "Details saved.");
  const error = (field: string) => getFieldError(state, field);

  return (
    <form {...formProps} className="grid gap-4" noValidate>
      <input type="hidden" name="meetingId" value={meetingId} />
      <FormMessage result={state && !state.ok && !state.fieldErrors ? state : null} />
      <Field data-invalid={!!error("title") || undefined}>
        <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
        <Input
          id={`${id}-title`}
          name="title"
          defaultValue={title}
          required
          maxLength={MEETING_LIMITS.title}
          aria-invalid={!!error("title") || undefined}
          aria-describedby={`${id}-title-error`}
        />
        <FieldError id={`${id}-title-error`}>{error("title")}</FieldError>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field data-invalid={!!error("startTime") || undefined}>
          <FieldLabel htmlFor={`${id}-start`}>Starts</FieldLabel>
          <Input id={`${id}-start`} name="startTime" type="time" step={300} defaultValue={startTime} required aria-invalid={!!error("startTime") || undefined} />
          <FieldError>{error("startTime")}</FieldError>
        </Field>
        <Field data-invalid={!!error("endTime") || undefined}>
          <FieldLabel htmlFor={`${id}-end`}>Ends</FieldLabel>
          <Input id={`${id}-end`} name="endTime" type="time" step={300} defaultValue={endTime} required aria-invalid={!!error("endTime") || undefined} />
          <FieldError>{error("endTime")}</FieldError>
        </Field>
      </div>
      <Field data-invalid={!!error("location") || undefined}>
        <FieldLabel htmlFor={`${id}-location`}>Location</FieldLabel>
        <Input
          id={`${id}-location`}
          name="location"
          defaultValue={location}
          required
          maxLength={MEETING_LIMITS.location}
          aria-invalid={!!error("location") || undefined}
          aria-describedby={`${id}-location-hint`}
        />
        <FieldDescription id={`${id}-location-hint`}>
          Shown to members. Leave it as it is for the usual room. The public schedule only names the school.
        </FieldDescription>
        <FieldError>{error("location")}</FieldError>
      </Field>
      <p className="text-xs text-muted-foreground">
        {dateLabel}, Pacific time. To move a meeting to another day, cancel it and add a special meeting. Members who RSVP&apos;d hear about
        time or place changes.
      </p>
      <Button type="submit" disabled={pending} aria-busy={pending || undefined} className="w-fit">
        {pending && <Spinner aria-hidden data-icon="inline-start" />}
        {pending ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}

const NOTES_COPY = {
  agenda: {
    label: "Agenda",
    placeholder: "1. Warm-up (10 min)\n2. Workshop: …\n3. Table Topics …",
    helper: "Members see the agenda on the meeting page before the meeting. Markdown works.",
    save: "Save agenda",
  },
  minutes: {
    label: "Minutes",
    placeholder: "What we did, what we decided, and what's next…",
    helper: "Post a short recap after the meeting — first names only, no personal details.",
    save: "Save minutes",
  },
} as const;

/** Agenda or minutes (Markdown, members-only). Saving an empty box clears it. */
export function MeetingNotesForm({ meetingId, field, initial }: { meetingId: string; field: "agenda" | "minutes"; initial: string }) {
  const copy = NOTES_COPY[field];
  const { state, pending, formProps } = useActionForm<MeetingFormState>(updateMeetingNotesAction, null);
  useSavedToast(state, `${copy.label} saved.`);

  return (
    <form {...formProps} className="grid gap-3" noValidate>
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="field" value={field} />
      <FormMessage result={state && !state.ok && !getFieldError(state, "body") ? state : null} />
      <MarkdownEditor
        name="body"
        label={copy.label}
        defaultValue={initial}
        maxLength={field === "agenda" ? MEETING_LIMITS.agenda : MEETING_LIMITS.minutes}
        rows={8}
        placeholder={copy.placeholder}
        helperText={copy.helper}
        error={getFieldError(state, "body")}
      />
      <Button type="submit" variant="secondary" disabled={pending} aria-busy={pending || undefined} className="w-fit">
        {pending && <Spinner aria-hidden data-icon="inline-start" />}
        {pending ? "Saving…" : copy.save}
      </Button>
    </form>
  );
}
