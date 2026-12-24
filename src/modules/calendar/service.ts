/** Pure calendar logic (client-safe, unit tested): month grids, day grouping and URL state, all in club time. */
import { CALENDAR_KINDS, type CalendarItem, type CalendarKind, type CalendarRange } from "@/lib/calendar/types";
import { addDays, addMonths, clubMonthKey, daysBetween, formatTimeRange, isMonthKey, weekdayOf } from "@/lib/dates";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

// ---------------------------------------------------------------------------------------------
// URL state
// ---------------------------------------------------------------------------------------------

export type CalendarView = "month" | "list";
export type CalendarParams = { month: string; view: CalendarView; kind: CalendarKind | null };

/** Members can look this many months back or ahead. */
const MONTHS_AROUND = 24;

/** `?month=2027-01&view=list&kind=class` → safe values (this month, month view, everything by default). */
export function parseCalendarParams(params: Record<string, Param>, now: Date = new Date()): CalendarParams {
  const current = clubMonthKey(now);
  const raw = first(params.month);
  const inRange = isMonthKey(raw) && raw >= addMonths(current, -MONTHS_AROUND) && raw <= addMonths(current, MONTHS_AROUND);
  const kind = first(params.kind);
  return {
    month: inRange ? raw : current,
    view: first(params.view) === "list" ? "list" : "month",
    kind: (CALENDAR_KINDS as readonly string[]).includes(kind ?? "") ? (kind as CalendarKind) : null,
  };
}

export function calendarHref(params: CalendarParams, now: Date = new Date()): string {
  const query = new URLSearchParams();
  if (params.month !== clubMonthKey(now)) query.set("month", params.month);
  if (params.view === "list") query.set("view", "list");
  if (params.kind) query.set("kind", params.kind);
  const text = query.toString();
  return text ? `/hub/calendar?${text}` : "/hub/calendar";
}

// ---------------------------------------------------------------------------------------------
// Months & days
// ---------------------------------------------------------------------------------------------

export type DayCell = { day: string; inMonth: boolean };

/** Weeks (Sunday first) that cover a month, including the leading and trailing days of its neighbors. */
export function monthGrid(month: string): DayCell[][] {
  const firstDay = `${month}-01`;
  const lastDay = addDays(`${addMonths(month, 1)}-01`, -1);
  const start = addDays(firstDay, -weekdayOf(firstDay));
  const end = addDays(lastDay, 6 - weekdayOf(lastDay));
  const cells = Array.from({ length: daysBetween(start, end) + 1 }, (_, index): DayCell => {
    const day = addDays(start, index);
    return { day, inMonth: day.startsWith(month) };
  });
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

const dayStart = (day: string) => clubDateTime(day, "00:00");

/** The instants a month view needs (whole visible weeks), or exactly the month for the list view. */
export function calendarRange({ month, view }: Pick<CalendarParams, "month" | "view">): CalendarRange {
  if (view === "list") return { from: dayStart(`${month}-01`), to: dayStart(`${addMonths(month, 1)}-01`) };
  const weeks = monthGrid(month);
  return { from: dayStart(weeks[0][0].day), to: dayStart(addDays(weeks[weeks.length - 1][6].day, 1)) };
}

/** Earliest first; at the same moment, deadlines come after things you attend. */
export function sortItems(items: readonly CalendarItem[]): CalendarItem[] {
  return [...items].sort(
    (a, b) =>
      a.startsAt.getTime() - b.startsAt.getTime() ||
      Number(a.kind === "deadline") - Number(b.kind === "deadline") ||
      a.title.localeCompare(b.title) ||
      a.key.localeCompare(b.key),
  );
}

/** Club days an item touches (a two-day event shows on both; ending at midnight doesn't count as the next day). */
export function itemDays(item: Pick<CalendarItem, "startsAt" | "endsAt">): string[] {
  const from = clubDayKey(item.startsAt);
  if (!item.endsAt || item.endsAt.getTime() <= item.startsAt.getTime()) return [from];
  const to = clubDayKey(new Date(item.endsAt.getTime() - 1));
  return Array.from({ length: Math.min(daysBetween(from, to), 31) + 1 }, (_, index) => addDays(from, index));
}

/**
 * The time to show for an item on one club day: "4:20–5:20 PM", "Due 5:00 PM", or, for something that runs over several
 * days, "From 3:00 PM, until Sun 5:00 PM" on the first day, "All day" in between and "Until 5:00 PM" on the last.
 */
export function itemTime(item: Pick<CalendarItem, "kind" | "startsAt" | "endsAt">, day?: string): string {
  if (item.kind === "deadline" || !item.endsAt) return `Due ${formatClub(item.startsAt, "h:mm a")}`;
  const days = itemDays(item);
  if (days.length === 1) return formatTimeRange(item.startsAt, item.endsAt);
  if (day === days[days.length - 1]) return `Until ${formatClub(item.endsAt, "h:mm a")}`;
  if (day && day !== days[0]) return "All day";
  return `From ${formatClub(item.startsAt, "h:mm a")}, until ${formatClub(item.endsAt, "EEE h:mm a")}`;
}

/** Items per club day, in order. */
export function itemsByDay(items: readonly CalendarItem[]): Map<string, CalendarItem[]> {
  const days = new Map<string, CalendarItem[]>();
  for (const item of sortItems(items)) {
    for (const day of itemDays(item)) days.set(day, [...(days.get(day) ?? []), item]);
  }
  return days;
}

/** Days of the month that have something on them, in order (the list view). */
export function agendaDays(items: readonly CalendarItem[], range: CalendarRange): { day: string; items: CalendarItem[] }[] {
  const from = clubDayKey(range.from);
  const to = clubDayKey(range.to);
  return [...itemsByDay(items)]
    .filter(([day]) => day >= from && day < to)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, dayItems]) => ({ day, items: dayItems }));
}

/** Has it happened already? (Deadlines pass at their moment.) */
export function isPast(item: Pick<CalendarItem, "startsAt" | "endsAt">, now: Date = new Date()): boolean {
  return (item.endsAt ?? item.startsAt).getTime() <= now.getTime();
}
