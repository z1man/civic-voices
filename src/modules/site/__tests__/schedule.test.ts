import { describe, expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { TERM_PLAN } from "@/config/term-plan";
import { daysOffLabel, getMeetingSchedule, getNextMeeting, meetingMinutes, plannedMeetings, termRangeLabel, termUnits } from "../schedule";

// Club time is America/Los_Angeles: PST = UTC-8 (Jan–Mar 13), PDT = UTC-7 (from Mar 14, 2027).
const pst = (local: string) => new Date(`${local}-08:00`);
const pdt = (local: string) => new Date(`${local}-07:00`);

describe("getMeetingSchedule", () => {
  it("lists the spring term by month with every meeting still ahead before the term", () => {
    const schedule = getMeetingSchedule(pst("2026-12-04T12:00:00"));
    expect(schedule.total).toBe(18);
    expect(schedule.months.map((m) => [m.label, m.meetings.length])).toEqual([
      ["January", 4],
      ["February", 2],
      ["March", 5],
      ["April", 3],
      ["May", 4],
    ]);
    expect(schedule.completed).toBe(0);
    expect(schedule.next?.date).toBe("2027-01-05");
    expect(schedule.meetings.filter((m) => m.status === "next")).toHaveLength(1);
  });

  it("uses club-local wall-clock times across the daylight-saving switch", () => {
    const { meetings } = getMeetingSchedule(pst("2026-12-04T12:00:00"));
    const byDate = new Map(meetings.map((m) => [m.date, m]));
    expect(byDate.get("2027-01-05")?.start.toISOString()).toBe("2027-01-06T00:20:00.000Z");
    expect(byDate.get("2027-03-16")?.start.toISOString()).toBe("2027-03-16T23:20:00.000Z");
    expect(byDate.get("2027-03-16")?.end.toISOString()).toBe("2027-03-17T00:20:00.000Z");
  });

  it("marks past, live and upcoming meetings during the term", () => {
    const { meetings, next, completed } = getMeetingSchedule(pst("2027-01-12T16:45:00"));
    expect(meetings[0].status).toBe("past");
    expect(meetings[1]).toMatchObject({ date: "2027-01-12", status: "live" });
    expect(meetings[2].status).toBe("upcoming");
    expect(next?.date).toBe("2027-01-12");
    expect(completed).toBe(1);
  });

  it("skips excluded dates", () => {
    const schedule = getMeetingSchedule(pst("2026-12-04T12:00:00"), plannedMeetings({ ...CLUB.schedule, excludedDates: ["2027-03-23"] }));
    expect(schedule.total).toBe(20);
    expect(schedule.months.find((m) => m.key === "2027-03")?.meetings.map((m) => m.date)).not.toContain("2027-03-23");
    expect(schedule.meetings.at(-1)?.number).toBe(20);
    expect(daysOffLabel()).toBe("February 2, February 16, and April 13");
  });

  it("keeps a cancelled meeting visible, but never as the next one, and shows an extra one without a number", () => {
    const [first, second, ...rest] = plannedMeetings();
    const extra = { ...first, date: "2027-01-07", start: pst("2027-01-07T15:00:00"), end: pst("2027-01-07T16:00:00"), title: "Guest speaker", special: true, place: null };
    const list = [{ ...first, cancelled: true }, extra, second, ...rest];
    const now = pst("2027-01-04T12:00:00");
    const schedule = getMeetingSchedule(now, list);
    expect(schedule.meetings.slice(0, 3).map((m) => [m.date, m.status, m.number])).toEqual([
      ["2027-01-05", "cancelled", null],
      ["2027-01-07", "next", null],
      ["2027-01-12", "upcoming", 1],
    ]);
    expect([schedule.total, schedule.weekly, schedule.completed]).toEqual([18, 17, 0]);
    expect(getNextMeeting(now, list)).toMatchObject({ isFirst: false, isLast: false, label: "In 3 days", meeting: { title: "Guest speaker", place: null } });
    expect(getNextMeeting(pst("2027-01-08T12:00:00"), list)).toMatchObject({ isFirst: true, meeting: { date: "2027-01-12" } });
    // A day after the cancelled one, nothing counts as done.
    expect(getMeetingSchedule(pst("2027-01-06T12:00:00"), list).completed).toBe(0);
  });
});

describe("getNextMeeting", () => {
  it("counts club calendar days until the first meeting", () => {
    expect(getNextMeeting(pst("2026-12-04T23:30:00"))).toMatchObject({ isFirst: true, daysAway: 32, label: "In 32 days" });
  });

  it("says Tomorrow, Today and Happening now around a meeting", () => {
    expect(getNextMeeting(pst("2027-01-11T09:00:00"))?.label).toBe("Tomorrow");
    expect(getNextMeeting(pst("2027-01-12T15:00:00"))?.label).toBe("Today");
    expect(getNextMeeting(pst("2027-01-12T16:20:00"))?.label).toBe("Happening now");
  });

  it("moves on once a meeting ends", () => {
    const next = getNextMeeting(pst("2027-01-12T17:20:00"));
    expect(next?.meeting.date).toBe("2027-01-19");
    expect(next?.label).toBe("In 7 days");
  });

  it("flags the last meeting and returns null after the term", () => {
    expect(getNextMeeting(pdt("2027-05-25T12:00:00"))).toMatchObject({ isLast: true, label: "Today" });
    expect(getNextMeeting(pdt("2027-05-25T17:21:00"))).toBeNull();
    // An extra meeting after the last weekly one is the last.
    const party = { ...plannedMeetings()[0], date: "2027-06-01", start: pdt("2027-06-01T16:20:00"), end: pdt("2027-06-01T17:20:00"), title: "Party", special: true };
    const list = [...plannedMeetings(), party];
    expect(getNextMeeting(pdt("2027-05-25T12:00:00"), list)).toMatchObject({ isLast: false, meeting: { number: 18 } });
    expect(getNextMeeting(pdt("2027-05-26T12:00:00"), list)).toMatchObject({ isLast: true, meeting: { title: "Party" } });
  });
});

describe("termUnits", () => {
  it("plans every meeting of the term exactly once, in order", () => {
    expect(TERM_PLAN.flatMap((unit) => unit.sessions.map((session) => session.date))).toEqual(plannedMeetings().map((meeting) => meeting.date));
    expect(termUnits(getMeetingSchedule()).map((unit) => unit.dates)).toEqual([
      "January 5 – 26",
      "February 9 – March 2",
      "March 9 – 30",
      "April 6 – 27",
      "May 4 – 25",
    ]);
  });

  it("follows what staff changed: another title drops the planned description, a cancelled meeting stays visible", () => {
    const list = plannedMeetings().map((meeting) =>
      meeting.date === "2027-01-26" ? { ...meeting, title: "Improv night" } : meeting.date === "2027-01-12" ? { ...meeting, cancelled: true } : meeting,
    );
    const [first] = termUnits(getMeetingSchedule(pst("2026-12-04T12:00:00"), list.filter((meeting) => meeting.date !== "2027-01-19")));
    expect(first.sessions.map(({ title, summary, guest, meeting }) => [title, summary !== null, guest, meeting.cancelled])).toEqual([
      ["Kickoff and quick debates", true, false, false],
      ["Slide karaoke", true, false, true],
      ["Improv night", false, false, false],
    ]);
  });
});

describe("schedule labels", () => {
  it("derives meeting length and term range from the config", () => {
    expect(meetingMinutes()).toBe(60);
    expect(termRangeLabel()).toBe("January 5 – May 25, 2027");
  });
});
