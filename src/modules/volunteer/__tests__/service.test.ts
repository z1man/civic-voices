import { describe, expect, it } from "vitest";
import {
  addDays, ageFit, ageSummary, formatHours, formatVerified, groupServiceRecord, hostLabel, hoursAsDuration, hoursLabel, isOpportunityId,
  isQuarterHour, isSafeWebUrl, isSchoolYearKey, isValidDay, needsAdultAt, nextHourBadge, parseAge, parseCategory, rewardForHours,
  schoolYearOf, schoolYearRange, servedOnError, slugify,
} from "../service";
import { logInputSchema, opportunityInputSchema, reviewInputSchema } from "../validation";

describe("hours", () => {
  it("accepts quarter hours only", () => {
    expect([0.25, 0.5, 1, 1.75, 12].every(isQuarterHour)).toBe(true);
    expect([0.1, 0.3, 1.33, Number.NaN].some(isQuarterHour)).toBe(false);
  });

  it("formats hours for people", () => {
    expect(hoursLabel(1)).toBe("1 hour");
    expect(hoursLabel(2.5)).toBe("2.5 hours");
    expect(formatHours(1204.75)).toBe("1,204.75");
    expect(formatHours(0.1 + 0.2)).toBe("0.3");
    expect(hoursAsDuration(1.25)).toBe("1 h 15 min");
    expect(hoursAsDuration(0.75)).toBe("45 min");
    expect(hoursAsDuration(3)).toBe("3 h");
  });

  it("multiplies the per-hour reward by the hours and rounds", () => {
    const perHour = { xp: 10, coins: 5 };
    expect(rewardForHours(1, perHour)).toEqual({ xp: 10, coins: 5 });
    expect(rewardForHours(2.5, perHour)).toEqual({ xp: 25, coins: 13 });
    expect(rewardForHours(0.25, perHour)).toEqual({ xp: 3, coins: 1 });
    expect(rewardForHours(12, perHour)).toEqual({ xp: 120, coins: 60 });
  });

  it("points at the next hours badge", () => {
    expect(nextHourBadge(0)).toMatchObject({ badgeId: "volunteer-5", remaining: 5, progress: 0 });
    expect(nextHourBadge(3.5)).toMatchObject({ badgeId: "volunteer-5", remaining: 1.5 });
    expect(nextHourBadge(5)).toMatchObject({ badgeId: "volunteer-20", remaining: 15, progress: 0.25 });
    expect(nextHourBadge(20)).toBeNull();
  });
});

describe("dates", () => {
  it("validates calendar days", () => {
    expect(isValidDay("2026-12-05")).toBe(true);
    expect(isValidDay("2027-02-29")).toBe(false);
    expect(isValidDay("2026-13-01")).toBe(false);
    expect(isValidDay("12/05/2026")).toBe(false);
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("rejects future dates and service older than a year", () => {
    const today = "2026-12-06";
    expect(servedOnError("2026-12-06", today)).toBeNull();
    expect(servedOnError("2025-12-06", today)).toBeNull();
    expect(servedOnError("2026-12-07", today)).toMatch(/future/);
    expect(servedOnError("2025-12-05", today)).toMatch(/past year/);
    expect(servedOnError("2026-02-30", today)).toMatch(/Choose the date/);
  });

  it("groups days into Aug–Jul school years", () => {
    expect(schoolYearOf("2026-12-05")).toBe("2026-27");
    expect(schoolYearOf("2027-07-31")).toBe("2026-27");
    expect(schoolYearOf("2027-08-01")).toBe("2027-28");
    expect(schoolYearOf("2099-09-01")).toBe("2099-00");
    expect(schoolYearRange("2026-27")).toEqual({ from: "2026-08-01", to: "2027-07-31" });
    expect(isSchoolYearKey("2026-27")).toBe(true);
    expect(isSchoolYearKey("2026-28")).toBe(false);
  });
});

describe("listings", () => {
  const listing = (minAge: number | null, maxAge: number | null = null, withAdultUnder: number | null = null) => ({ minAge, maxAge, withAdultUnder });

  it("matches ages and keeps unposted requirements separate", () => {
    expect(ageFit(listing(14, 16), 13)).toBe("no");
    expect(ageFit(listing(14, 16), 14)).toBe("yes");
    expect(ageFit(listing(14, 16), 17)).toBe("no");
    expect(ageFit(listing(0, null, 14), 11)).toBe("yes");
    expect(ageFit(listing(null), 12)).toBe("unknown");
    expect(needsAdultAt(listing(10, null, 14), 13)).toBe(true);
    expect(needsAdultAt(listing(10, null, 14), 14)).toBe(false);
  });

  it("summarizes structured ages", () => {
    expect(ageSummary(listing(12, 18))).toBe("Ages 12–18");
    expect(ageSummary(listing(16))).toBe("Ages 16+");
    expect(ageSummary(listing(0, null, 14))).toBe("All ages · under 14 with an adult");
    expect(ageSummary(listing(null))).toBeNull();
  });

  it("parses filters defensively", () => {
    expect(parseAge("13")).toBe(13);
    expect(parseAge("9")).toBeNull();
    expect(parseAge(["13"])).toBeNull();
    expect(parseCategory("civic")).toBe("civic");
    expect(parseCategory("sports")).toBeNull();
  });

  it("makes safe listing ids and links", () => {
    expect(slugify("Hopelink · Food market volunteer")).toBe("hopelink-food-market-volunteer");
    expect(slugify("Parks & Rec: Café crew!")).toBe("parks-and-rec-cafe-crew");
    expect(slugify("Hours")).toBe("opportunity-hours");
    expect(isOpportunityId("kcls-study-zone")).toBe(true);
    expect(isOpportunityId("summary")).toBe(false);
    expect(isOpportunityId("../admin")).toBe(false);
    expect(formatVerified("2026-12")).toBe("Dec 2026");
    expect(hostLabel("https://www.hopelink.org/ways-to-help/volunteer/")).toBe("hopelink.org");
    expect(isSafeWebUrl("https://kcls.org/studyzone/")).toBe(true);
    expect(isSafeWebUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeWebUrl("https://user:pass@example.org/")).toBe(false);
    expect(isSafeWebUrl("https://localhost/")).toBe(false);
  });
});

describe("service record", () => {
  it("groups approved entries by organization, case-insensitively", () => {
    const record = groupServiceRecord([
      { id: "c", organization: "hopelink ", activity: "Stocked shelves", servedOn: "2026-11-20", hours: 2 },
      { id: "a", organization: "Hopelink", activity: "Sorted food", servedOn: "2026-10-02", hours: 1.5 },
      { id: "b", organization: "KidsQuest  Children's Museum", activity: "Science table", servedOn: "2026-10-10", hours: 3 },
    ]);
    expect(record.totalHours).toBe(6.5);
    expect(record.count).toBe(3);
    expect(record.firstDay).toBe("2026-10-02");
    expect(record.lastDay).toBe("2026-11-20");
    expect(record.groups.map((group) => [group.organization, group.hours, group.entries.map((entry) => entry.id)])).toEqual([
      ["hopelink", 3.5, ["a", "c"]],
      ["KidsQuest Children's Museum", 3, ["b"]],
    ]);
  });
});

describe("validation", () => {
  const base = { activity: "Sorted donated food", servedOn: "2026-12-01", hours: "2.5" };

  it("needs a listing or a typed organization", () => {
    expect(logInputSchema.safeParse({ ...base, opportunityId: "hopelink-food-markets" }).data).toMatchObject({
      opportunityId: "hopelink-food-markets",
      organization: "",
      hours: 2.5,
    });
    expect(logInputSchema.safeParse({ ...base, opportunityId: "other", organization: "  Eastside  Animal Rescue " }).data).toMatchObject({
      opportunityId: null,
      organization: "Eastside Animal Rescue",
    });
    const unchosen = logInputSchema.safeParse({ ...base, opportunityId: "" });
    expect(unchosen.error?.issues[0]).toMatchObject({ path: ["opportunityId"] });
    const unnamed = logInputSchema.safeParse({ ...base, opportunityId: "other", organization: "" });
    expect(unnamed.error?.issues[0]).toMatchObject({ path: ["organization"] });
  });

  it("enforces the hour limits", () => {
    const parse = (hours: string) => logInputSchema.safeParse({ ...base, opportunityId: "other", organization: "Hopelink", hours });
    expect(parse("12").success).toBe(true);
    expect(parse("12.25").success).toBe(false);
    expect(parse("0").success).toBe(false);
    expect(parse("1.3").success).toBe(false);
    expect(parse("").error?.issues[0]?.message).toBe("Enter how many hours you served.");
  });

  it("requires a note to send hours back", () => {
    const id = crypto.randomUUID();
    expect(reviewInputSchema.safeParse({ id, decision: "approve" }).success).toBe(true);
    expect(reviewInputSchema.safeParse({ id, decision: "reject", note: " " }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ id, decision: "reject", note: "Please add the organization." }).success).toBe(true);
  });

  it("validates staff listings", () => {
    const listing = {
      org: "Eastside Animal Rescue",
      title: "Weekend kennel helper",
      description: "Help walk dogs and clean kennels on weekend mornings.",
      category: "community",
      ageRequirement: "14 and older",
      minAge: "14",
      maxAge: "",
      withAdultUnder: "",
      location: "Bellevue, WA",
      url: "https://example.org/volunteer",
      verifiedAt: "2026-12",
    };
    expect(opportunityInputSchema.safeParse(listing).data).toMatchObject({ minAge: 14, maxAge: null, withAdultUnder: null, notes: "" });
    expect(opportunityInputSchema.safeParse({ ...listing, minAge: "16", maxAge: "12" }).success).toBe(false);
    expect(opportunityInputSchema.safeParse({ ...listing, url: "ftp://example.org" }).success).toBe(false);
    expect(opportunityInputSchema.safeParse({ ...listing, category: "sports" }).success).toBe(false);
  });
});
