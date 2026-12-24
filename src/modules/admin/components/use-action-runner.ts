"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { tryAction, type ActionResult } from "@/lib/actions";

/**
 * Run a Server Action inside a transition: keeps the last result (for inline `<FormMessage>` and
 * field errors), toasts the success message, and calls `onSuccess` with the data.
 */
export function useActionRunner<T>() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult<T> | null>(null);

  const run = useCallback(
    (action: () => Promise<ActionResult<T>>, opts: { onSuccess?: (data: T) => void; toastSuccess?: boolean } = {}) => {
      startTransition(async () => {
        const next = await tryAction(action());
        setResult(next);
        if (!next.ok) return;
        if (opts.toastSuccess !== false && next.message) toast.success(next.message);
        opts.onSuccess?.(next.data);
      });
    },
    [],
  );

  const reset = useCallback(() => setResult(null), []);
  return { pending, result, run, reset };
}
