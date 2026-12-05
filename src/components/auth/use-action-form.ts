"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";

const INVALID_CONTROL = 'input[aria-invalid="true"], select[aria-invalid="true"], textarea[aria-invalid="true"], button[aria-invalid="true"]';

function isFailure(state: unknown): boolean {
  return !!state && typeof state === "object" && "ok" in state && (state as { ok: unknown }).ok === false;
}

/**
 * `useActionState` for auth forms, without React's automatic form reset: on submit we dispatch the
 * action inside a transition ourselves, so typed values survive validation errors. The form still
 * gets `action={formAction}` for progressive enhancement before hydration. After a failed submit,
 * focus moves to the first invalid field.
 */
export function useActionForm<State>(action: (state: Awaited<State>, formData: FormData) => State | Promise<State>, initialState: Awaited<State>) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!isFailure(state)) return;
    formRef.current?.querySelector<HTMLElement>(INVALID_CONTROL)?.focus();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return { state, pending, formProps: { ref: formRef, action: formAction, onSubmit } };
}
