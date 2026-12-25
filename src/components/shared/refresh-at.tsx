"use client";

import { useEffect } from "react";
import { useQuietRefresh } from "@/hooks/use-quiet-refresh";

/** `setTimeout` can't wait longer than about 24 days, and a sleeping laptop shouldn't rely on one long timer. */
const LONGEST_WAIT_MS = 30 * 60_000;
/** Spread out the refreshes of a whole class. */
const SPREAD_MS = 1500;
/** This device's clock may be ahead of the server's: ask again until the page has moved on. */
const ASK_AGAIN_MS = 15_000;
const ASK_AGAIN_LIMIT = 20;

/**
 * Refreshes the page at a moment that changes it: the online room opens, a session starts, check-in closes. Also when the
 * tab comes back after that moment (phones pause timers in the background). Once the server has moved on, `at` changes or
 * the component goes away. Renders nothing. `whileTyping`: see `useQuietRefresh`.
 */
export function RefreshAt({ at, whileTyping }: { at: string | null; whileTyping?: boolean }) {
  const quietRefresh = useQuietRefresh({ whileTyping });

  useEffect(() => {
    if (!at) return;
    const moment = Date.parse(at);
    let timer: ReturnType<typeof setTimeout>;
    let refreshed = 0;
    let gone = false;

    const refresh = async () => {
      if (await quietRefresh()) refreshed += 1;
      if (gone) return;
      clearTimeout(timer);
      if (refreshed < ASK_AGAIN_LIMIT) timer = setTimeout(refresh, ASK_AGAIN_MS);
    };
    const wait = () => {
      const left = moment - Date.now();
      timer = left > LONGEST_WAIT_MS ? setTimeout(wait, LONGEST_WAIT_MS) : setTimeout(refresh, Math.max(0, left) + 300 + Math.random() * SPREAD_MS);
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() < moment) return;
      clearTimeout(timer);
      void refresh();
    };

    wait();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      gone = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [at, quietRefresh]);

  return null;
}
