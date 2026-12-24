"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { tryAction, type ActionResult } from "@/lib/actions";

export type RunOptions<T> = {
  onSuccess?: (data: T, message?: string) => void;
  onError?: (error: string) => void;
  /** Toast the action's success message (default true). */
  toastSuccess?: boolean;
  /** Toast errors (default true). Pass false when the form shows `result` with `<FormMessage>`. */
  toastError?: boolean;
};

/**
 * Run a Server Action from an event handler: tracks `pending`, keeps the last `result` for inline messages and
 * field errors, and toasts the outcome. Redirects and not-found signals thrown by the action still work.
 *
 *   const { pending, run } = useServerAction<{ saved: boolean }>();
 *   <Button disabled={pending} onClick={() => run(() => toggleSaveAction(id), { onSuccess: (d) => setSaved(d.saved) })}>
 */
export function useServerAction<T = undefined>() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult<T> | null>(null);

  const run = useCallback((action: () => Promise<ActionResult<T>>, opts: RunOptions<T> = {}) => {
    startTransition(async () => {
      const next = await tryAction(action());
      startTransition(() => setResult(next));
      if (next.ok) {
        if (opts.toastSuccess !== false && next.message) toast.success(next.message);
        opts.onSuccess?.(next.data, next.message);
      } else {
        if (opts.toastError !== false) toast.error(next.error);
        opts.onError?.(next.error);
      }
    });
  }, []);

  const reset = useCallback(() => setResult(null), []);
  return { pending, result, run, reset };
}
