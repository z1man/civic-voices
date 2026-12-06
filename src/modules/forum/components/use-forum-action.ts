"use client";

import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";

/**
 * Run a forum Server Action in a transition: toasts the result (success message or error) and
 * calls `onSuccess` with the data. Returns the pending flag for buttons and dialogs.
 */
export function useForumAction() {
  const [pending, startTransition] = useTransition();
  const run = useCallback(
    <T,>(action: () => Promise<ActionResult<T>>, opts: { onSuccess?: (data: T) => void } = {}) => {
      startTransition(async () => {
        try {
          const result = await action();
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          if (result.message) toast.success(result.message);
          opts.onSuccess?.(result.data);
        } catch (error) {
          if (error && typeof error === "object" && "digest" in error) throw error;
          toast.error("Something went wrong. Please try again.");
        }
      });
    },
    [],
  );
  return { pending, run };
}
