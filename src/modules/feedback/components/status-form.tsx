"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { setStatusAction, type StatusState } from "../actions";
import { FEEDBACK_LIMITS, FEEDBACK_STATUS_META, FEEDBACK_STATUSES, type FeedbackStatus } from "../constants";

/** Admin status control with an optional note that the member sees. Render with `key={status}` so it resets after a change. */
export function StatusForm({ number, status }: { number: number; status: FeedbackStatus }) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<StatusState>(setStatusAction, null);
  const [next, setNext] = useState<FeedbackStatus>(status);
  const handled = useRef<StatusState>(null);
  const note = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (note.current) note.current.value = "";
    toast.success(state.message ?? "Status updated.");
  }, [state]);

  return (
    <form {...formProps} className="grid gap-3" noValidate>
      <input type="hidden" name="number" value={number} />
      <FormMessage result={state && !state.ok ? state : null} />
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-status`}>Status</Label>
        <NativeSelect
          id={`${id}-status`}
          name="status"
          value={next}
          onChange={(event) => setNext(event.target.value as FeedbackStatus)}
          disabled={pending}
          className="w-full [&_select]:h-10"
        >
          {FEEDBACK_STATUSES.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {FEEDBACK_STATUS_META[value].label} — {FEEDBACK_STATUS_META[value].description}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-note`}>
          Note to the member <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea ref={note} id={`${id}-note`} name="note" rows={3} maxLength={FEEDBACK_LIMITS.reply} disabled={pending} placeholder="e.g. Fixed — thanks for the clear steps!" />
      </div>
      <Button type="submit" disabled={pending || next === status} aria-busy={pending || undefined}>
        {pending && <Spinner aria-hidden data-icon="inline-start" />}
        {next === status ? `Currently ${FEEDBACK_STATUS_META[status].label}` : `Mark as ${FEEDBACK_STATUS_META[next].label}`}
      </Button>
    </form>
  );
}
