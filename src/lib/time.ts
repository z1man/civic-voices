/**
 * Club time helpers. Client-safe (no server imports).
 *
 * Dates are stored in UTC; everything the club *sees* (day boundaries, weeks, meeting times) is in
 * `CLUB_TZ` (America/Los_Angeles). Always use these helpers instead of `new Date().getDate()` & co,
 * which use the server's/browser's local zone.
 */
import { TZDate, tz } from "@date-fns/tz";
import { format, startOfDay } from "date-fns";
import { CLUB } from "@/config/club";

/** IANA zone of the club ("America/Los_Angeles"). */
export const CLUB_TZ: string = CLUB.schedule.timezone;

const inClub = tz(CLUB_TZ);

type DateInput = Date | number | string;

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

/** "Now" as a `TZDate` in the club zone (getHours(), getDay(), … return club-local values). */
export function clubNow(): TZDate {
  return new TZDate(Date.now(), CLUB_TZ);
}

/** Club-local calendar day, e.g. `"2027-01-05"`. Use as a key for daily caps, daily challenges, etc. */
export function clubDayKey(date: DateInput = new Date()): string {
  return format(toDate(date), "yyyy-MM-dd", { in: inClub });
}

/** ISO week of the club-local date, e.g. `"2027-W01"` (weeks start on Monday). */
export function clubWeekKey(date: DateInput = new Date()): string {
  return format(toDate(date), "RRRR-'W'II", { in: inClub });
}

/** The instant (UTC `Date`) at which the club-local day containing `date` starts (handles DST). */
export function clubDayStart(date: DateInput = new Date()): Date {
  return new Date(startOfDay(toDate(date), { in: inClub }).getTime());
}

/** Format a date in the club zone with a date-fns pattern, e.g. `formatClub(d, "EEE, MMM d · h:mm a")`. */
export function formatClub(date: DateInput, pattern: string): string {
  return format(toDate(date), pattern, { in: inClub });
}

/** The UTC instant for a club-local day + wall-clock time, e.g. `clubDateTime("2027-01-05", "16:20")`. */
export function clubDateTime(dayKey: string, time: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm, 0, 0, CLUB_TZ).getTime());
}

/** Monday (UTC midnight) of an ISO week key like "2027-W01"; NaN when the key is malformed. */
function isoWeekMondayUtc(key: string): number {
  const match = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!match) return Number.NaN;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = Date.UTC(year, 0, 4);
  const jan4Weekday = (new Date(jan4).getUTCDay() + 6) % 7; // 0 = Monday
  return jan4 - jan4Weekday * 86_400_000 + (week - 1) * 7 * 86_400_000;
}

/**
 * Whole weeks from `fromKey` to `toKey` (both from `clubWeekKey`). Positive when `toKey` is later.
 * Returns `NaN` for malformed keys.
 */
export function weeksBetween(fromKey: string, toKey: string): number {
  return Math.round((isoWeekMondayUtc(toKey) - isoWeekMondayUtc(fromKey)) / (7 * 86_400_000));
}

export type MeetingSlot = {
  /** Club-local date, e.g. "2027-01-05". */
  date: string;
  start: Date;
  end: Date;
};

/**
 * The next meeting (or the one in progress) among `dates` (club-local `YYYY-MM-DD`, e.g. from
 * `listMeetingDates()` in `@/config/club`). Start/end times default to the club schedule.
 * Returns `null` when every meeting has ended.
 */
export function nextMeetingFrom(
  dates: readonly string[],
  now: DateInput = new Date(),
  times: { startTime: string; endTime: string } = CLUB.schedule,
): MeetingSlot | null {
  const nowMs = toDate(now).getTime();
  const slots = [...dates]
    .sort()
    .map((date) => ({ date, start: clubDateTime(date, times.startTime), end: clubDateTime(date, times.endTime) }));
  return slots.find((slot) => slot.end.getTime() > nowMs) ?? null;
}
