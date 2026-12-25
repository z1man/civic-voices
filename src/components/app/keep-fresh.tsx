"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { shouldWait } from "@/hooks/use-quiet-refresh";
import { askPulse } from "@/lib/pulse";

export const CHECK_EVERY_MS = 60_000;
export const LEAST_GAP_MS = 10_000;

/**
 * The frame around the pages isn't rendered again when someone moves between them. This asks whether it is still right:
 * on every new page, when the tab comes back, and once a minute while it's visible. If not, the page refreshes, so a new
 * notification or a new role shows up without a reload. Waits while something isn't saved. Renders nothing.
 */
export function KeepFresh({ state }: { state: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const shown = useRef(state);
  /** A state that didn't show up after a refresh isn't worth another one. */
  const asked = useRef<string | null>(null);
  const checkedAt = useRef(0);

  useEffect(() => {
    shown.current = state;
    asked.current = null;
    checkedAt.current = Date.now();
  }, [state]);

  const check = useCallback(async () => {
    if (shouldWait() || Date.now() - checkedAt.current < LEAST_GAP_MS) return;
    checkedAt.current = Date.now();
    const pulse = await askPulse();
    if (!pulse || pulse.state === asked.current || shouldWait()) return;
    if (pulse.state === shown.current) {
      asked.current = null;
      return;
    }
    asked.current = pulse.state;
    router.refresh();
  }, [router]);

  useEffect(() => {
    void check();
  }, [pathname, check]);

  useEffect(() => {
    const onVisible = () => void check();
    const timer = setInterval(onVisible, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  return null;
}
