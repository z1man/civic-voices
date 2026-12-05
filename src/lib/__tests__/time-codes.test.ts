import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, INVITE_CODE_PATTERN, inviteCode, normalizeInviteCode, numericPin, shortCode } from "@/lib/codes";
import { clubDateTime, clubDayKey, clubDayStart, clubWeekKey, formatClub, nextMeetingFrom, weeksBetween } from "@/lib/time";

describe("club time", () => {
  it("uses the club's day boundaries, not UTC", () => {
    // 07:30 UTC on Jan 6 is still Jan 5 in Bellevue (UTC-8).
    expect(clubDayKey(new Date("2027-01-06T07:30:00Z"))).toBe("2027-01-05");
    expect(clubDayKey(new Date("2027-01-06T08:30:00Z"))).toBe("2027-01-06");
  });

  it("finds the start of the club day across daylight-saving changes", () => {
    expect(clubDayStart(new Date("2027-01-05T20:00:00Z")).toISOString()).toBe("2027-01-05T08:00:00.000Z");
    expect(clubDayStart(new Date("2027-07-05T20:00:00Z")).toISOString()).toBe("2027-07-05T07:00:00.000Z");
  });

  it("builds ISO week keys and counts weeks between them (including across years)", () => {
    expect(clubWeekKey(new Date("2027-01-05T20:00:00Z"))).toBe("2027-W01");
    expect(weeksBetween("2027-W01", "2027-W03")).toBe(2);
    expect(weeksBetween("2026-W53", "2027-W01")).toBe(1);
    expect(weeksBetween("2027-W05", "2027-W05")).toBe(0);
    expect(Number.isNaN(weeksBetween("nope", "2027-W01"))).toBe(true);
  });

  it("formats in the club zone", () => {
    expect(formatClub(new Date("2027-01-06T00:20:00Z"), "yyyy-MM-dd h:mm a")).toBe("2027-01-05 4:20 PM");
  });

  it("converts club wall-clock times to instants", () => {
    expect(clubDateTime("2027-01-05", "16:20").toISOString()).toBe("2027-01-06T00:20:00.000Z");
    expect(clubDateTime("2027-05-25", "16:20").toISOString()).toBe("2027-05-25T23:20:00.000Z");
  });

  it("picks the next (or in-progress) meeting", () => {
    const dates = ["2027-01-12", "2027-01-05", "2027-01-19"];
    expect(nextMeetingFrom(dates, new Date("2027-01-01T00:00:00Z"))?.date).toBe("2027-01-05");
    // During the Jan 5 meeting (4:20–5:20 PM PT) it is still "next".
    expect(nextMeetingFrom(dates, new Date("2027-01-06T00:30:00Z"))?.date).toBe("2027-01-05");
    expect(nextMeetingFrom(dates, new Date("2027-01-06T01:30:00Z"))?.date).toBe("2027-01-12");
    expect(nextMeetingFrom(dates, new Date("2027-02-01T00:00:00Z"))).toBeNull();
  });
});

describe("codes", () => {
  it("creates readable invite codes without look-alike characters", () => {
    for (let i = 0; i < 50; i++) {
      const code = inviteCode();
      expect(code).toMatch(INVITE_CODE_PATTERN);
      expect(code.slice(6)).not.toMatch(/[01ILO]/);
    }
  });

  it("normalizes what people type", () => {
    expect(normalizeInviteCode(" civic 7kq2 m9xp ")).toBe("CIVIC-7KQ2-M9XP");
    expect(normalizeInviteCode("civic-7kq2-m9xp")).toBe("CIVIC-7KQ2-M9XP");
    expect(normalizeInviteCode("CIVIC7KQ2M9XP")).toBe("CIVIC-7KQ2-M9XP");
    expect(normalizeInviteCode("hello")).toBe("HELLO");
  });

  it("creates short codes and numeric PINs of the requested length", () => {
    expect(shortCode(8)).toHaveLength(8);
    expect([...shortCode(40)].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(numericPin()).toMatch(/^\d{6}$/);
    expect(numericPin(4)).toMatch(/^\d{4}$/);
  });
});
