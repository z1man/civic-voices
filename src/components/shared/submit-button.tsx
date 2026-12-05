"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type SubmitButtonProps = React.ComponentProps<typeof Button> & {
  /** Label while the form is submitting, e.g. "Saving…". Defaults to the normal label. */
  pendingLabel?: React.ReactNode;
};

/**
 * Submit button for `<form action={serverAction}>` — shows a spinner and disables itself while pending.
 * Must be rendered inside the form.
 *
 *   <SubmitButton pendingLabel="Posting…">Post reply</SubmitButton>
 */
export function SubmitButton({ children, pendingLabel, disabled, ...props }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || disabled} aria-busy={pending || undefined} {...props}>
      {pending ? (
        <>
          <Spinner data-icon="inline-start" aria-hidden />
          {pendingLabel ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
