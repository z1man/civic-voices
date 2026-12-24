/**
 * Date-key, clock and duration helpers in club time (client-safe, pure). `@/lib/time` has the zone
 * primitives (`clubDayKey`, `clubDateTime`, `formatClub`); this file builds the labels and form values
 * that meetings, events, classes and the calendar share.
 */
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";

// ---------------------------------------------------------------------------------------------
// Date keys ("2027-01-05") and wall-clock times ("16:20")
// ---------------------------------------------------------------------------------------------

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** True for a real calendar date written as `YYYY-MM-DD` (e.g. "2027-01-05"; not "2027-02-30"). */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (y < 2000 || y > 2200) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** True for a 24-hour wall-clock time like "16:20". */
export function isTimeOfDay(value: unknown): value is string {
  return typeof value === "string" && TIME_OF_DAY.test(value);
}

/** Minutes after midnight for "16:20" (NaN when malformed). */
export function minutesOfDay(time: string): number {
  const match = TIME_OF_DAY.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN;
}

function utcOfKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole calendar days from one date key to another (positive when `to` is later). */
export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((utcOfKey(toKey) - utcOfKey(fromKey)) / 86_400_000);
}

/** The date key `days` after `key` (negative goes back). */
export function addDays(key: string, days: number): string {
  return new Date(utcOfKey(key) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday for a date key. */
export function weekdayOf(key: string): number {
  return new Date(utcOfKey(key)).getUTCDay();
}

/** Club-local "16:20" for an instant (for edit forms). */
export function clubTimeOfDay(date: Date): string {
  return formatClub(date, "HH:mm");
}

/** Club month key ("2027-01") of an instant. */
export function clubMonthKey(date: Date = new Date()): string {
  return clubDayKey(date).slice(0, 7);
}

/** True for a month key such as "2027-01". */
export function isMonthKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && isDateKey(`${value}-01`);
}

/** The month key `months` after `key` (negative goes back). */
export function addMonths(key: string, months: number): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
}

/** "January 2027" for a date or month key. */
export function monthLabel(key: string): string {
  return formatClub(clubDateTime(`${key.slice(0, 7)}-15`, "12:00"), "MMMM yyyy");
}

// ---------------------------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------------------------

/** "Tue, Jan 5" · "Tuesday, January 5" · "Tuesday, January 5, 2027" */
export function formatDay(date: Date, style: "short" | "long" | "full" = "short"): string {
  return formatClub(date, style === "short" ? "EEE, MMM d" : style === "long" ? "EEEE, MMMM d" : "EEEE, MMMM d, yyyy");
}

/** "4:20–5:20 PM" (shared meridiem) or "11:30 AM–1:00 PM", in club time. */
export function formatTimeRange(start: Date, end: Date): string {
  const startMeridiem = formatClub(start, "a");
  const endMeridiem = formatClub(end, "a");
  const startText = formatClub(start, "h:mm");
  const endText = formatClub(end, "h:mm a");
  return startMeridiem === endMeridiem ? `${startText}–${endText}` : `${startText} ${startMeridiem}–${endText}`;
}

/** "Tue, Jan 5 · 4:20–5:20 PM", or both days when the span crosses midnight. */
export function formatSpan(start: Date, end: Date): string {
  if (clubDayKey(start) === clubDayKey(end)) return `${formatDay(start)} · ${formatTimeRange(start, end)}`;
  return `${formatClub(start, "EEE, MMM d, h:mm a")} – ${formatClub(end, "EEE, MMM d, h:mm a")}`;
}

/** "Today" · "Tomorrow" · "Yesterday" · "Fri, Jan 8" (club days). */
export function relativeDay(date: Date, now: Date = new Date()): string {
  const diff = daysBetween(clubDayKey(now), clubDayKey(date));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return formatDay(date);
}

/** "Due today at 5:00 PM" · "Due tomorrow at …" · "Due Fri, Jan 8 at …" · "Was due Fri, Jan 8" */
export function dueLabel(due: Date, now: Date = new Date()): string {
  if (due.getTime() < now.getTime()) {
    return clubDayKey(due) === clubDayKey(now) ? `Was due today at ${formatClub(due, "h:mm a")}` : `Was due ${formatDay(due)}`;
  }
  const day = relativeDay(due, now);
  const name = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day;
  return `Due ${name} at ${formatClub(due, "h:mm a")}`;
}

/** "In progress" · "Today at 4:20 PM" · "Tomorrow at 4:20 PM" · "In 6 days" · "In about 5 weeks" · "Ended" */
export function startsLabel(startsAt: Date, endsAt: Date, now: Date = new Date()): string {
  const ms = now.getTime();
  if (ms >= endsAt.getTime()) return "Ended";
  if (ms >= startsAt.getTime()) return "Happening now";
  const days = daysBetween(clubDayKey(now), clubDayKey(startsAt));
  if (days <= 1) return `${days === 0 ? "Today" : "Tomorrow"} at ${formatClub(startsAt, "h:mm a")}`;
  if (days < 14) return `In ${days} days`;
  return `In about ${Math.round(days / 7)} weeks`;
}

export type MonthGroup<T> = { key: string; label: string; items: T[] };

/** Group items (already sorted) by the club month of their start, keeping order. */
export function groupByMonthOf<T>(items: readonly T[], startOf: (item: T) => Date): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const item of items) {
    const key = clubMonthKey(startOf(item));
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: monthLabel(key), items: [item] });
  }
  return groups;
}
