"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { hasUnsavedChanges } from "@/components/shared/unsaved-guard";
import { askPulse } from "@/lib/pulse";

const hidden = () => document.visibilityState !== "visible";

/** Nobody looks at the page, or something on it would be lost if it had to load again. */
export const shouldWait = (): boolean => hidden() || hasUnsavedChanges();

/**
 * For a refresh that nobody asked for. When `router.refresh()` gets no answer, Next.js loads the whole page instead: without
 * Wi-Fi the browser's error page takes its place, and what someone typed is gone. So this asks first whether the site
 * answers, and waits while something isn't saved. True when the page was refreshed.
 *
 * `whileTyping` is for what a whole room looks at, such as the number of people who have checked in: it doesn't wait for
 * unsaved text. An answered refresh leaves that alone.
 */
export function useQuietRefresh({ whileTyping = false }: { whileTyping?: boolean } = {}): () => Promise<boolean> {
  const router = useRouter();
  return useCallback(async () => {
    const wait = whileTyping ? hidden : shouldWait;
    if (wait() || !(await askPulse()) || wait()) return false;
    router.refresh();
    return true;
  }, [router, whileTyping]);
}
