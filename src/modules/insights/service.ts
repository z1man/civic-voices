/** Pure helpers for the insights page (client-safe, unit tested). */
import { addDays, weekdayOf } from "@/lib/dates";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import type { BarPoint } from "@/components/shared/bar-chart";

export const RANGES = [4, 12, 26] as const;
export type RangeWeeks = (typeof RANGES)[number];
export const RANGE_LABELS: Record<RangeWeeks, string> = { 4: "4 weeks", 12: "12 weeks", 26: "6 months" };

export function parseRange(raw: string | string[] | undefined): RangeWeeks {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return (RANGES as readonly number[]).includes(value) ? (value as RangeWeeks) : 12;
}

/** Monday of the club week containing a day key. */
export function mondayOf(day: string): string {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

export type Period = {
  /** Start of the first week (Monday 00:00 club time). */
  from: Date;
  now: Date;
  /** Monday day keys, oldest first; the last one is the current week. */
  weeks: string[];
};

export function periodFor(weeks: RangeWeeks, now: Date = new Date()): Period {
  const current = mondayOf(clubDayKey(now));
  const keys = Array.from({ length: weeks }, (_, index) => addDays(current, (index - weeks + 1) * 7));
  return { from: clubDateTime(keys[0], "00:00"), now, weeks: keys };
}

/** Counts per week, with zeros for quiet weeks. */
export function weeklyPoints(period: Period, counts: readonly { week: string; n: number }[]): BarPoint[] {
  const byWeek = new Map(counts.map((row) => [row.week, Number(row.n)]));
  return period.weeks.map((week) => {
    const monday = clubDateTime(week, "12:00");
    return { label: formatClub(monday, "MMM d"), title: `Week of ${formatClub(monday, "MMMM d")}`, value: byWeek.get(week) ?? 0 };
  });
}

export const total = (points: readonly BarPoint[]) => points.reduce((sum, point) => sum + point.value, 0);

/** Average of the finished weeks since the first active one: the current week isn't over, and weeks before the club used the site say nothing. */
export function weeklyAverage(points: readonly BarPoint[]): number | null {
  const finished = points.slice(0, -1);
  const first = finished.findIndex((point) => point.value > 0);
  return first < 0 ? null : Math.round(total(finished.slice(first)) / (finished.length - first));
}

/** Whole percent, or null when there is nothing to divide by. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** "3 hours" / "2 days" for a median response time. */
export function durationLabel(hours: number | null): string {
  if (hours === null) return "No data yet";
  if (hours < 1) return "Under an hour";
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? "hour" : "hours"}`;
  return `${Math.round(hours / 24)} days`;
}
