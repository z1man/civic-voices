"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { formatCountdownClock, formatCountdownWords } from "../service";

/* One shared one-second ticker for every countdown on the page (runs only while one is mounted). */
let current = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    current = Date.now();
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((notify) => notify());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => current;

/**
 * The current time, ticking every second. Server rendering and hydration use `serverNow` (pass the
 * server's clock as epoch ms) so the first paint matches; afterwards it follows the browser clock.
 */
export function useNow(serverNow: number): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverNow);
}

export type CountdownProps = {
  /** Target instant (ISO string). */
  to: string;
  /** Server clock (epoch ms) for the first render. */
  serverNow: number;
  /** `words`: "3 days, 4 hours" · `clock`: "12:05". */
  format?: "words" | "clock";
  /** Shown once the target has passed. */
  endedText?: string;
  /** Refresh the route once when the target passes (e.g. the meeting starts or check-in closes). */
  refreshOnEnd?: boolean;
  className?: string;
};

/**
 * Live countdown text inside a `role="timer"` element (screen readers aren't interrupted every second —
 * announce milestones separately when they matter). Reduced motion needs nothing special: only text changes.
 */
export function Countdown({ to, serverNow, format = "words", endedText, refreshOnEnd = false, className }: CountdownProps) {
  const now = useNow(serverNow);
  const remaining = Date.parse(to) - now;
  const ended = remaining <= 0;
  const router = useRouter();
  const refreshed = useRef(false);

  useEffect(() => {
    if (!ended || !refreshOnEnd || refreshed.current) return;
    refreshed.current = true;
    router.refresh();
  }, [ended, refreshOnEnd, router]);

  const text = ended ? (endedText ?? (format === "clock" ? "0:00" : "now")) : format === "clock" ? formatCountdownClock(remaining) : formatCountdownWords(remaining);
  return (
    <span role="timer" aria-live="off" suppressHydrationWarning className={cn("tabular-nums", className)}>
      {text}
    </span>
  );
}
