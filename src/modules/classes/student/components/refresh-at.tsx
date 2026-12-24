"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** `setTimeout` can't wait longer than about 24 days, and a sleeping laptop shouldn't rely on one long timer. */
const LONGEST_WAIT_MS = 60 * 60_000;
/** Spread out the refreshes of a whole class. */
const SPREAD_MS = 1500;
/** This device's clock may be ahead of the server's: ask again until the page has moved on. */
const ASK_AGAIN_MS = 15_000;
const ASK_AGAIN_LIMIT = 20;

/**
 * Refreshes the page at a moment that changes it: the online room opens, a session starts, or it ends. Also when the
 * tab comes back after that moment (phones pause timers in the background). Renders nothing.
 */
export function RefreshAt({ at }: { at: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (!at) return;
    const moment = Date.parse(at);
    let timer: ReturnType<typeof setTimeout>;
    let asked = 0;

    const refresh = () => {
      asked += 1;
      router.refresh();
      if (asked < ASK_AGAIN_LIMIT) timer = setTimeout(refresh, ASK_AGAIN_MS);
    };
    const wait = () => {
      const left = moment - Date.now();
      timer = left > LONGEST_WAIT_MS ? setTimeout(wait, LONGEST_WAIT_MS) : setTimeout(refresh, Math.max(0, left) + 250 + Math.random() * SPREAD_MS);
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() < moment) return;
      clearTimeout(timer);
      refresh();
    };

    wait();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [at, router]);

  return null;
}
