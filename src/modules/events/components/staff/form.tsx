"use client";

import { createContext, useEffect, useId, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

/** Building blocks of the organizer forms: labelled controls, cards and busy buttons. */

/** What the event editor on the page holds right now, for the actions next to it. */
export const EditorContext = createContext<{ /** The version of the text on screen. */ version: number; dirty: boolean } | null>(null);

type Labelled = {
  label: string;
  /** Sentence under the field. */
  hint?: React.ReactNode;
  error?: string;
  /** Adds "optional" to the label. */
  optional?: boolean;
  fieldClassName?: string;
};
type Control = { id: string; "aria-invalid": true | undefined; "aria-describedby": string | undefined };

/** Label, control, hint and error, wired together for screen readers. */
export function LabelledField({
  id: givenId,
  label,
  hint,
  error,
  optional,
  fieldClassName,
  children,
}: Labelled & { id?: string; children: (control: Control) => React.ReactNode }) {
  const ownId = useId();
  const id = givenId ?? ownId;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <Field data-invalid={!!error || undefined} className={cn("content-start gap-2", fieldClassName)}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">optional</span>}
      </FieldLabel>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {hint && (
        <FieldDescription id={`${id}-hint`} className="text-xs">
          {hint}
        </FieldDescription>
      )}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
}

export function TextField({ id, label, hint, error, optional, fieldClassName, className, ...props }: Labelled & React.ComponentProps<typeof Input>) {
  return (
    <LabelledField {...{ id, label, hint, error, optional, fieldClassName }}>
      {(control) => <Input {...props} {...control} className={cn("h-10", className)} />}
    </LabelledField>
  );
}

export function TextareaField({ id, label, hint, error, optional, fieldClassName, ...props }: Labelled & React.ComponentProps<typeof Textarea>) {
  return (
    <LabelledField {...{ id, label, hint, error, optional, fieldClassName }}>{(control) => <Textarea {...props} {...control} />}</LabelledField>
  );
}

export function CheckField({ label, hint, disabled, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof Checkbox>) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Checkbox id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="mt-0.5" disabled={disabled} {...props} />
      <div className="grid gap-1">
        <label htmlFor={id} className={cn("text-sm leading-snug font-medium", disabled && "text-muted-foreground")}>
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

/** A button that shows a spinner while its form or action runs. */
export function BusyButton({ busy, busyLabel, disabled, children, ...props }: React.ComponentProps<typeof Button> & { busy: boolean; busyLabel?: string }) {
  return (
    <Button disabled={busy || disabled} aria-busy={busy || undefined} {...props}>
      {busy && <Spinner aria-hidden data-icon="inline-start" />}
      {busy && busyLabel ? busyLabel : children}
    </Button>
  );
}

/** A titled card: a group of fields, or a panel in the side column. */
export function StaffCard({ title, description, className, children }: { title: string; description?: React.ReactNode; className?: string; children?: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("grid min-w-0 content-start gap-5 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6", className)}>
      <div className="space-y-1">
        <h2 id={id} className="font-display text-lg font-semibold">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** After a failed save, moves focus to the first field that needs attention. */
export function useFocusInvalid(result: ActionResult<unknown> | null, form: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!result || result.ok) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [result, form]);
}

/** Sticks to the bottom of the page: what's saved, what went wrong, and the main buttons. */
export function SaveBar({ status, error, children }: { status: React.ReactNode; error?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-action-bar className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-border/80 bg-background/90 px-4 py-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {error ? (
          <div role="alert" className="min-w-0 flex-1 basis-64 text-sm font-medium text-destructive">
            {error}
          </div>
        ) : (
          <p aria-live="polite" className="flex min-h-5 min-w-0 flex-1 basis-56 items-center gap-2 text-sm text-muted-foreground">
            {status}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

/** What the save bar says: saving, unsaved, or `clean` (with a green dot once something is `saved`). */
export function SaveStatus({ pending, dirty, clean, saved }: { pending: boolean; dirty: boolean; clean: string; saved: boolean }) {
  if (pending) return <>Saving…</>;
  return (
    <>
      {(dirty || saved) && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dirty ? "bg-sun" : "bg-leaf")} />}
      {dirty ? "Unsaved changes" : clean}
    </>
  );
}
