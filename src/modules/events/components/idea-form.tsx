"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { createIdeaAction, updateIdeaAction, type IdeaFormState } from "../actions";
import { EVENT_LIMITS } from "../constants";

/**
 * Suggest an event, or edit your own suggestion. After sending, the confirmation says honestly whether the idea is
 * on the board or waiting for a moderator, and the form is ready for the next one.
 */
export function IdeaForm({ idea, onDone }: { idea?: { id: string; title: string; details: string }; onDone?: () => void }) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<IdeaFormState>(idea ? updateIdeaAction : createIdeaAction, null);
  const [title, setTitle] = useState(idea?.title ?? "");
  const [details, setDetails] = useState(idea?.details ?? "");
  const handled = useRef<IdeaFormState>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (idea) {
      onDone?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setTitle("");
      setDetails("");
      resultRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [state, idea, onDone]);

  const titleError = getFieldError(state, "title");
  const detailsError = getFieldError(state, "details");
  return (
    <form {...formProps} noValidate className="grid gap-4">
      {idea && <input type="hidden" name="ideaId" value={idea.id} />}
      <Field data-invalid={!!titleError || undefined} className="gap-2">
        <FieldLabel htmlFor={`${id}-title`}>What should we do?</FieldLabel>
        <Input
          id={`${id}-title`}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={EVENT_LIMITS.ideaTitle}
          placeholder="e.g. A visit to a city council meeting"
          autoComplete="off"
          className="h-10"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? `${id}-title-error` : undefined}
        />
        <FieldError id={`${id}-title-error`}>{titleError}</FieldError>
      </Field>
      <Field data-invalid={!!detailsError || undefined} className="gap-2">
        <FieldLabel htmlFor={`${id}-details`}>
          Tell us more <span className="font-normal text-muted-foreground">optional</span>
        </FieldLabel>
        <Textarea
          id={`${id}-details`}
          name="details"
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          maxLength={EVENT_LIMITS.ideaDetails}
          rows={4}
          placeholder="What would happen, and why would others like it?"
          aria-invalid={detailsError ? true : undefined}
          aria-describedby={`${id}-details-hint${detailsError ? ` ${id}-details-error` : ""}`}
        />
        <p id={`${id}-details-hint`} className="text-xs text-muted-foreground">
          Members see your idea with your display name. Please leave out phone numbers, addresses, and full names.
        </p>
        <FieldError id={`${id}-details-error`}>{detailsError}</FieldError>
      </Field>
      <div ref={resultRef} tabIndex={-1} className="outline-none empty:hidden">
        <FormMessage result={state && (state.ok || !state.fieldErrors) ? state : null} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : !idea && <Send aria-hidden data-icon="inline-start" />}
          {pending ? (idea ? "Saving…" : "Sending…") : idea ? "Save changes" : "Send idea"}
        </Button>
        {idea && (
          <Button type="button" variant="ghost" className="h-10" disabled={pending} onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
