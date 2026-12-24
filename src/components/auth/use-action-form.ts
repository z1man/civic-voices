"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { keepForm } from "@/lib/actions";

const INVALID_CONTROL = 'input[aria-invalid="true"], select[aria-invalid="true"], textarea[aria-invalid="true"], button[aria-invalid="true"]';

function isFailure(state: unknown): boolean {
  return !!state && typeof state === "object" && "ok" in state && (state as { ok: unknown }).ok === false;
}

/**
 * `useActionState` for forms, without React's automatic form reset: on submit we dispatch the action inside a
 * transition ourselves, so typed values survive validation errors and a lost connection (`keepForm`). The form still
 * gets `action={formAction}` for progressive enhancement before hydration. After a failed submit, focus moves to the
 * first invalid field. Without one, the page scrolls to the form's `<FormMessage>` if it is out of sight.
 */
export function useActionForm<State>(action: (state: Awaited<State>, formData: FormData) => State | Promise<State>, initialState: Awaited<State>) {
  // Before hydration the browser posts the form itself, and the page comes back with the answer in here.
  const [posted, formAction] = useActionState(action, initialState);
  const [sent, send, pending] = useActionState(keepForm(action), initialState);
  const state = sent === initialState ? posted : sent;
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!isFailure(state)) return;
    const invalid = formRef.current?.querySelector<HTMLElement>(INVALID_CONTROL);
    if (invalid) invalid.focus();
    else formRef.current?.querySelector('[data-slot="form-message"]')?.scrollIntoView?.({ block: "nearest" });
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => send(formData));
  }

  return { state, pending, formProps: { ref: formRef, action: formAction, onSubmit } };
}
