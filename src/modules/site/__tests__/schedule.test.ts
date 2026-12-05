import { describe, expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { getMeetingSchedule, getNextMeeting, meetingMinutes, termRangeLabel } from "../schedule";

// Club time is America/Los_Angeles: PST = UTC-8 (Jan–Mar 13), PDT = UTC-7 (from Mar 14, 2027).
const pst = (local: string) => new Date(`${local}-08:00`);
const pdt = (local: string) => new Date(`${local}-07:00`);

describe("getMeetingSchedule", () => {
  it("lists the spring term by month with every meeting still ahead before the term", () => {
    const schedule = getMeetingSchedule(pst("2026-12-04T12:00:00"));
    expect(schedule.total).toBe(21);
    expect(schedule.months.map((m) => [m.label, m.meetings.length])).toEqual([
      ["January", 4],
      ["February", 4],
      ["March", 5],
      ["April", 4],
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
    const schedule = getMeetingSchedule(pst("2026-12-04T12:00:00"), { ...CLUB.schedule, excludedDates: ["2027-03-23"] });
    expect(schedule.total).toBe(20);
    expect(schedule.months.find((m) => m.key === "2027-03")?.meetings.map((m) => m.date)).not.toContain("2027-03-23");
    expect(schedule.meetings.at(-1)?.number).toBe(20);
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
  });
});

describe("schedule labels", () => {
  it("derives meeting length and term range from the config", () => {
    expect(meetingMinutes()).toBe(60);
    expect(termRangeLabel()).toBe("January 5 – May 25, 2027");
  });
});
