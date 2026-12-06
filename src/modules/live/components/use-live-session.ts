"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveSessionView } from "../types";

export type ConnectionIssue = { message: string; blocked: boolean; href?: string; linkLabel?: string };

class PollError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly retryMs?: number) {
    super(message);
  }
}

export function useLiveSession(initial: LiveSessionView) {
  const [view, setView] = useState(initial);
  const [issue, setIssue] = useState<ConnectionIssue | null>(null);
  const [clockOffset, setClockOffset] = useState(() => Date.parse(initial.serverTime) - Date.now());
  const refreshRef = useRef<() => void>(() => {});
  const sessionId = initial.id;
  const projector = initial.role === "projector";

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let requested = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    async function poll() {
      if (disposed || inFlight) return;
      inFlight = true;
      const requestController = new AbortController();
      controller = requestController;
      const startedAt = Date.now();
      let delay = 1500;
      let retry = true;
      watchdog = setTimeout(() => requestController.abort(), 10_000);
      try {
        const response = await fetch(`/api/live/${sessionId}${projector ? "?projector=1" : ""}`, {
          cache: "no-store",
          credentials: "same-origin",
          redirect: "error",
          headers: { Accept: "application/json" },
          signal: requestController.signal,
        });
        if (disposed) return;
        if (!response.headers.get("content-type")?.includes("application/json")) {
          throw new Error("The room returned an unexpected response.");
        }
        const data = await response.json();
        if (disposed) return;
        if (!response.ok) {
          const retrySeconds = Number(response.headers.get("retry-after"));
          throw new PollError(
            typeof data?.error === "string" ? data.error : "The room couldn't be reached.",
            response.status,
            typeof data?.code === "string" ? data.code : undefined,
            Number.isFinite(retrySeconds) && retrySeconds > 0 ? retrySeconds * 1000 : undefined,
          );
        }
        if (
          data?.id !== sessionId || !Number.isInteger(data.version) ||
          !Number.isFinite(Date.parse(data.serverTime))
        ) throw new Error("The room returned an unexpected response.");
        const next = data as LiveSessionView;
        setView((previous) => next.version >= previous.version ? next : previous);
        setClockOffset(Date.parse(next.serverTime) - (startedAt + Date.now()) / 2);
        setIssue(null);
        failures = 0;
        delay = next.state === "finished" || next.state === "cancelled" ? 5000 : 1500;
      } catch (error) {
        if (disposed) return;
        failures += 1;
        delay = Math.min(15_000, 1500 * 2 ** Math.min(failures, 4));
        const blocked = error instanceof PollError && [401, 403, 404].includes(error.status);
        retry = !blocked;
        if (error instanceof PollError && error.retryMs) delay = Math.min(120_000, error.retryMs);
        setIssue({
          blocked,
          message: error instanceof PollError
            ? error.message
            : "Connection interrupted. This is the last confirmed update; we'll keep trying to reconnect.",
          ...(error instanceof PollError && error.status === 401 ? {
            href: `/login?next=${encodeURIComponent(`/live/${sessionId}`)}`, linkLabel: "Sign in again",
          } : {}),
          ...(error instanceof PollError && error.code === "password_change_required" ? {
            href: "/change-password", linkLabel: "Change password",
          } : {}),
        });
      } finally {
        clearTimeout(watchdog);
        inFlight = false;
        controller = undefined;
        if (!disposed && (retry || requested)) {
          timer = setTimeout(() => { void poll(); }, requested ? 0 : delay);
          requested = false;
        }
      }
    }

    refreshRef.current = () => {
      if (disposed) return;
      clearTimeout(timer);
      if (inFlight) requested = true;
      else void poll();
    };
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearTimeout(watchdog);
      controller?.abort();
      refreshRef.current = () => {};
    };
  }, [sessionId, projector]);

  const refresh = useCallback(() => refreshRef.current(), []);
  return { view, issue, refresh, clockOffset };
}

export function useServerTime(initialServerTime: string, clockOffset: number) {
  const [now, setNow] = useState(() => Date.parse(initialServerTime));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + clockOffset), 250);
    return () => clearInterval(timer);
  }, [clockOffset]);
  return now;
}
