import { describe, expect, it, vi } from "vitest";
import type { CalendarItem, CalendarSource } from "@/lib/calendar/types";
import { meetingsMeetings, meetingsRsvps } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { calendarSource as meetingsSource } from "@/modules/meetings/calendar-source";
import { getUpcoming, listCalendarItems } from "../queries";
import { agendaDays, calendarHref, calendarRange, itemDays, itemsByDay, itemTime, monthGrid, parseCalendarParams } from "../service";

const at = (iso: string) => new Date(iso);
const item = (over: Partial<CalendarItem> & Pick<CalendarItem, "key" | "startsAt">): CalendarItem => ({
  kind: "event",
  title: over.key,
  endsAt: new Date(over.startsAt.getTime() + 3_600_000),
  href: "/",
  detail: null,
  status: "scheduled",
  badge: null,
  ...over,
});

describe("month grid", () => {
  it("covers whole weeks from Sunday to Saturday", () => {
    const weeks = monthGrid("2027-01"); // Jan 1, 2027 is a Friday
    expect(weeks[0][0]).toEqual({ day: "2026-12-27", inMonth: false });
    expect(weeks.at(-1)?.[6]).toEqual({ day: "2027-02-06", inMonth: false });
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter((cell) => cell.inMonth)).toHaveLength(31);
    expect(monthGrid("2026-02")).toHaveLength(4); // starts on Sunday, 28 days
  });

  it("queries exactly the visible days across the daylight-saving change", () => {
    const range = calendarRange({ month: "2027-03", view: "list" });
    expect(range.from.toISOString()).toBe("2027-03-01T08:00:00.000Z");
    expect(range.to.toISOString()).toBe("2027-04-01T07:00:00.000Z");
  });
});

it("puts items on their club day, spans several days and sorts due dates last", () => {
  const late = item({ key: "late", startsAt: at("2027-01-06T05:00:00Z") }); // 9 PM on Jan 5 in Bellevue
  const trip = item({ key: "trip", startsAt: at("2027-01-05T17:00:00Z"), endsAt: at("2027-01-07T08:00:00Z") }); // ends at midnight
  const due = item({ key: "due", kind: "deadline", startsAt: at("2027-01-06T05:00:00Z"), endsAt: null });
  expect(itemDays(trip)).toEqual(["2027-01-05", "2027-01-06"]);
  expect(itemsByDay([due, late, trip]).get("2027-01-05")?.map((i) => i.key)).toEqual(["trip", "late", "due"]);
  const range = calendarRange({ month: "2027-01", view: "list" });
  expect(agendaDays([due, late, trip], range).map((d) => d.day)).toEqual(["2027-01-05", "2027-01-06"]);
});

it("says for each day when something that runs over several days starts, goes on and ends", () => {
  const retreat = item({ key: "retreat", startsAt: at("2027-01-15T23:00:00Z"), endsAt: at("2027-01-18T01:00:00Z") }); // Fri 3 PM – Sun 5 PM
  expect(itemDays(retreat).map((day) => itemTime(retreat, day))).toEqual(["From 3:00 PM, until Sun 5:00 PM", "All day", "Until 5:00 PM"]);
  const oneDay = item({ key: "meeting", startsAt: at("2027-01-06T00:20:00Z") });
  expect(itemTime(oneDay, "2027-01-05")).toBe("4:20–5:20 PM");
});

it("reads and writes calendar links, falling back for nonsense", () => {
  const now = at("2027-01-05T18:00:00Z");
  expect(parseCalendarParams({}, now)).toEqual({ month: "2027-01", view: "month", kind: null });
  expect(parseCalendarParams({ month: "9999-01", view: "grid", kind: "party" }, now)).toEqual({ month: "2027-01", view: "month", kind: null });
  const params = parseCalendarParams({ month: "2027-02", view: "list", kind: ["class", "x"] }, now);
  expect(params).toEqual({ month: "2027-02", view: "list", kind: "class" });
  expect(calendarHref(params, now)).toBe("/hub/calendar?month=2027-02&view=list&kind=class");
  expect(calendarHref({ month: "2027-01", view: "month", kind: null }, now)).toBe("/hub/calendar");
});

describe("reading every source", () => {
  const t = setupTestDb();
  const now = at("2027-01-05T18:00:00Z");

  it("keeps working when one source fails, and finds the next thing to attend", async () => {
    const viewer = await createTestUser(t.db);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const sources: CalendarSource[] = [
      { id: "broken", list: () => Promise.reject(new Error("down")) },
      {
        id: "demo",
        list: async () => [
          item({ key: "far", startsAt: at("2027-01-20T18:00:00Z") }),
          item({ key: "cancelled", startsAt: at("2027-01-05T20:00:00Z"), status: "cancelled" }),
          item({ key: "due", kind: "deadline", startsAt: at("2027-01-06T01:00:00Z"), endsAt: null }),
          item({ key: "over", startsAt: at("2027-01-05T16:00:00Z") }),
        ],
      },
    ];
    const upcoming = await getUpcoming(viewer, now, { sources });
    expect(upcoming.next?.key).toBe("far");
    expect(upcoming.items.map((i) => i.key)).toEqual(["cancelled", "due"]);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("shows a member's own RSVP on meetings, never someone else's", async () => {
    const [maya, sam] = await Promise.all([createTestUser(t.db), createTestUser(t.db)]);
    const [meeting] = await t.db
      .insert(meetingsMeetings)
      .values({ date: "2027-01-05", title: "Club meeting", startsAt: at("2027-01-06T00:20:00Z"), endsAt: at("2027-01-06T01:20:00Z"), location: "School" })
      .returning();
    await t.db.insert(meetingsRsvps).values({ meetingId: meeting.id, userId: maya.id, response: "going" });
    const range = calendarRange({ month: "2027-01", view: "month" });
    const read = async (viewer: typeof maya) => (await listCalendarItems(viewer, range, { sources: [meetingsSource] })).map((i) => [i.title, i.badge]);
    expect(await read(maya)).toEqual([["Weekly club meeting", "Going"]]);
    expect(await read(sam)).toEqual([["Weekly club meeting", null]]);
  });
});
