"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";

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
        try {
          const next = await action();
          setResult(next);
          if (next.ok) {
            if (opts.toastSuccess !== false && next.message) toast.success(next.message);
            opts.onSuccess?.(next.data);
          }
        } catch (error) {
          if (error && typeof error === "object" && "digest" in error) throw error;
          setResult({ ok: false, error: "Something went wrong. Please try again." });
        }
      });
    },
    [],
  );

  const reset = useCallback(() => setResult(null), []);
  return { pending, result, run, reset };
}
