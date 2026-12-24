"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { changeCount } from "./use-draft-autosave";

/** Quiet changes this tab had made when each rendering of a list first appeared. */
const shown = new Map<string, number>();

/**
 * Autosave deliberately doesn't re-render pages, so a list the router remembered ("Back") can show an old title or
 * word count. When that happens, ask for a fresh one. `renderId` identifies one server rendering of the list.
 */
export function RefreshAfterAutosave({ renderId }: { renderId: string }) {
  const router = useRouter();
  useEffect(() => {
    const before = shown.get(renderId);
    shown.set(renderId, changeCount());
    if (before !== undefined && before !== changeCount()) router.refresh();
  }, [renderId, router]);
  return null;
}
