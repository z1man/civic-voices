import { describe, expect, it } from "vitest";
import { clubDateTime } from "@/lib/time";
import {
  addDays,
  canOpenCheckIn,
  canRecordAttendance,
  codeFromParam,
  countdownLabel,
  csvCell,
  formatCountdownClock,
  formatCountdownWords,
  formatTimeRange,
  groupByMonth,
  isCheckInOpen,
  isDateKey,
  isPerfectMonth,
  meetingPhase,
  normalizeCheckInCode,
  parseAdminView,
  toCsv,
} from "../service";
import { checkInSchema, meetingDetailsSchema, specialMeetingSchema } from "../validation";

const at = (date: string, time: string) => clubDateTime(date, time);
const meeting = (date = "2027-01-05", status: "scheduled" | "cancelled" = "scheduled") => ({
  date,
  status,
  startsAt: at(date, "16:20"),
  endsAt: at(date, "17:20"),
});

describe("dates", () => {
  it("accepts only real YYYY-MM-DD dates", () => {
    expect(isDateKey("2027-01-05")).toBe(true);
    expect(isDateKey("2028-02-29")).toBe(true);
    expect(isDateKey("2027-02-29")).toBe(false);
    expect(isDateKey("2027-1-5")).toBe(false);
    expect(isDateKey("check-in")).toBe(false);
    expect(isDateKey(undefined)).toBe(false);
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
  });

  it("formats times in club time, sharing the meridiem when it can", () => {
    expect(formatTimeRange(at("2027-01-05", "16:20"), at("2027-01-05", "17:20"))).toBe("4:20–5:20 PM");
    expect(formatTimeRange(at("2027-01-05", "11:30"), at("2027-01-05", "13:00"))).toBe("11:30 AM–1:00 PM");
  });

  it("groups by month in order", () => {
    const groups = groupByMonth([{ date: "2027-01-26" }, { date: "2027-02-02" }, { date: "2027-02-09" }]);
    expect(groups.map((group) => [group.label, group.items.length])).toEqual([
      ["January 2027", 1],
      ["February 2027", 2],
    ]);
  });
});

describe("phases and windows (club time)", () => {
  it("knows upcoming, today, live, ended and cancelled", () => {
    const m = meeting();
    expect(meetingPhase(m, at("2027-01-04", "18:00"))).toBe("upcoming");
    expect(meetingPhase(m, at("2027-01-05", "09:00"))).toBe("today");
    expect(meetingPhase(m, at("2027-01-05", "16:30"))).toBe("live");
    expect(meetingPhase(m, at("2027-01-05", "17:20"))).toBe("ended");
    expect(meetingPhase(meeting("2027-01-05", "cancelled"), at("2027-01-05", "16:30"))).toBe("cancelled");
    // 11:30 PM Pacific on Jan 4 is already Jan 5 in UTC — still "upcoming" in club time.
    expect(meetingPhase(m, new Date("2027-01-05T07:30:00Z"))).toBe("upcoming");
  });

  it("labels the countdown", () => {
    const m = meeting();
    expect(countdownLabel(m, at("2027-01-04", "12:00"))).toBe("Tomorrow");
    expect(countdownLabel(m, at("2027-01-05", "12:00"))).toBe("Today at 4:20 PM");
    expect(countdownLabel(m, at("2026-12-06", "12:00"))).toBe("In about 4 weeks");
    expect(countdownLabel(m, at("2026-12-30", "12:00"))).toBe("In 6 days");
  });

  it("opens check-in only on the meeting's club day and only while the window lasts", () => {
    const m = meeting();
    expect(canOpenCheckIn(m, at("2027-01-04", "23:59"))).toBe(false);
    expect(canOpenCheckIn(m, at("2027-01-05", "08:00"))).toBe(true);
    expect(canOpenCheckIn(meeting("2027-01-05", "cancelled"), at("2027-01-05", "16:00"))).toBe(false);
    expect(canRecordAttendance(m, at("2027-01-04", "16:00"))).toBe(false);
    expect(canRecordAttendance(m, at("2027-01-12", "16:00"))).toBe(true);

    const window = { status: "scheduled" as const, checkInOpenedAt: at("2027-01-05", "16:20"), checkInClosesAt: at("2027-01-05", "16:35") };
    expect(isCheckInOpen(window, at("2027-01-05", "16:19"))).toBe(false);
    expect(isCheckInOpen(window, at("2027-01-05", "16:20"))).toBe(true);
    expect(isCheckInOpen(window, at("2027-01-05", "16:35"))).toBe(false);
    expect(isCheckInOpen({ ...window, status: "cancelled" }, at("2027-01-05", "16:25"))).toBe(false);
    expect(isCheckInOpen({ ...window, checkInOpenedAt: null, checkInClosesAt: null }, at("2027-01-05", "16:25"))).toBe(false);
  });

  it("formats live countdowns", () => {
    expect(formatCountdownWords(((29 * 24 + 5) * 60 + 3) * 60_000)).toBe("29 days, 5 hours");
    expect(formatCountdownWords((3 * 60 + 12) * 60_000)).toBe("3 hours, 12 minutes");
    expect(formatCountdownWords(60_000)).toBe("1 minute");
    expect(formatCountdownWords(20_000)).toBe("less than a minute");
    expect(formatCountdownClock(12 * 60_000 + 5_000)).toBe("12:05");
    expect(formatCountdownClock((62 * 60 + 5) * 1000)).toBe("1:02:05");
    expect(formatCountdownClock(-5)).toBe("0:00");
  });
});

describe("codes", () => {
  it("normalizes what members type and validates the alphabet", () => {
    expect(normalizeCheckInCode(" k7q-2m9 ")).toBe("K7Q2M9");
    expect(checkInSchema.safeParse({ code: "k7q 2m9" }).data?.code).toBe("K7Q2M9");
    expect(checkInSchema.safeParse({ code: "K7Q2M" }).success).toBe(false);
    // 0, 1, I, L and O are never used in codes.
    expect(checkInSchema.safeParse({ code: "K7Q2M0" }).success).toBe(false);
    expect(checkInSchema.safeParse({ code: "KIQ2M9" }).success).toBe(false);
  });

  it("only prefills a safe code from the QR link", () => {
    expect(codeFromParam("k7q2m9")).toBe("K7Q2M9");
    expect(codeFromParam(["abc234", "zzz"])).toBe("ABC234");
    expect(codeFromParam("<script>")).toBe("SCRPT");
    expect(codeFromParam("x".repeat(80))).toBe("");
    expect(codeFromParam(undefined)).toBe("");
  });
});

describe("validation", () => {
  it("requires the end after the start and keeps meetings under six hours", () => {
    const base = { date: "2027-02-11", title: "Guest workshop", location: "Library", startTime: "16:20", endTime: "17:20" };
    expect(specialMeetingSchema.safeParse(base).success).toBe(true);
    expect(specialMeetingSchema.safeParse({ ...base, endTime: "16:00" }).error?.issues[0]?.path).toEqual(["endTime"]);
    expect(specialMeetingSchema.safeParse({ ...base, startTime: "08:00", endTime: "15:00" }).success).toBe(false);
    expect(specialMeetingSchema.safeParse({ ...base, date: "2027-02-30" }).success).toBe(false);
    expect(specialMeetingSchema.safeParse({ ...base, notify: "on" }).data?.notify).toBe(true);
    expect(meetingDetailsSchema.safeParse({ ...base, meetingId: "not-a-uuid" }).success).toBe(false);
  });
});

describe("perfect month", () => {
  it("needs every held meeting of the month and at least two of them", () => {
    expect(isPerfectMonth(["a", "b", "c"], ["a", "b", "c"])).toBe(true);
    expect(isPerfectMonth(["a", "b", "c"], ["a", "c"])).toBe(false);
    expect(isPerfectMonth(["a"], ["a"])).toBe(false);
    expect(isPerfectMonth([], [])).toBe(false);
  });
});

describe("CSV", () => {
  it("quotes cells and neutralizes spreadsheet formulas", () => {
    expect(csvCell("Maya R.")).toBe("Maya R.");
    expect(csvCell('Say "hi", please')).toBe('"Say ""hi"", please"');
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("@member")).toBe("'@member");
    expect(csvCell(null)).toBe("");
    expect(toCsv([["a", "b"], ["c", 1]])).toBe("a,b\r\nc,1\r\n");
  });

  it("parses the staff view param", () => {
    expect(parseAdminView("past")).toBe("past");
    expect(parseAdminView(["all"])).toBe("all");
    expect(parseAdminView("bogus")).toBe("upcoming");
  });
});
