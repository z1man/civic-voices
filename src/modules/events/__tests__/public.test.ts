import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { ledger } from "@/db/schema";
import { parseSearchQuery } from "@/lib/search/types";
import { clubDateTime } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { eventAttributes, eventCalendarResponse, getMemberCalendarEntry } from "../calendar";
import { calendarSource } from "../calendar-source";
import { signUp } from "../mutations";
import { getPublicCalendarEntry, getPublicEvent, getPublicEventsPage, listEventCalendarEntries, listPublicEventPaths, listPublicEvents } from "../public";
import { eventsAttendance, eventsEvents, eventsIdeas, eventsIdeaVotes, eventsRegistrations, eventsRoles, eventsRoleSignups } from "../schema";
import { searchSources } from "../search";
import { seedEvents } from "../seed";

const t = setupTestDb();
const at = clubDateTime;
const NOW = at("2027-01-11", "12:00");

/** Everything the public must never see, in one event. */
const SECRETS = {
  onlineUrl: "https://meet.example.org/secret-room",
  code: "K7Q2M9",
  cancelReason: "The advisor is ill.",
  recap: "Maya told a great story.",
  location: "Room 204",
};

async function addEvent(slug: string, overrides: Partial<typeof eventsEvents.$inferInsert> = {}) {
  const [row] = await t.db
    .insert(eventsEvents)
    .values({
      slug,
      title: `Event ${slug}`,
      summary: "A public evening.",
      status: "published",
      audience: "public",
      startsAt: at("2027-01-23", "10:00"),
      endsAt: at("2027-01-23", "12:00"),
      ...SECRETS,
      cancelReason: null,
      ...overrides,
    })
    .returning();
  return row;
}

describe("the public website", () => {
  it("only knows events the advisor made public", async () => {
    await addEvent("open-house");
    await addEvent("members-social", { audience: "members" });
    await addEvent("secret-draft", { status: "draft" });
    await addEvent("called-off", {
      status: "cancelled",
      cancelReason: SECRETS.cancelReason,
      startsAt: at("2027-01-22", "10:00"),
      endsAt: at("2027-01-22", "12:00"),
    });
    await addEvent("last-year", { startsAt: at("2026-05-02", "10:00"), endsAt: at("2026-05-02", "12:00") });

    expect((await listPublicEvents({ now: NOW })).map((event) => event.slug)).toEqual(["open-house"]);
    expect((await listPublicEventPaths()).map((entry) => entry.path)).toEqual(["/events/open-house", "/events/last-year"]);
    expect(await getPublicEvent("members-social")).toBeNull();
    expect(await getPublicEvent("secret-draft")).toBeNull();
    expect(await getPublicEvent("../admin")).toBeNull();
    // Someone with the link learns that it's off, but not why.
    expect(await getPublicEvent("called-off")).toMatchObject({ status: "cancelled", signUps: "closed" });
    const page = await getPublicEventsPage(NOW);
    expect(page.upcoming.map((event) => [event.slug, event.status])).toEqual([
      ["called-off", "cancelled"],
      ["open-house", "scheduled"],
    ]);
    expect(page.past.map((event) => event.slug)).toEqual(["last-year"]);
  });

  it("shows spots left, but never people, helpers, codes, reasons, recaps, the online room, or a private place", async () => {
    const event = await addEvent("open-house", { capacity: 3, checkInOpenedAt: at("2027-01-23", "10:00"), checkInClosesAt: at("2027-01-23", "10:15") });
    const maya = await createTestUser(t.db, { displayName: "Maya R.", username: "maya_r" });
    await signUp(maya, { eventId: event.id }, { now: NOW });
    const [role] = await t.db.insert(eventsRoles).values({ eventId: event.id, title: "Welcome desk" }).returning();
    await t.db.insert(eventsRoleSignups).values({ roleId: role.id, userId: maya.id });
    await addEvent("called-off", { status: "cancelled", cancelReason: SECRETS.cancelReason });

    const [listed] = await listPublicEvents({ now: NOW, limit: 1 });
    expect(listed).toMatchObject({ slug: "open-house", location: null, format: "hybrid", spotsLeft: 2, signUps: "open" });
    expect(listed).not.toHaveProperty("id");

    const everything = JSON.stringify([
      await listPublicEvents({ now: NOW }),
      await getPublicEventsPage(NOW),
      await getPublicEvent("open-house"),
      await getPublicEvent("called-off"),
      await listEventCalendarEntries(),
      eventAttributes(await listEventCalendarEntries(), "https://civic.example"),
    ]);
    for (const secret of [...Object.values(SECRETS), "maya_r", "Maya", "Welcome desk"]) expect(everything).not.toContain(secret);
    expect(everything).not.toMatch(/registered|waiting|attended|onlineUrl/);
  });

  it("shows the place only when staff chose to", async () => {
    await addEvent("open-house", { locationPublic: true });
    expect(await getPublicEvent("open-house")).toMatchObject({ location: "Room 204" });
    expect(await getPublicCalendarEntry("open-house")).toMatchObject({ location: "Room 204", online: true });
  });
});

describe("calendar files", () => {
  it("keep one identity for public and member downloads and never contain the online room", async () => {
    const event = await addEvent("open-house");
    const members = await addEvent("members-social", { audience: "members" });
    expect(await getPublicCalendarEntry("members-social")).toBeNull();
    expect(await getMemberCalendarEntry("secret-draft")).toBeNull();

    const forMembers = await getMemberCalendarEntry("open-house");
    const forPublic = await getPublicCalendarEntry("open-house");
    expect(forMembers).toMatchObject({ location: "Room 204", path: "/hub/events/open-house" });
    expect(forPublic).toMatchObject({ location: null, path: "/events/open-house", uid: forMembers?.uid });

    const response = eventCalendarResponse(forMembers!, { site: "https://civic.example", cache: "private" });
    const file = await response.text();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Disposition")).toContain("civic-voices-open-house.ics");
    expect(file).toContain(`UID:civic-voices-event-${event.id}@civicvoices`);
    expect(file).toContain("LOCATION:Room 204");
    expect(file).not.toContain("secret-room");

    const member = await createTestUser(t.db);
    await signUp(member, { eventId: members.id }, { now: NOW });
    const items = await calendarSource.list(member, { from: at("2027-01-01", "00:00"), to: at("2027-02-01", "00:00") });
    expect(items.map((item) => [item.href, item.badge])).toEqual(
      expect.arrayContaining([
        ["/hub/events/open-house", null],
        ["/hub/events/members-social", "Signed up"],
      ]),
    );
    expect(JSON.stringify(items)).not.toContain("secret-room");
    expect(await calendarSource.list(member, { from: at("2027-02-01", "00:00"), to: at("2027-03-01", "00:00") })).toEqual([]);
  });

  it("marks cancelled events as cancelled", async () => {
    await addEvent("called-off", { status: "cancelled", cancelReason: SECRETS.cancelReason });
    const [entry] = eventAttributes(await listEventCalendarEntries(), "");
    expect(entry).toMatchObject({ status: "CANCELLED", title: "Cancelled: Civic Voices: Event called-off" });
  });
});

describe("site search", () => {
  it("finds published events and leaves out drafts and the online room", async () => {
    await addEvent("open-house", { title: "Open house", description: "Bring a friend and a question." });
    await addEvent("secret-draft", { title: "Open house draft", status: "draft" });
    const member = await createTestUser(t.db);
    const find = (q: string) => searchSources[0].search(member, parseSearchQuery(q)!, 10);
    const results = await find("open house");
    expect(results.map((result) => result.href)).toEqual(["/hub/events/open-house"]);
    expect(await find("secret-room")).toEqual([]);
  });
});

describe("seed", () => {
  const ctx = async (env: "development" | "production") => {
    const [admin, member, leader, alumni] = await Promise.all([
      createTestUser(t.db, { role: "admin" }),
      createTestUser(t.db),
      createTestUser(t.db, { role: "leader" }),
      createTestUser(t.db, { role: "alumni" }),
    ]);
    return { db: t.db, env, adminId: admin.id, demo: { memberId: member.id, leaderId: leader.id, alumniId: alumni.id }, log: () => {} };
  };
  const counts = async () =>
    Promise.all([eventsEvents, eventsRoles, eventsRoleSignups, eventsRegistrations, eventsAttendance, eventsIdeas, eventsIdeaVotes].map((table) => t.db.$count(table)));

  it("adds nothing in production", async () => {
    await seedEvents(await ctx("production"), NOW);
    expect(await counts()).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("adds the demo once, without rewards, and only moves an untouched workshop that is over", async () => {
    const context = await ctx("development");
    await seedEvents(context, NOW);
    const first = await counts();
    await seedEvents(context, NOW);
    expect(await counts()).toEqual(first);
    expect(first).toEqual([2, 2, 1, 4, 2, 1, 2]);
    expect(await t.db.select().from(ledger)).toHaveLength(0);

    const [workshop] = await listPublicEvents({ now: NOW });
    expect(workshop).toMatchObject({ spotsLeft: 10, location: null, signUps: "open" });
    const later = at("2027-03-01", "12:00");
    await seedEvents(context, later);
    expect((await listPublicEvents({ now: later })).map((event) => event.slug)).toEqual([workshop.slug]);
    await t.db.update(eventsEvents).set({ editedBy: context.adminId }).where(eq(eventsEvents.slug, workshop.slug));
    const muchLater = at("2027-06-01", "12:00");
    await seedEvents(context, muchLater);
    expect(await listPublicEvents({ now: muchLater })).toEqual([]);
  });
});
