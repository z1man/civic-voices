import type { TableTopic, Timing } from "./content";

export type TimerState = { accumulatedMs: number; startedAt: number | null };
export const INITIAL_TIMER: TimerState = { accumulatedMs: 0, startedAt: null };
export type TimingLight = "ready" | "green" | "yellow" | "red" | "overtime";

export function elapsedMs(timer: TimerState, now: number): number {
  return timer.accumulatedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));
}

export function startTimer(timer: TimerState, now: number): TimerState {
  return timer.startedAt === null ? { ...timer, startedAt: now } : timer;
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  return { accumulatedMs: elapsedMs(timer, now), startedAt: null };
}

export function timingLight(milliseconds: number, timing: Timing): TimingLight {
  const seconds = Math.max(0, milliseconds) / 1000;
  if (seconds >= timing.redSec + timing.graceSec) return "overtime";
  if (seconds >= timing.redSec) return "red";
  if (seconds >= timing.yellowSec) return "yellow";
  if (seconds >= timing.greenSec) return "green";
  return "ready";
}

export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(whole / 60).toString().padStart(2, "0")}:${(whole % 60).toString().padStart(2, "0")}`;
}

/** Sampling only unseen cards also prevents repeats when switching filters and switching back. */
export function drawTopic(topics: readonly TableTopic[], seen: readonly string[], random: number): TableTopic | null {
  const used = new Set(seen);
  const available = topics.filter((topic) => !used.has(topic.id));
  if (!available.length) return null;
  const fraction = Number.isFinite(random) ? Math.min(Math.max(random, 0), 1 - Number.EPSILON) : 0;
  return available[Math.floor(fraction * available.length)];
}
