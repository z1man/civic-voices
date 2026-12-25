"use client";

import { useEffect } from "react";
import { useQuietRefresh } from "@/hooks/use-quiet-refresh";

/** People begin to wait for something about this long before it starts. */
const EARLY_MS = 60 * 60_000;
/** A page that someone forgot in an open tab doesn't ask all day. */
const GIVE_UP_MS = 30 * 60_000;

/**
 * Refreshes the page every `seconds` while people wait for each other: members for check-in to open, organizers for members
 * to check in. With `start` and `end` of the meeting (ISO), from an hour before until it's over. Without `end`, for half an
 * hour since someone opened or came back to the page. Renders nothing.
 */
export function RefreshEvery({ seconds, start, end }: { seconds: number; start?: string; end?: string }) {
  const quietRefresh = useQuietRefresh();

  useEffect(() => {
    const from = start ? Date.parse(start) - EARLY_MS : 0;
    let until = end ? Date.parse(end) : Date.now() + GIVE_UP_MS;
    const timer = setInterval(() => {
      if (Date.now() >= from && Date.now() <= until) void quietRefresh();
    }, seconds * 1000);
    const onVisible = () => {
      if (!end) until = Date.now() + GIVE_UP_MS;
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [seconds, start, end, quietRefresh]);

  return null;
}
