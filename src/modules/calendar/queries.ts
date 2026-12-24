import "server-only";
import type { SessionUser } from "@/lib/auth/types";
import type { CalendarItem, CalendarRange, CalendarSource } from "@/lib/calendar/types";
import { isPast, sortItems } from "./service";
import { CALENDAR_SOURCES } from "./sources";

type Options = { sources?: readonly CalendarSource[] };

/**
 * Everything on the member's calendar in a range, earliest first. Each source decides what the viewer may see. A
 * source that fails is logged and skipped, so the calendar still opens.
 */
export async function listCalendarItems(viewer: SessionUser, range: CalendarRange, opts: Options = {}): Promise<CalendarItem[]> {
  const lists = await Promise.all(
    (opts.sources ?? CALENDAR_SOURCES).map(async (source) => {
      try {
        return await source.list(viewer, range);
      } catch (error) {
        console.error(`[calendar] source "${source.id}" failed`, error);
        return [];
      }
    }),
  );
  return sortItems(lists.flat());
}

export type Upcoming = {
  /** The next thing to attend that isn't cancelled: in progress or later (never a due date). */
  next: CalendarItem | null;
  /** Everything still ahead in the window, including `next`, earliest first. */
  items: CalendarItem[];
};

/** What's ahead for the hub: the next `days` days, plus the next thing to attend even if it is further away. */
export async function getUpcoming(viewer: SessionUser, now: Date = new Date(), opts: Options & { days?: number } = {}): Promise<Upcoming> {
  const windowEnd = now.getTime() + (opts.days ?? 7) * 86_400_000;
  const horizon = { from: now, to: new Date(now.getTime() + 60 * 86_400_000) };
  const ahead = (await listCalendarItems(viewer, horizon, opts)).filter((item) => !isPast(item, now));
  return {
    next: ahead.find((item) => item.kind !== "deadline" && item.status === "scheduled") ?? null,
    items: ahead.filter((item) => item.startsAt.getTime() < windowEnd && item.status !== "done"),
  };
}
