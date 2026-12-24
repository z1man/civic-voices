import { CircleAlert, CircleCheck } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

export type FormMessageProps = {
  /** The last ActionResult from a Server Action (e.g. `useActionState` state). Renders nothing when null. */
  result?: ActionResult<unknown> | null;
  /** Success text to show when the result has no `message`. Omit to stay silent on success. */
  success?: string;
  className?: string;
};

/**
 * Inline form feedback for Server Action results: a calm error panel (`role="alert"`) or a success note
 * (`role="status"`). Field-level errors belong next to their fields — see `getFieldError`.
 *
 *   const [state, formAction] = useActionState(saveAction, null);
 *   <form action={formAction}> … <FormMessage result={state} success="Saved!" /> </form>
 */
export function FormMessage({ result, success, className }: FormMessageProps) {
  if (!result) return null;

  if (!result.ok) {
    return (
      <div
        role="alert"
        data-slot="form-message"
        className={cn(
          "flex scroll-my-24 items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/8 px-3.5 py-3 text-sm text-destructive",
          className,
        )}
      >
        <CircleAlert aria-hidden className="mt-px size-4 shrink-0" />
        <p className="font-medium">{result.error}</p>
      </div>
    );
  }

  const text = result.message ?? success;
  if (!text) return null;
  return (
    <div
      role="status"
      data-slot="form-message"
      className={cn(
        "flex scroll-my-24 items-start gap-2.5 rounded-lg border border-leaf/30 bg-leaf-soft px-3.5 py-3 text-sm text-leaf-ink",
        className,
      )}
    >
      <CircleCheck aria-hidden className="mt-px size-4 shrink-0" />
      <p className="font-medium">{text}</p>
    </div>
  );
}

/** First error message for a field from a failed ActionResult (for `<FieldError>` / aria-invalid). */
export function getFieldError(result: ActionResult<unknown> | null | undefined, field: string): string | undefined {
  if (!result || result.ok) return undefined;
  return result.fieldErrors?.[field]?.[0];
}
