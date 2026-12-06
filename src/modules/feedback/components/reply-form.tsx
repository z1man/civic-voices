"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NotebookPen, Send } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { memberReplyAction, teamReplyAction, type ReplyState } from "../actions";
import { FEEDBACK_LIMITS } from "../constants";

/**
 * Reply box. `team` adds the "visible reply / internal note" choice for admins.
 * Clears itself after a successful send.
 */
export function ReplyForm({ number, team = false }: { number: number; team?: boolean }) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<ReplyState>(team ? teamReplyAction : memberReplyAction, null);
  const [internal, setInternal] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const handled = useRef<ReplyState>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (textarea.current) textarea.current.value = "";
    toast.success(state.message ?? "Sent.");
  }, [state]);

  const error = getFieldError(state, "body");
  return (
    <form {...formProps} className={cn("grid gap-3 rounded-xl p-4 shadow-xs ring-1 sm:p-5", internal ? "bg-sun-soft/60 ring-sun/40" : "bg-card ring-foreground/8")} noValidate>
      <input type="hidden" name="number" value={number} />
      {team && <input type="hidden" name="internal" value={internal ? "true" : "false"} />}
      <FormMessage result={state && !state.ok ? state : null} />
      {team && (
        <fieldset className="flex w-fit gap-1 rounded-full bg-muted p-1">
          <legend className="sr-only">Who can see this</legend>
          {[
            { value: false, label: "Reply to member" },
            { value: true, label: "Internal note" },
          ].map((option) => (
            <label
              key={option.label}
              className={cn(
                "relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
                "has-[:checked]:bg-background has-[:checked]:text-foreground has-[:checked]:shadow-xs has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
              )}
            >
              <input
                type="radio"
                name="visibility"
                value={option.value ? "internal" : "member"}
                checked={internal === option.value}
                onChange={() => setInternal(option.value)}
                disabled={pending}
                className="sr-only"
              />
              {option.value && <NotebookPen aria-hidden className="size-3.5" />}
              {option.label}
            </label>
          ))}
        </fieldset>
      )}
      <Field>
        <FieldLabel htmlFor={`${id}-body`} className={team ? "sr-only" : undefined}>
          {team ? (internal ? "Note for the team" : "Your reply") : "Add a follow-up"}
        </FieldLabel>
        <Textarea
          ref={textarea}
          id={`${id}-body`}
          name="body"
          rows={4}
          required
          maxLength={FEEDBACK_LIMITS.reply}
          disabled={pending}
          placeholder={
            team
              ? internal
                ? "Only admins and the AI dev assistant will see this note."
                : "Write a kind, clear reply. Markdown works."
              : "Anything to add? More details, a correction, or a thank-you."
          }
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
        />
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {team ? (internal ? "Not shown to the member, and no notification is sent." : "The member gets a notification.") : "The team gets a notification."}
        </p>
        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
          {team && internal ? "Save note" : "Send"}
        </Button>
      </div>
    </form>
  );
}
