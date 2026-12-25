"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { createAnswerAction, updateAnswerAction, type AnswerFormState } from "../actions";
import { QA_LIMITS } from "../constants";

type CreateProps = { mode?: "create"; questionId: string; draftId: string; isAsker?: boolean };
type EditProps = { mode: "edit"; answerId: string; defaultBody: string; onDone: () => void };

/** Post a new answer (clears itself after success) or edit one inline. */
export function AnswerForm(props: CreateProps | EditProps) {
  const fieldId = useId();
  const editing = props.mode === "edit";
  const { state, pending, formProps } = useActionForm<AnswerFormState>(editing ? updateAnswerAction : createAnswerAction, null);
  const handled = useRef<AnswerFormState>(null);
  const [posted, setPosted] = useState(0);
  // The page can refresh by itself between a lost answer and the next try. The same id then keeps it from being posted twice.
  const [draftId, setDraftId] = useState(editing ? "" : props.draftId);
  const onDone = editing ? props.onDone : undefined;

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (state.data.status === "pending") toast.info(state.message ?? "Saved.");
    else toast.success(state.message ?? "Saved.");
    setPosted((count) => count + 1);
    setDraftId(crypto.randomUUID());
    onDone?.();
  }, [state, onDone]);

  const bodyError = getFieldError(state, "body");
  const generalError = state && !state.ok && !bodyError ? state : null;
  const placeholder = editing
    ? "Update your answer…"
    : props.isAsker
      ? "Found the answer yourself, or want to add context? Share it here."
      : "Share what you know. Explain the why, and add an example if you can.";

  return (
    <form {...formProps} className="grid gap-3" noValidate>
      {editing ? <input type="hidden" name="id" value={props.answerId} /> : (
        <>
          <input type="hidden" name="questionId" value={props.questionId} />
          <input type="hidden" name="id" value={draftId} />
        </>
      )}
      <FormMessage result={generalError} />
      <MarkdownEditor
        key={editing ? props.answerId : `draft-${posted}`}
        id={`${fieldId}-body`}
        name="body"
        label={editing ? "Edit your answer" : "Your answer"}
        defaultValue={editing ? props.defaultBody : ""}
        maxLength={QA_LIMITS.answerMax}
        minLength={QA_LIMITS.answerMin}
        rows={editing ? 5 : 6}
        required
        disabled={pending}
        autoFocus={editing || posted > 0}
        error={bodyError}
        placeholder={placeholder}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {editing && (
          <Button type="button" variant="ghost" onClick={props.onDone} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" size={editing ? "default" : "lg"} disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
          {pending ? (editing ? "Saving…" : "Posting…") : editing ? "Save answer" : "Post answer"}
        </Button>
      </div>
    </form>
  );
}
