/** Weekly learning activity in club time. Pure and client-safe. */
import { addDays, weekdayOf } from "@/lib/dates";
import { clubDayKey } from "@/lib/time";
import type { WeekActivity } from "./types";

export const ACTIVITY_WEEKS = 8;

/** Monday ("2026-12-21") of the club week that contains `date`. */
export function clubWeekStart(date: Date): string {
  const day = clubDayKey(date);
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

/** Lessons and minutes per club week, oldest first, ending with the week of `now`. Quiet weeks count as zero. */
export function weeklyActivity(
  completed: readonly { completedAt: Date; minutes: number }[], now: Date, weeks = ACTIVITY_WEEKS,
): WeekActivity[] {
  const current = clubWeekStart(now);
  const activity = new Map(Array.from({ length: weeks }, (_, index) => {
    const start = addDays(current, -7 * (weeks - 1 - index));
    return [start, { start, lessons: 0, minutes: 0 }];
  }));
  for (const lesson of completed) {
    const week = activity.get(clubWeekStart(lesson.completedAt));
    if (!week) continue;
    week.lessons += 1;
    week.minutes += lesson.minutes;
  }
  return [...activity.values()];
}
