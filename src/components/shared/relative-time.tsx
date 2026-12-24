"use client";

import { useSyncExternalStore } from "react";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";

/* One shared ticker for every <RelativeTime> on the page (updates every 30s while mounted). */
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
const getSnapshot = () => now;
// The server renders with the current time. While hydrating, React needs the same value on every call.
const getServerSnapshot = () => (typeof window === "undefined" ? Date.now() : now);

const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
const exact = new Intl.DateTimeFormat("en-US", {
  timeZone: CLUB.schedule.timezone,
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 minutes ago", "yesterday", "in 2 days"… (pure; exported for tests and non-React use). */
export function formatRelative(date: Date, reference: number): string {
  const diffSec = Math.round((date.getTime() - reference) / 1000);
  if (Math.abs(diffSec) < 45) return "just now";
  for (const [unit, seconds] of UNITS) {
    if (Math.abs(diffSec) >= seconds || unit === "minute") {
      return rtf.format(Math.round(diffSec / seconds), unit);
    }
  }
  return rtf.format(diffSec, "second");
}

export type RelativeTimeProps = {
  /** Date, ISO string, or epoch ms. */
  date: Date | string | number;
  className?: string;
};

/**
 * Live relative timestamp ("5 minutes ago") in a <time> element. Hover/long-press shows the exact
 * date and time in the club's time zone (America/Los_Angeles).
 *
 *   <RelativeTime date={post.createdAt} />
 */
export function RelativeTime({ date, className }: RelativeTimeProps) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const full = exact.format(d);
  return (
    <time dateTime={d.toISOString()} title={full} className={cn("whitespace-nowrap", className)} suppressHydrationWarning>
      {formatRelative(d, current)}
    </time>
  );
}
