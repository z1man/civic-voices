import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, ledger, notifications, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { getStats } from "@/lib/economy";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { loadOpportunityContent } from "../content";
import { createLog, deleteLog, LOG_CHANGED, reviewLog, saveOpportunity, setOpportunityActive, updateLog } from "../mutations";
import {
  getClubImpact, getOpportunity, getReviewCounts, getServiceRecord, getVolunteerSummary, listLogsForReview, listMyLogs, listOpportunities,
  listOpportunitiesForStaff,
} from "../queries";
import { volunteerLogs, volunteerOpportunities } from "../schema";
import { seed, syncOpportunities } from "../seed";

const t = setupTestDb();

/** Sunday, Dec 6, 2026, noon in Bellevue. */
const NOW = new Date("2026-12-06T20:00:00Z");
const clock = { now: NOW };
const CONTENT = loadOpportunityContent();

function entry(changes: Record<string, unknown> = {}) {
  return { opportunityId: "other", organization: "Hopelink", activity: "Sorted donated food", servedOn: "2026-12-05", hours: 2, reflection: "", ...changes };
}

function logHours(member: SessionUser, changes: Record<string, unknown> = {}) {
  return createLog(member, entry(changes), clock);
}

async function notificationsFor(userId: string, type?: string) {
  const rows = await t.db.select().from(notifications).where(eq(notifications.userId, userId));
  return type ? rows.filter((row) => row.type === type) : rows;
}

async function volunteerLedger(userId: string) {
  return t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, "volunteer_hours")));
}

const listing = {
  org: "Eastside Animal Rescue",
  title: "Weekend kennel helper",
  description: "Help walk dogs and clean kennels on weekend mornings with the shelter team.",
  category: "community",
  ageRequirement: "14 and older",
  minAge: "14",
  maxAge: "",
  withAdultUnder: "",
  location: "Bellevue, WA",
  url: "https://example.org/volunteer",
  verifiedAt: "2026-12",
  notes: "",
};

describe("listings", () => {
  it("seeds the verified listings once and never overwrites staff changes", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    expect(CONTENT).toHaveLength(18);
    expect(await syncOpportunities(t.db, CONTENT, NOW)).toEqual({ added: 18, updated: 0, archived: 0 });
    expect(await syncOpportunities(t.db, CONTENT, NOW)).toEqual({ added: 0, updated: 0, archived: 0 });

    const edited = CONTENT.find((item) => item.id === "kcls-study-zone")!;
    await saveOpportunity(admin, { ...edited, minAge: 15, maxAge: null, withAdultUnder: null, title: "Study Zone homework helper" }, clock);
    const reverified = CONTENT.map((item) =>
      item.id === "kcls-study-zone" || item.id === "hopelink-food-markets" ? { ...item, verifiedAt: "2027-05" } : item);
    expect(await syncOpportunities(t.db, reverified, NOW)).toEqual({ added: 0, updated: 1, archived: 0 });
    const rows = await t.db.select().from(volunteerOpportunities);
    const byId = new Map(rows.map((row) => [row.id, row]));
    expect(byId.get("kcls-study-zone")).toMatchObject({ title: "Study Zone homework helper", verifiedAt: "2026-12", source: "content" });
    expect(byId.get("hopelink-food-markets")).toMatchObject({ verifiedAt: "2027-05", active: true });

    const withoutStreamTeam = reverified.filter((item) => item.id !== "bellevue-stream-team");
    expect(await syncOpportunities(t.db, withoutStreamTeam, NOW)).toEqual({ added: 0, updated: 0, archived: 1 });
    const member = await createTestUser(t.db);
    expect(await getOpportunity(member, "bellevue-stream-team")).toBeNull();
    expect(await getOpportunity(admin, "bellevue-stream-team")).toMatchObject({ active: false });
    expect((await listOpportunities()).items.map((item) => item.id)).not.toContain("bellevue-stream-team");
    expect(await syncOpportunities(t.db, reverified, NOW)).toEqual({ added: 0, updated: 1, archived: 0 });
    expect(await getOpportunity(member, "bellevue-stream-team")).toMatchObject({ active: true });
  });

  it("filters by category and by age, keeping unposted ages in a separate group", async () => {
    await syncOpportunities(t.db, CONTENT, NOW);
    const civic = await listOpportunities({ category: "civic" });
    expect(civic.items.length).toBeGreaterThan(0);
    expect(civic.items.every((item) => item.category === "civic")).toBe(true);

    const thirteen = await listOpportunities({ age: 13 });
    const ids = thirteen.items.map((item) => item.id);
    expect(ids).toContain("bellevue-youth-theatre-volunteers");
    expect(ids).toContain("wta-trail-work-parties");
    expect(ids).not.toContain("hopelink-food-markets");
    expect(ids).not.toContain("wa-legislature-page-program");
    expect(thirteen.checkFirst.map((item) => item.id).sort()).toEqual(["bellevue-stream-team", "kcls-teen-advisory-boards", "overlake-teen-summer-volunteers"]);
    expect(thirteen.categoryCounts.all).toBe(thirteen.total);
    expect((await listOpportunities({ age: 16 })).items.map((item) => item.id)).toContain("hopelink-food-markets");
  });

  it("says whom to ask when the organization doesn't post an age", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const ageOf = async (minAge: number | null) => {
      const { id } = await saveOpportunity(admin, { ...listing, ageRequirement: "", minAge, maxAge: null, withAdultUnder: null }, clock);
      return (await t.db.select().from(volunteerOpportunities).where(eq(volunteerOpportunities.id, id)))[0].ageRequirement;
    };
    expect([await ageOf(null), await ageOf(16)]).toEqual(["Check with organization", "Ages 16+"]);
  });

  it("lets only the advisor add, edit and archive listings, without contact details", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    await expect(saveOpportunity(member, listing)).rejects.toThrow("Only the club advisor");
    await expect(saveOpportunity(leader, listing)).rejects.toThrow("Only the club advisor");
    await expect(saveOpportunity(admin, { ...listing, notes: "Call Dana at 425-555-0123 to sign up." })).rejects.toThrow("Leave out emails, phone numbers");

    const first = await saveOpportunity(admin, listing, clock);
    expect(first).toEqual({ id: "eastside-animal-rescue-weekend-kennel-helper", created: true });
    expect((await saveOpportunity(admin, listing, clock)).id).toBe("eastside-animal-rescue-weekend-kennel-helper-2");
    expect(await getOpportunity(member, first.id)).toMatchObject({ source: "staff", minAge: 14, maxAge: null, active: true });

    await expect(setOpportunityActive(leader, { id: first.id, active: false })).rejects.toThrow("Only the club advisor");
    await setOpportunityActive(admin, { id: first.id, active: false }, clock);
    expect(await getOpportunity(member, first.id)).toBeNull();
    expect((await listOpportunitiesForStaff(admin, { view: "archived" })).items.map((item) => item.id)).toEqual([first.id]);
    await expect(listOpportunitiesForStaff(leader)).rejects.toThrow("Only the club advisor");

    const actions = (await t.db.select().from(auditLog)).map((row) => row.action).sort();
    expect(actions).toEqual(["volunteer.opportunity_archived", "volunteer.opportunity_created", "volunteer.opportunity_created"]);
  });
});

describe("logging hours", () => {
  it("is open to members, leaders, alumni and consent-pending members, but not guests or paused accounts", async () => {
    for (const role of ["member", "leader", "alumni", "admin"] as const) {
      const person = await createTestUser(t.db, { role });
      await expect(logHours(person)).resolves.toMatchObject({ id: expect.any(String) });
    }
    const pending = await createTestUser(t.db, { ageBand: "under13", grade: 6 });
    expect(pending.consentStatus).toBe("pending");
    await expect(logHours(pending)).resolves.toMatchObject({ id: expect.any(String) });
    await expect(logHours(await createTestUser(t.db, { role: "guest" }))).rejects.toThrow("Guest accounts can browse");
    await expect(logHours(await createTestUser(t.db, { banned: true }))).rejects.toThrow("can't log hours right now");
  });

  it("enforces date rules, the 12-hour limits and duplicate checks", async () => {
    const member = await createTestUser(t.db);
    await expect(logHours(member, { servedOn: "2026-12-07" })).rejects.toThrow("future date");
    await expect(logHours(member, { servedOn: "2025-12-05" })).rejects.toThrow("past year");
    await expect(logHours(member, { hours: 12.25 })).rejects.toThrow("up to 12 hours");
    await expect(logHours(member, { hours: 0.3 })).rejects.toThrow("quarter hours");

    await logHours(member, { hours: 8, activity: "Food drive" });
    await expect(logHours(member, { hours: 8, activity: "Food drive" })).rejects.toThrow("already logged this");
    await expect(logHours(member, { hours: 5, activity: "Packing boxes" })).rejects.toThrow("You can add up to 4 hours more");
    const packing = await logHours(member, { hours: 4, activity: "Packing boxes" });
    await expect(logHours(member, { hours: 0.25, activity: "Cleanup" })).rejects.toThrow("the most one day can hold");
    await expect(logHours(member, { servedOn: "2026-12-06", hours: 12 })).resolves.toBeTruthy();

    const admin = await createTestUser(t.db, { role: "admin" });
    await reviewLog(admin, { id: packing.id, decision: "reject", note: "Please split this into the right days." }, clock);
    await expect(logHours(member, { hours: 4, activity: "Cleanup" })).resolves.toBeTruthy();
  });

  it("copies the organization from a listing and refuses archived listings", async () => {
    await syncOpportunities(t.db, CONTENT, NOW);
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    const { id } = await logHours(member, { opportunityId: "kcls-study-zone", organization: "ignored" });
    const [row] = await t.db.select().from(volunteerLogs).where(eq(volunteerLogs.id, id));
    expect(row).toMatchObject({ opportunityId: "kcls-study-zone", organization: "King County Library System", status: "pending" });

    await setOpportunityActive(admin, { id: "kcls-study-zone", active: false }, clock);
    await expect(logHours(member, { opportunityId: "kcls-study-zone", servedOn: "2026-12-01" })).rejects.toThrow("isn't listed anymore");
    await expect(updateLog(member, { id, ...entry({ opportunityId: "kcls-study-zone", hours: 3 }) }, clock)).resolves.toEqual({ id });
  });

  it("tells the advisor about new hours, but not student leaders or the member", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db, { displayName: "Maya R." });
    await logHours(member, { hours: 1.5 });
    const [note] = await notificationsFor(admin.id, "volunteer_new");
    expect(note).toMatchObject({ title: "New service hours to review", body: "Maya R. logged 1.5 hours · Hopelink", href: "/admin/volunteer" });
    expect(await notificationsFor(leader.id)).toHaveLength(0);
    expect(await notificationsFor(member.id)).toHaveLength(0);
    await logHours(admin, { activity: "Chaperoned the food drive" });
    expect(await notificationsFor(admin.id, "volunteer_new")).toHaveLength(1);
  });

  it("flags personal details for the reviewer", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    await logHours(member, { reflection: "Text me at 425-555-0199 if you need more volunteers!" });
    const { items } = await listLogsForReview(admin);
    expect(items[0].flags).toContain("phone");
  });
});

describe("privacy", () => {
  it("keeps logs between the member and the club advisor", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const { id } = await logHours(author, { reflection: "I learned a lot." });

    expect((await listMyLogs(author)).map((log) => log.id)).toEqual([id]);
    expect(await listMyLogs(other)).toEqual([]);
    expect((await getServiceRecord(other)).count).toBe(0);
    await expect(listLogsForReview(leader)).rejects.toThrow("Only the club advisor");
    await expect(getReviewCounts(leader)).rejects.toThrow("Only the club advisor");
    await expect(updateLog(other, { id, ...entry({ hours: 3 }) }, clock)).rejects.toThrow("isn't available");
    await expect(deleteLog(other, id)).rejects.toThrow("isn't available");
    await expect(deleteLog(leader, id)).rejects.toThrow("isn't available");

    const { items } = await listLogsForReview(admin);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id, reflection: "I learned a lot.", member: { id: author.id, username: author.username } });
    expect(items[0].member).not.toHaveProperty("email");
  });

  it("shares only an anonymous club total of approved hours", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const a = await createTestUser(t.db);
    const b = await createTestUser(t.db);
    const first = await logHours(a, { hours: 2 });
    const second = await logHours(b, { hours: 3.5, organization: "hopelink" });
    await logHours(b, { hours: 1, servedOn: "2026-12-04" });
    await reviewLog(admin, { id: first.id, decision: "approve" }, clock);
    await reviewLog(admin, { id: second.id, decision: "approve" }, clock);
    expect(await getClubImpact()).toEqual({ hours: 5.5, organizations: 1, members: 2, entries: 2 });
  });
});

describe("editing entries", () => {
  it("lets members change or delete only entries that are still waiting", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    const { id } = await logHours(member);
    await updateLog(member, { id, ...entry({ hours: 3.25, activity: "Stocked the market shelves" }) }, clock);
    expect((await listMyLogs(member))[0]).toMatchObject({ hours: 3.25, activity: "Stocked the market shelves", status: "pending" });

    await reviewLog(admin, { id, decision: "approve" }, clock);
    await expect(updateLog(member, { id, ...entry({ hours: 4 }) }, clock)).rejects.toThrow("already reviewed");
    await expect(deleteLog(member, id)).rejects.toThrow("stays on your record");

    const second = await logHours(member, { servedOn: "2026-12-01" });
    await deleteLog(member, second.id);
    expect((await listMyLogs(member)).map((log) => log.id)).toEqual([id]);
  });
});

describe("reviewing hours", () => {
  it("rewards XP × hours once, notifies and audits each decision", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Ms. Liu" });
    const member = await createTestUser(t.db);
    const { id } = await logHours(member, { hours: 2.5 });

    const approved = await reviewLog(admin, { id, decision: "approve", note: "Great job!" }, clock);
    expect(approved).toMatchObject({ status: "approved", hours: 2.5, reward: { xp: 25, coins: 13 }, badges: [] });
    expect((await volunteerLedger(member.id)).map((row) => [row.currency, row.amount, row.refType, row.refId]).sort()).toEqual([
      ["coins", 13, "volunteer_log", id],
      ["xp", 25, "volunteer_log", id],
    ]);
    expect((await getStats(member.id)).xp).toBe(25);
    const [mine] = await listMyLogs(member);
    expect(mine).toMatchObject({ status: "approved", reviewNote: "Great job!", reviewerName: "Ms. Liu", reward: { xp: 25, coins: 13 } });
    const [approvedNote] = await notificationsFor(member.id, "volunteer_approved");
    expect(approvedNote).toMatchObject({ title: "2.5 hours of service approved!", href: `/volunteer/hours?log=${id}` });
    expect(approvedNote.body).toContain("+25 XP.");

    await expect(reviewLog(admin, { id, decision: "approve" }, clock)).rejects.toThrow("already approved");
    await reviewLog(admin, { id, decision: "reject", note: "This was a family errand, not service." }, clock);
    expect((await getStats(member.id)).xp).toBe(25);
    expect((await notificationsFor(member.id, "volunteer_rejected"))[0]).toMatchObject({ title: "A change to your approved service hours" });
    const again = await reviewLog(admin, { id, decision: "approve" }, clock);
    expect(again.reward).toEqual({ xp: 0, coins: 0 });
    expect(await volunteerLedger(member.id)).toHaveLength(2);

    const audits = await t.db.select().from(auditLog).where(eq(auditLog.targetId, id));
    expect(audits.map((row) => row.action).sort()).toEqual(["volunteer.log_approved", "volunteer.log_approved", "volunteer.log_rejected"]);
    expect(audits.find((row) => row.action === "volunteer.log_rejected")).toMatchObject({
      actorId: admin.id,
      meta: expect.objectContaining({ username: member.username, from: "approved", note: "This was a family errand, not service." }),
    });
  });

  it("awards the hours badges at 5 and 20 approved hours", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    const approve = async (servedOn: string, hours: number) => {
      const { id } = await logHours(member, { servedOn, hours });
      return reviewLog(admin, { id, decision: "approve" }, clock);
    };
    expect((await approve("2026-12-01", 4.75)).badges).toEqual([]);
    expect((await approve("2026-12-02", 0.25)).badges).toEqual(["volunteer-5"]);
    expect((await approve("2026-12-03", 12)).badges).toEqual([]);
    expect((await approve("2026-12-04", 3)).badges).toEqual(["volunteer-20"]);
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.userId, member.id));
    expect(badges.map((row) => row.badgeId).sort()).toEqual(["volunteer-20", "volunteer-5"]);
    expect(await getVolunteerSummary(member.id)).toMatchObject({ approvedHours: 20, approvedCount: 4, nextBadge: null });
  });

  it("is for the club advisor only, never on their own hours, and needs a note to send hours back", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const otherAdmin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const { id } = await logHours(member);
    await expect(reviewLog(leader, { id, decision: "approve" }, clock)).rejects.toThrow("Only the club advisor");
    await expect(reviewLog(member, { id, decision: "approve" }, clock)).rejects.toThrow("Only the club advisor");
    await expect(reviewLog(admin, { id, decision: "reject" }, clock)).rejects.toThrow("Add a short note");

    const own = await logHours(admin, { activity: "Chaperoned the food drive" });
    await expect(reviewLog(admin, { id: own.id, decision: "approve" }, clock)).rejects.toThrow("Another admin");
    await expect(reviewLog(otherAdmin, { id: own.id, decision: "approve" }, clock)).resolves.toMatchObject({ status: "approved" });

    expect(await getReviewCounts(admin)).toMatchObject({ pending: 1, pendingHours: 2, approved: 1, rejected: 0, all: 2 });
    expect((await listLogsForReview(admin, { view: "pending" })).items.map((log) => [log.id, log.projectedReward])).toEqual([
      [id, { xp: 20, coins: 10 }],
    ]);
  });

  it("won't decide on an entry the member changed after the advisor's page loaded", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    const { id } = await logHours(member, { hours: 1 });
    const [seen] = (await listLogsForReview(admin, { view: "pending" })).items;
    await updateLog(member, { id, ...entry({ hours: 12 }) }, { now: new Date(NOW.getTime() + 60_000) });

    await expect(reviewLog(admin, { id, decision: "approve", version: seen.updatedAt.toISOString() }, clock)).rejects.toThrow(LOG_CHANGED);
    expect(await volunteerLedger(member.id)).toHaveLength(0);
    const [latest] = (await listLogsForReview(admin, { view: "pending" })).items;
    expect(latest.hours).toBe(12);
    await expect(reviewLog(admin, { id, decision: "approve", version: latest.updatedAt.toISOString() }, clock)).resolves.toMatchObject({
      status: "approved",
      hours: 12,
    });
  });
});

describe("service record", () => {
  it("shows only approved hours, grouped by organization and filterable by school year", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Ms. Liu" });
    const member = await createTestUser(t.db);
    const approve = async (changes: Record<string, unknown>) => {
      const { id } = await logHours(member, changes);
      await reviewLog(admin, { id, decision: "approve" }, clock);
    };
    await approve({ servedOn: "2026-06-13", hours: 3, organization: "Washington Trails Association", activity: "Trail work party" });
    await approve({ servedOn: "2026-10-03", hours: 2 });
    await approve({ servedOn: "2026-11-14", hours: 1.5, organization: "hopelink" });
    await logHours(member, { servedOn: "2026-12-01", hours: 4 });

    const all = await getServiceRecord(member);
    expect(all).toMatchObject({ totalHours: 6.5, count: 3, years: ["2026-27", "2025-26"], year: null, reviewers: ["Ms. Liu"] });
    expect(all.groups.map((group) => [group.organization, group.hours])).toEqual([["hopelink", 3.5], ["Washington Trails Association", 3]]);
    const thisYear = await getServiceRecord(member, { year: "2026-27" });
    expect(thisYear).toMatchObject({ totalHours: 3.5, count: 2, year: "2026-27" });
    expect((await getServiceRecord(member, { year: "1999-00" })).year).toBeNull();
  });
});

describe("seed", () => {
  it("adds demo logs for member_demo once in development", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db, { username: "member_demo" });
    const ctx = { db: t.db, env: "development" as const, adminId: admin.id, demo: { memberId: member.id }, log: () => {} };
    await seed(ctx);
    await seed(ctx);
    const logs = await listMyLogs(member);
    expect(logs.map((log) => log.status).sort()).toEqual(["approved", "pending"]);
    expect(logs.find((log) => log.status === "approved")?.reward).toEqual({ xp: 30, coins: 15 });
    expect(await volunteerLedger(member.id)).toHaveLength(2);
    expect((await listOpportunities()).items).toHaveLength(18);
  });
});
