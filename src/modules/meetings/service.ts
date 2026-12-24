/**
 * Pure meetings logic (client-safe, unit tested): date keys, meeting phases and check-in windows in club
 * time, readable dates/times, countdown text, month grouping, CSV export and the perfect-month rule.
 * No database or request access here — see `queries.ts` (reads) and `mutations.ts` (writes).
 */
import { daysBetween, monthLabel } from "@/lib/dates";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import {
  ADMIN_VIEWS,
  CHECK_IN_CODE_LENGTH,
  CHECK_IN_CODE_PATTERN,
  PERFECT_MONTH_MIN_MEETINGS,
  type AdminView,
  type MeetingStatus,
} from "./constants";

// ---------------------------------------------------------------------------------------------
// Dates & times
// ---------------------------------------------------------------------------------------------

export {
  addDays,
  clubMonthKey,
  clubTimeOfDay,
  daysBetween,
  formatDay as formatMeetingDate,
  formatTimeRange,
  isDateKey,
  isTimeOfDay,
  minutesOfDay,
  monthLabel,
} from "@/lib/dates";

/** The UTC start/end instants for a club day and two wall-clock times. */
export function meetingTimes(date: string, startTime: string, endTime: string): { startsAt: Date; endsAt: Date } {
  return { startsAt: clubDateTime(date, startTime), endsAt: clubDateTime(date, endTime) };
}

export type MonthGroup<T> = { key: string; label: string; items: T[] };

/** Group items (already sorted) by the month of their `date` key, keeping order. */
export function groupByMonth<T extends { date: string }>(items: readonly T[]): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const item of items) {
    const key = item.date.slice(0, 7);
    let group = groups.at(-1);
    if (group?.key !== key) {
      group = { key, label: monthLabel(item.date), items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

// ---------------------------------------------------------------------------------------------
// Phases & check-in windows
// ---------------------------------------------------------------------------------------------

/** `cancelled` · `upcoming` (a later day) · `today` (later today) · `live` (in progress) · `ended`. */
export type MeetingPhase = "cancelled" | "upcoming" | "today" | "live" | "ended";

type Timed = { date: string; status: MeetingStatus; startsAt: Date; endsAt: Date };

export function meetingPhase(meeting: Timed, now: Date = new Date()): MeetingPhase {
  if (meeting.status === "cancelled") return "cancelled";
  const ms = now.getTime();
  if (ms >= meeting.endsAt.getTime()) return "ended";
  if (ms >= meeting.startsAt.getTime()) return "live";
  return clubDayKey(now) === meeting.date ? "today" : "upcoming";
}

/** True once the meeting has ended (or it was cancelled). RSVPs close then. */
export function hasEnded(meeting: Pick<Timed, "endsAt">, now: Date = new Date()): boolean {
  return now.getTime() >= meeting.endsAt.getTime();
}

type CheckInWindow = { status: MeetingStatus; checkInOpenedAt: Date | null; checkInClosesAt: Date | null };

/** True while staff have check-in open for a scheduled meeting. */
export function isCheckInOpen(meeting: CheckInWindow, now: Date = new Date()): boolean {
  if (meeting.status !== "scheduled" || !meeting.checkInOpenedAt || !meeting.checkInClosesAt) return false;
  const ms = now.getTime();
  return ms >= meeting.checkInOpenedAt.getTime() && ms < meeting.checkInClosesAt.getTime();
}

/** Staff may open check-in only on the meeting's own club day, and never for a cancelled meeting. */
export function canOpenCheckIn(meeting: Pick<Timed, "date" | "status">, now: Date = new Date()): boolean {
  return meeting.status === "scheduled" && clubDayKey(now) === meeting.date;
}

/** Attendance can be recorded from the meeting's club day on (never for cancelled meetings). */
export function canRecordAttendance(meeting: Pick<Timed, "date" | "status">, now: Date = new Date()): boolean {
  return meeting.status === "scheduled" && clubDayKey(now) >= meeting.date;
}

/** "Happening now" · "Today at 4:20 PM" · "Tomorrow" · "In 6 days" · "In about 5 weeks" · "Ended" · "Cancelled" */
export function countdownLabel(meeting: Timed, now: Date = new Date()): string {
  const phase = meetingPhase(meeting, now);
  if (phase === "cancelled") return "Cancelled";
  if (phase === "ended") return "Ended";
  if (phase === "live") return "Happening now";
  if (phase === "today") return `Today at ${formatClub(meeting.startsAt, "h:mm a")}`;
  const days = daysBetween(clubDayKey(now), meeting.date);
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  return `In about ${Math.round(days / 7)} weeks`;
}

/** Parts for a live countdown (client). Negative durations clamp to zero. */
export function durationParts(ms: number): { days: number; hours: number; minutes: number; seconds: number } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const unit = (value: number, word: string) => `${value} ${word}${value === 1 ? "" : "s"}`;

/** "29 days, 5 hours" · "3 hours, 12 minutes" · "12 minutes" · "less than a minute" */
export function formatCountdownWords(ms: number): string {
  const { days, hours, minutes } = durationParts(ms);
  if (days > 0) return hours > 0 ? `${unit(days, "day")}, ${unit(hours, "hour")}` : unit(days, "day");
  if (hours > 0) return minutes > 0 ? `${unit(hours, "hour")}, ${unit(minutes, "minute")}` : unit(hours, "hour");
  if (minutes > 0) return unit(minutes, "minute");
  return "less than a minute";
}

/** "12:05" (mm:ss) or "1:02:05" (h:mm:ss) — a projector-style clock. */
export function formatCountdownClock(ms: number): string {
  const { days, hours, minutes, seconds } = durationParts(ms);
  const totalHours = days * 24 + hours;
  const ss = String(seconds).padStart(2, "0");
  if (totalHours > 0) return `${totalHours}:${String(minutes).padStart(2, "0")}:${ss}`;
  return `${minutes}:${ss}`;
}

// ---------------------------------------------------------------------------------------------
// Codes
// ---------------------------------------------------------------------------------------------

/** What a member typed → the canonical code: uppercase, without spaces, dashes or other symbols. */
export function normalizeCheckInCode(input: string): string {
  return (input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isCheckInCode(value: string): boolean {
  return CHECK_IN_CODE_PATTERN.test(value);
}

/** A safe `?code=` prefill (first 6 code characters, or "" when the param is unusable). */
export function codeFromParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || raw.length > 40) return "";
  return normalizeCheckInCode(raw)
    .replace(/[^2-9A-HJKMNP-Z]/g, "")
    .slice(0, CHECK_IN_CODE_LENGTH);
}

// ---------------------------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------------------------

/**
 * "Perfect Attendance" for one month: the member attended every held (non-cancelled) meeting of that
 * club month, and the month had at least `PERFECT_MONTH_MIN_MEETINGS` of them. Only true once the
 * month's last meeting is attended (a future meeting is never attended yet).
 */
export function isPerfectMonth(heldMeetingIds: readonly string[], attendedMeetingIds: readonly string[]): boolean {
  if (heldMeetingIds.length < PERFECT_MONTH_MIN_MEETINGS) return false;
  const attended = new Set(attendedMeetingIds);
  return heldMeetingIds.every((id) => attended.has(id));
}

export { csvCell, toCsv } from "@/lib/csv";

// ---------------------------------------------------------------------------------------------
// URL params
// ---------------------------------------------------------------------------------------------

export function parseAdminView(value: string | string[] | undefined): AdminView {
  const raw = Array.isArray(value) ? value[0] : value;
  return (ADMIN_VIEWS as readonly string[]).includes(raw ?? "") ? (raw as AdminView) : "upcoming";
}

export { plural } from "@/lib/text";
