"use client";

import { useEffect, useId, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

/** Toast a saved form once, then run `onSaved` (close the dialog, open the new page). */
export function useSaved<T>(state: ActionResult<T> | null, onSaved?: (data: T) => void) {
  const handled = useRef<ActionResult<T> | null>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (state.message) toast.success(state.message);
    onSaved?.(state.data);
  }, [state, onSaved]);
}

type Labelled = {
  label: string;
  /** Sentence under the field. */
  hint?: React.ReactNode;
  error?: string;
  /** Adds "optional" to the label. */
  optional?: boolean;
  fieldClassName?: string;
};

type ControlProps = { id: string; "aria-invalid": true | undefined; "aria-describedby": string | undefined };

/** Label, control, hint and error, wired together for screen readers. */
export function LabelledField({ label, hint, error, optional, fieldClassName, children }: Labelled & { children: (control: ControlProps) => React.ReactNode }) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <Field data-invalid={!!error || undefined} className={cn("gap-2", fieldClassName)}>
      <FieldLabel htmlFor={id}>
        {/* The space separates the words for screen readers; the gap does it on screen. */}
        {label} {optional && <span className="font-normal text-muted-foreground">optional</span>}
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

export function TextField({ label, hint, error, optional, fieldClassName, ...props }: Labelled & React.ComponentProps<typeof Input>) {
  return (
    <LabelledField {...{ label, hint, error, optional, fieldClassName }}>{(control) => <Input {...props} {...control} />}</LabelledField>
  );
}

export function TextareaField({ label, hint, error, optional, fieldClassName, ...props }: Labelled & React.ComponentProps<typeof Textarea>) {
  return (
    <LabelledField {...{ label, hint, error, optional, fieldClassName }}>{(control) => <Textarea {...props} {...control} />}</LabelledField>
  );
}

export function SelectField({ label, hint, error, optional, fieldClassName, className, ...props }: Labelled & React.ComponentProps<typeof NativeSelect>) {
  return (
    <LabelledField {...{ label, hint, error, optional, fieldClassName }}>
      {(control) => <NativeSelect className={cn("w-full", className)} {...props} {...control} />}
    </LabelledField>
  );
}

export function CheckField({ label, hint, name, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof Checkbox>) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Checkbox id={id} name={name} aria-describedby={hint ? `${id}-hint` : undefined} className="mt-0.5" {...props} />
      <div className="grid gap-1">
        <label htmlFor={id} className="text-sm leading-snug font-medium">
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

/** A titled group of fields on a card. */
export function FormCard({
  title,
  description,
  level: Heading = "h2",
  children,
}: {
  title: string;
  description?: React.ReactNode;
  level?: "h2" | "h3";
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid min-w-0 gap-5 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <div className="space-y-1">
        <Heading id={id} className="font-display text-lg font-semibold">
          {title}
        </Heading>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}
