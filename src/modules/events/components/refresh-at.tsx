"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** One long timer isn't reliable (24-day limit, sleeping laptops), so wait in steps. */
const STEP_MS = 30 * 60_000;
/** This device's clock can be a little ahead of the server's: ask again until the page has moved on. */
const RETRY_MS = 10_000;
const MAX_RETRIES = 12;

/**
 * Refreshes the page when the moment `at` arrives (the online room opens, the event starts, check-in closes), and
 * when the tab comes back after it. Once the server has moved on, `at` changes or the component goes away, which
 * ends the retries. Renders nothing.
 */
export function RefreshAt({ at }: { at: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (!at) return;
    const moment = Date.parse(at);
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;

    const refresh = () => {
      router.refresh();
      if (++tries < MAX_RETRIES) timer = setTimeout(refresh, RETRY_MS);
    };
    const wait = () => {
      const left = moment - Date.now();
      // A little randomness keeps a whole club from refreshing in the same second.
      timer = left > STEP_MS ? setTimeout(wait, STEP_MS) : setTimeout(refresh, Math.max(0, left) + 300 + Math.random() * 1200);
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

/** Refreshes the page every `seconds` while it's visible, so people checking in show up for the organizer. */
export function RefreshEvery({ seconds }: { seconds: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds, router]);

  return null;
}