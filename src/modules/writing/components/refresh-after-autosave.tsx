"use client";

import { useEffect } from "react";
import { useQuietRefresh } from "@/hooks/use-quiet-refresh";
import { changeCount } from "./use-draft-autosave";

/** Quiet changes this tab had made when each rendering of a list first appeared. */
const shown = new Map<string, number>();

/**
 * Autosave deliberately doesn't re-render pages, so a list the router remembered ("Back") can show an old title or
 * word count. When that happens, ask for a fresh one. `renderId` identifies one server rendering of the list.
 */
export function RefreshAfterAutosave({ renderId }: { renderId: string }) {
  const quietRefresh = useQuietRefresh();
  useEffect(() => {
    const before = shown.get(renderId);
    shown.set(renderId, changeCount());
    if (before !== undefined && before !== changeCount()) void quietRefresh();
  }, [renderId, quietRefresh]);
  return null;
}
