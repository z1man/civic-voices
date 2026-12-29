import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { DEFAULT_MEETING_TITLE } from "@/modules/meetings/constants";
import { meetingsMeetings } from "@/modules/meetings/schema";
import { setupTestDb } from "@/test/db";
import { listPublicMeetings } from "../meetings";
import { plannedMeetings } from "../schedule";

const t = setupTestDb();
const now = new Date("2026-12-24T20:00:00Z");

it("shows visitors what the club changed, but not why or where", async () => {
  expect(await listPublicMeetings(now)).toEqual(plannedMeetings()); // nothing in the database yet
  await t.db.insert(meetingsMeetings).values(
    plannedMeetings().slice(0, 3).map(({ date, start, end }) => ({ date, title: DEFAULT_MEETING_TITLE, startsAt: start, endsAt: end, location: CLUB.schedule.location })),
  );
  await t.db.update(meetingsMeetings).set({ status: "cancelled", cancelReason: "Ms. Liu is ill." }).where(eq(meetingsMeetings.date, "2027-01-12"));
  await t.db.insert(meetingsMeetings).values([
    { date: "2026-12-30", kind: "special", title: "Guest speaker", startsAt: new Date("2026-12-30T23:00:00Z"), endsAt: new Date("2026-12-31T00:00:00Z"), location: "Bellevue Library, room 2" },
    { date: "2026-11-03", kind: "regular", title: "Last term", startsAt: new Date("2026-11-04T00:20:00Z"), endsAt: new Date("2026-11-04T01:20:00Z"), location: CLUB.schedule.location },
  ]);
  const meetings = await listPublicMeetings(now);
  expect(meetings.slice(0, 3)).toMatchObject([
    { date: "2026-12-30", title: "Guest speaker", special: true, cancelled: false, place: null },
    { date: "2027-01-05", title: null, special: false, cancelled: false, place: CLUB.schedule.location },
    { date: "2027-01-12", title: null, cancelled: true },
  ]);
  expect(JSON.stringify(meetings)).not.toMatch(/ill|room 2/);
});

it("leaves out days that were never planned, but shows one that takes place after all", async () => {
  const [first] = plannedMeetings();
  await t.db.insert(meetingsMeetings).values([
    { date: first.date, title: "Kickoff", startsAt: first.start, endsAt: first.end, location: CLUB.schedule.location },
    { date: "2027-02-16", title: DEFAULT_MEETING_TITLE, startsAt: new Date("2027-02-17T00:20:00Z"), endsAt: new Date("2027-02-17T01:20:00Z"), location: CLUB.schedule.location },
    { date: "2027-02-02", title: DEFAULT_MEETING_TITLE, status: "cancelled", startsAt: new Date("2027-02-03T00:20:00Z"), endsAt: new Date("2027-02-03T01:20:00Z"), location: CLUB.schedule.location },
  ]);
  const meetings = await listPublicMeetings(now);
  expect(meetings.map(({ date }) => date)).toEqual([first.date, "2027-02-16"]);
});
