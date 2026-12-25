"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ListChecks, LockKeyhole, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { useUnsavedText } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { keepForm } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { logHoursAction, updateLogAction, type LogFormState } from "../actions";
import { CATEGORY_META, OPPORTUNITY_CATEGORIES, OTHER_ORGANIZATION, VOLUNTEER_LIMITS } from "../constants";
import type { OpportunityOption } from "../queries";
import { hoursAsDuration, isQuarterHour } from "../service";

export type LogFormValues = {
  id: string;
  opportunityId: string | null;
  organization: string;
  activity: string;
  servedOn: string;
  hours: number;
  reflection: string;
};

export type LogHoursFormProps = {
  options: OpportunityOption[];
  /** Club-day bounds for the date picker. */
  today: string;
  earliest: string;
  /** Editing an existing pending entry. */
  initial?: LogFormValues;
  /** Preselect a listing (from ?opportunity=). */
  defaultOpportunityId?: string | null;
  /** Called after a successful save (edit mode closes its dialog). */
  onDone?: () => void;
  onCancel?: () => void;
  className?: string;
};

const logHours = keepForm(logHoursAction);
const updateLog = keepForm(updateLogAction);
const INVALID = 'input[aria-invalid="true"], select[aria-invalid="true"], textarea[aria-invalid="true"]';

/**
 * Log new hours or edit a pending entry. Pick a listing or "Somewhere else" (then type the
 * organization), what you did, the date, quarter hours and an optional private reflection.
 */
export function LogHoursForm({ options, today, earliest, initial, defaultOpportunityId, onDone, onCancel, className }: LogHoursFormProps) {
  const editing = !!initial;
  const id = useId();
  const [state, formAction, pending] = useActionState<LogFormState, FormData>(editing ? updateLog : logHours, null);
  const formRef = useRef<HTMLFormElement>(null);
  useUnsavedText(formRef, state);
  const successRef = useRef<HTMLDivElement>(null);
  const handled = useRef<LogFormState>(null);
  const [dismissedAt, setDismissedAt] = useState(0);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (!state.ok) {
      formRef.current?.querySelector<HTMLElement>(INVALID)?.focus();
      return;
    }
    if (editing) {
      toast.success(state.message ?? "Saved.");
      onDone?.();
    } else {
      successRef.current?.focus();
    }
  }, [state, editing, onDone]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  const showSuccess = !editing && state?.ok === true && state.data.at !== dismissedAt;
  if (showSuccess && state?.ok) {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className={cn("grid justify-items-center gap-3 rounded-xl bg-leaf-soft px-5 py-8 text-center outline-none ring-1 ring-leaf/40", className)}
      >
        <Emoji name="party-popper" size={56} decorative className="animate-pop" />
        <p className="font-display text-xl font-semibold text-foreground">{state.message}</p>
        <p className="max-w-sm text-sm text-muted-foreground">You&apos;ll get a notification when it&apos;s reviewed. Approved hours earn XP and go on your service record.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={() => setDismissedAt(state.data.at)}>
            <Plus aria-hidden data-icon="inline-start" />
            Log more hours
          </Button>
          <Button asChild variant="outline">
            <a href="#entries">
              <ListChecks aria-hidden data-icon="inline-start" />
              See my entries
            </a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={onSubmit} noValidate className={cn("grid gap-5", className)}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <LogFields
        key={dismissedAt}
        id={id}
        options={options}
        today={today}
        earliest={earliest}
        initial={initial}
        defaultOpportunityId={defaultOpportunityId}
        state={state}
        pending={pending}
      />
      <p className="flex gap-2 rounded-lg bg-secondary px-3 py-2.5 text-xs leading-relaxed text-secondary-foreground">
        <LockKeyhole aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>
          <span className="font-semibold">Private.</span> Only you and the club advisor can see your entries. Leave out phone numbers and home
          addresses.
        </span>
      </p>
      <FormMessage result={state && !state.ok ? state : null} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
          {pending ? "Saving…" : editing ? "Save changes" : "Log hours"}
        </Button>
      </div>
    </form>
  );
}

function LogFields({
  id,
  options,
  today,
  earliest,
  initial,
  defaultOpportunityId,
  state,
  pending,
}: {
  id: string;
  options: OpportunityOption[];
  today: string;
  earliest: string;
  initial?: LogFormValues;
  defaultOpportunityId?: string | null;
  state: LogFormState;
  pending: boolean;
}) {
  const startChoice = initial
    ? (initial.opportunityId && options.some((option) => option.id === initial.opportunityId) ? initial.opportunityId : OTHER_ORGANIZATION)
    : defaultOpportunityId && options.some((option) => option.id === defaultOpportunityId) ? defaultOpportunityId : "";
  const [choice, setChoice] = useState(startChoice);
  const [hours, setHours] = useState(initial ? String(initial.hours) : "");
  const [reflectionLength, setReflectionLength] = useState(initial?.reflection.length ?? 0);
  const typedHours = Number(hours);
  const hoursHint = hours && Number.isFinite(typedHours) && typedHours > 0 && isQuarterHour(typedHours) && typedHours <= VOLUNTEER_LIMITS.maxHours
    ? `= ${hoursAsDuration(typedHours)}`
    : "Quarter hours, up to 12";
  const selected = options.find((option) => option.id === choice);

  const errors = {
    opportunityId: getFieldError(state, "opportunityId"),
    organization: getFieldError(state, "organization"),
    activity: getFieldError(state, "activity"),
    servedOn: getFieldError(state, "servedOn"),
    hours: getFieldError(state, "hours"),
    reflection: getFieldError(state, "reflection"),
  };
  const grouped = OPPORTUNITY_CATEGORIES.map((category) => ({ category, items: options.filter((option) => option.category === category) }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-where`}>Where did you serve?</FieldLabel>
        <NativeSelect
          id={`${id}-where`}
          name="opportunityId"
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
          disabled={pending}
          aria-invalid={!!errors.opportunityId}
          aria-describedby={`${id}-where-help ${id}-where-error`}
          className="w-full [&_select]:h-10"
        >
          <NativeSelectOption value="">Choose a listing…</NativeSelectOption>
          {grouped.map((group) => (
            <NativeSelectOptGroup key={group.category} label={CATEGORY_META[group.category].label}>
              {group.items.map((option) => (
                <NativeSelectOption key={option.id} value={option.id}>
                  {option.org} — {option.title}
                </NativeSelectOption>
              ))}
            </NativeSelectOptGroup>
          ))}
          <NativeSelectOptGroup label="Not listed">
            <NativeSelectOption value={OTHER_ORGANIZATION}>Somewhere else (type the organization)</NativeSelectOption>
          </NativeSelectOptGroup>
        </NativeSelect>
        <FieldDescription id={`${id}-where-help`}>
          {selected ? `Logging for ${selected.org}.` : "Pick one of the club's listings, or choose “Somewhere else”."}
        </FieldDescription>
        <FieldError id={`${id}-where-error`}>{errors.opportunityId}</FieldError>
      </Field>

      {choice === OTHER_ORGANIZATION && (
        <Field>
          <FieldLabel htmlFor={`${id}-organization`}>Organization</FieldLabel>
          <Input
            id={`${id}-organization`}
            name="organization"
            defaultValue={initial && !initial.opportunityId ? initial.organization : ""}
            maxLength={VOLUNTEER_LIMITS.organization}
            disabled={pending}
            className="h-10"
            placeholder="e.g. Eastside Animal Rescue"
            aria-invalid={!!errors.organization}
            aria-describedby={`${id}-organization-error`}
            autoComplete="off"
          />
          <FieldError id={`${id}-organization-error`}>{errors.organization}</FieldError>
        </Field>
      )}

      <Field>
        <FieldLabel htmlFor={`${id}-activity`}>What did you do?</FieldLabel>
        <Input
          id={`${id}-activity`}
          name="activity"
          defaultValue={initial?.activity ?? ""}
          maxLength={VOLUNTEER_LIMITS.activity}
          disabled={pending}
          className="h-10"
          placeholder="e.g. Sorted donated food and restocked shelves"
          aria-invalid={!!errors.activity}
          aria-describedby={`${id}-activity-error`}
          autoComplete="off"
        />
        <FieldError id={`${id}-activity-error`}>{errors.activity}</FieldError>
      </Field>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Field>
          <FieldLabel htmlFor={`${id}-date`}>Date</FieldLabel>
          <Input
            id={`${id}-date`}
            type="date"
            name="servedOn"
            min={earliest}
            max={today}
            defaultValue={initial?.servedOn ?? today}
            disabled={pending}
            className="h-10"
            aria-invalid={!!errors.servedOn}
            aria-describedby={`${id}-date-help ${id}-date-error`}
          />
          <FieldDescription id={`${id}-date-help`} className="text-xs">No future dates</FieldDescription>
          <FieldError id={`${id}-date-error`}>{errors.servedOn}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-hours`}>Hours</FieldLabel>
          <Input
            id={`${id}-hours`}
            type="number"
            name="hours"
            inputMode="decimal"
            min={VOLUNTEER_LIMITS.minHours}
            max={VOLUNTEER_LIMITS.maxHours}
            step={0.25}
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            disabled={pending}
            className="h-10 tabular-nums"
            placeholder="e.g. 1.5"
            aria-invalid={!!errors.hours}
            aria-describedby={`${id}-hours-help ${id}-hours-error`}
          />
          <FieldDescription id={`${id}-hours-help`} aria-live="polite" className="text-xs tabular-nums">{hoursHint}</FieldDescription>
          <FieldError id={`${id}-hours-error`}>{errors.hours}</FieldError>
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={`${id}-reflection`}>
          Reflection <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Textarea
          id={`${id}-reflection`}
          name="reflection"
          rows={3}
          defaultValue={initial?.reflection ?? ""}
          maxLength={VOLUNTEER_LIMITS.reflection}
          disabled={pending}
          onChange={(event) => setReflectionLength(event.target.value.length)}
          placeholder="What did you learn, or what surprised you?"
          aria-invalid={!!errors.reflection}
          aria-describedby={`${id}-reflection-help ${id}-reflection-error`}
          className="min-h-20"
        />
        <p id={`${id}-reflection-help`} className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>A sentence or two helps you remember it later.</span>
          <span className="shrink-0 whitespace-nowrap tabular-nums">
            {reflectionLength.toLocaleString("en-US")} / {VOLUNTEER_LIMITS.reflection.toLocaleString("en-US")}
          </span>
        </p>
        <FieldError id={`${id}-reflection-error`}>{errors.reflection}</FieldError>
      </Field>
    </>
  );
}
