import { and, asc, eq, sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditLog, ledger, notifications, user as userTable, userBadges } from "@/db/schema";
import { banUser, deleteUser, setUserRole, unbanUser } from "@/lib/auth/admin";
import type { SessionUser } from "@/lib/auth/types";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser, type TestUserOptions } from "@/test/factories";
import { cancelSignUp, checkInWithCode, setHelping, signUp } from "../mutations";
import { getEventForMember, listEventsForMember } from "../queries";
import { eventsAttendance, eventsEvents, eventsRegistrations, eventsRoles, eventsRoleSignups } from "../schema";
import { scheduleFields } from "../service";
import {
  assignHelper,
  cancelEvent,
  closeCheckIn,
  createEvent,
  deleteDraft,
  duplicateEvent,
  exportSignUps,
  giveSpot,
  openCheckIn,
  publishEvent,
  removeHelper,
  removeSignUp,
  restoreEvent,
  saveRecap,
  saveRole,
  sendReminder,
  setAttendance,
  updateEvent,
} from "../staff-mutations";
import { getAttendanceRoster, getEventConsole, getSignUpSheet, listStaffEvents } from "../staff-queries";

const t = setupTestDb();
const at = clubDateTime;

/** Sign-ups are open; the event is on Saturday, January 23, 2027, 10:00–12:00. */
const NOW = at("2027-01-11", "12:00");
const EVENT_DAY = "2027-01-23";

type EventRow = typeof eventsEvents.$inferSelect;

let slugs = 0;
async function addEvent(overrides: Partial<typeof eventsEvents.$inferInsert> = {}): Promise<EventRow> {
  const [row] = await t.db
    .insert(eventsEvents)
    .values({
      slug: `event-${++slugs}`,
      title: "Debate night",
      summary: "Two friendly debates and a vote.",
      status: "published",
      startsAt: at(EVENT_DAY, "10:00"),
      endsAt: at(EVENT_DAY, "12:00"),
      location: "School library",
      ...overrides,
    })
    .returning();
  return row;
}

const person = (opts?: TestUserOptions) => createTestUser(t.db, opts);
const people = (count: number) => Promise.all(Array.from({ length: count }, () => person()));

const eventRow = async (id: string) => (await t.db.select().from(eventsEvents).where(eq(eventsEvents.id, id)))[0];
/** What publishing and restoring send: the event and the version the organizer is looking at. */
const onScreen = async (id: string) => ({ eventId: id, version: (await eventRow(id)).version });

async function signUps(eventId: string) {
  const rows = await t.db
    .select()
    .from(eventsRegistrations)
    .where(eq(eventsRegistrations.eventId, eventId))
    .orderBy(asc(eventsRegistrations.createdAt), asc(eventsRegistrations.id));
  const ids = (status: string) => rows.filter((row) => row.status === status).map((row) => row.userId);
  return { registered: ids("registered"), waitlisted: ids("waitlisted"), cancelled: ids("cancelled") };
}

const registrationId = async (eventId: string, userId: string) =>
  (await t.db.select().from(eventsRegistrations).where(and(eq(eventsRegistrations.eventId, eventId), eq(eventsRegistrations.userId, userId))))[0].id;

async function notesFor(userId: string, type?: string) {
  const rows = await t.db.select().from(notifications).where(eq(notifications.userId, userId));
  return type ? rows.filter((row) => row.type === type) : rows;
}

const xpFor = (userId: string, reason: string) =>
  t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));

const badgesOf = async (userId: string) => (await t.db.select().from(userBadges).where(eq(userBadges.userId, userId))).map((row) => row.badgeId);
const auditActions = async () => (await t.db.select().from(auditLog)).map((row) => row.action);

/** The edit form's values for an event, as the browser would send them. */
function formOf(event: EventRow, overrides: Record<string, unknown> = {}) {
  return {
    eventId: event.id,
    version: String(event.version),
    title: event.title,
    summary: event.summary,
    description: event.description,
    kind: event.kind,
    emoji: event.emoji,
    tone: event.tone,
    audience: event.audience,
    location: event.location,
    locationPublic: event.locationPublic ? "on" : undefined,
    onlineUrl: event.onlineUrl ?? "",
    capacity: event.capacity === null ? "" : String(event.capacity),
    waitlist: event.waitlist ? "on" : undefined,
    familyNote: event.familyNote,
    ...scheduleFields(event),
    ...overrides,
  };
}

const NEW_EVENT = {
  title: "Debate night",
  summary: "Two friendly debates and a vote.",
  kind: "workshop",
  emoji: "microphone",
  tone: "coral",
  audience: "members",
  date: EVENT_DAY,
  startTime: "18:00",
  endTime: "19:30",
  location: "School library",
  waitlist: "on",
};

const signUpAll = async (event: EventRow, users: SessionUser[], now = NOW) => {
  for (const user of users) await signUp(user, { eventId: event.id }, { now });
};

describe("spots and the waitlist", () => {
  it("never gives out more spots than there are, however many people sign up at once", async () => {
    const event = await addEvent({ capacity: 3 });
    const crowd = await people(8);
    const results = await Promise.all(crowd.map((user) => signUp(user, { eventId: event.id }, { now: NOW })));

    expect(results.filter((result) => result.status === "registered")).toHaveLength(3);
    const waiting = results.filter((result) => result.status === "waitlisted");
    expect(waiting.map((result) => result.position).sort()).toEqual([1, 2, 3, 4, 5]);
    const stored = await signUps(event.id);
    expect([stored.registered.length, stored.waitlisted.length]).toEqual([3, 5]);
  });

  it("stays exactly full while people cancel and sign up at the same time", async () => {
    const event = await addEvent({ capacity: 3 });
    const [first, late] = [await people(7), await people(3)];
    await signUpAll(event, first);
    await Promise.all([
      ...first.slice(0, 3).map((user) => cancelSignUp(user, { eventId: event.id }, { now: NOW })),
      ...late.map((user) => signUp(user, { eventId: event.id }, { now: NOW })),
    ]);
    const stored = await signUps(event.id);
    // The three who waited longest got the three free spots; nobody who came later did.
    expect(stored.registered.sort()).toEqual(first.slice(3, 6).map((user) => user.id).sort());
    expect(stored.waitlisted[0]).toBe(first[6].id);
    expect(stored.waitlisted.slice(1).sort()).toEqual(late.map((user) => user.id).sort());
  });

  it("gives a cancelled spot to the first person waiting, tells them, and starts returning people at the back", async () => {
    const event = await addEvent({ capacity: 1 });
    const [ana, ben, cleo] = await people(3);
    await signUpAll(event, [ana, ben, cleo]);
    expect(await signUp(cleo, { eventId: event.id }, { now: NOW })).toMatchObject({ already: true, status: "waitlisted", position: 2 });

    expect(await cancelSignUp(ana, { eventId: event.id }, { now: NOW })).toMatchObject({ gaveUp: "spot", status: null });
    expect((await signUps(event.id)).registered).toEqual([ben.id]);
    const [note] = await notesFor(ben.id, "event_promoted");
    expect(note.title).toBe("You're in: Debate night");
    expect(await notesFor(cleo.id)).toHaveLength(0);
    expect(await xpFor(ben.id, "event_register")).toHaveLength(1);
    expect(await xpFor(cleo.id, "event_register")).toHaveLength(0);

    expect(await signUp(ana, { eventId: event.id }, { now: NOW })).toMatchObject({ status: "waitlisted", position: 2, xp: 0 });
    expect(await cancelSignUp(cleo, { eventId: event.id }, { now: NOW })).toMatchObject({ gaveUp: "place" });
    expect((await signUps(event.id)).waitlisted).toEqual([ana.id]);
  });

  it("fills from the waitlist when the limit goes up and refuses a limit below the people who have spots", async () => {
    const event = await addEvent({ capacity: 2 });
    const leader = await person({ role: "leader" });
    const crowd = await people(5);
    await signUpAll(event, crowd);

    await expect(updateEvent(leader, formOf(event, { capacity: "1" }), { now: NOW })).rejects.toThrow("2 people already have a spot");
    expect(await updateEvent(leader, formOf(event, { capacity: "4" }), { now: NOW })).toMatchObject({ promoted: 2, notified: 0 });
    const stored = await signUps(event.id);
    expect(stored.registered.sort()).toEqual(crowd.slice(0, 4).map((user) => user.id).sort());
    expect(stored.waitlisted).toEqual([crowd[4].id]);
    expect(await updateEvent(leader, formOf(await eventRow(event.id), { capacity: "" }), { now: NOW })).toMatchObject({ promoted: 1 });
  });

  it("lets organizers move someone up only with a real spot, and passes on the spot of someone they remove", async () => {
    const event = await addEvent({ capacity: 1 });
    const leader = await person({ role: "leader" });
    const [ana, ben, cleo] = await people(3);
    await signUpAll(event, [ana, ben, cleo]);
    const cleoId = await registrationId(event.id, cleo.id);

    await expect(giveSpot(leader, { eventId: event.id, registrationId: cleoId }, { now: NOW })).rejects.toThrow("This event is full");
    expect(await giveSpot(leader, { eventId: event.id, registrationId: cleoId, addSpot: true }, { now: NOW })).toMatchObject({ capacity: 2 });
    expect((await signUps(event.id)).registered.sort()).toEqual([ana.id, cleo.id].sort());
    expect((await eventRow(event.id)).capacity).toBe(2);

    expect(await removeSignUp(leader, { eventId: event.id, registrationId: await registrationId(event.id, ana.id) }, { now: NOW })).toMatchObject({ promoted: 1 });
    expect((await signUps(event.id)).registered.sort()).toEqual([ben.id, cleo.id].sort());
    expect(await notesFor(ana.id, "event_removed")).toHaveLength(1);

    const other = await addEvent();
    await expect(removeSignUp(leader, { eventId: other.id, registrationId: cleoId }, { now: NOW })).rejects.toThrow("isn't part of this event");
  });

  it("closes sign-ups at the chosen time, when the event starts, and when it's cancelled; drafts don't exist for members", async () => {
    const [ana, ben] = await people(2);
    const closing = await addEvent({ registrationClosesAt: at("2027-01-20", "20:00") });
    await signUp(ana, { eventId: closing.id }, { now: NOW });
    await expect(signUp(ben, { eventId: closing.id }, { now: at("2027-01-20", "20:00") })).rejects.toThrow("closed on Wed, Jan 20 at 8:00 PM");
    await expect(cancelSignUp(ana, { eventId: closing.id }, { now: at("2027-01-22", "20:00") })).resolves.toMatchObject({ gaveUp: "spot" });

    const open = await addEvent();
    await expect(signUp(ben, { eventId: open.id }, { now: at(EVENT_DAY, "10:00") })).rejects.toThrow("already started");
    const full = await addEvent({ capacity: 1, waitlist: false });
    await signUp(ana, { eventId: full.id }, { now: NOW });
    await expect(signUp(ben, { eventId: full.id }, { now: NOW })).rejects.toThrow("doesn't have a waitlist");
    const cancelled = await addEvent({ status: "cancelled", cancelReason: "Snow" });
    await expect(signUp(ben, { eventId: cancelled.id }, { now: NOW })).rejects.toThrow("was cancelled");
    const draft = await addEvent({ status: "draft" });
    await expect(signUp(ben, { eventId: draft.id }, { now: NOW })).rejects.toThrow("isn't available");
    expect(await getEventForMember(ben, draft.slug, NOW)).toBeNull();
    expect((await listEventsForMember(ben, { now: NOW })).upcoming.map((item) => item.id)).not.toContain(draft.id);
  });

  it("is open to members waiting for consent, not to guests or paused accounts, and rewards the first spot once", async () => {
    const event = await addEvent();
    const young = await person({ ageBand: "under13" });
    expect(young.consentStatus).toBe("pending");
    expect(await signUp(young, { eventId: event.id }, { now: NOW })).toMatchObject({ status: "registered", xp: 2 });
    await cancelSignUp(young, { eventId: event.id }, { now: NOW });
    expect(await signUp(young, { eventId: event.id }, { now: NOW })).toMatchObject({ xp: 0 });
    expect(await xpFor(young.id, "event_register")).toHaveLength(1);
    await expect(signUp(await person({ role: "guest" }), { eventId: event.id }, { now: NOW })).rejects.toThrow("Guests can look around");
    await expect(signUp(await person({ banned: true }), { eventId: event.id }, { now: NOW })).rejects.toThrow("can't do that right now");
  });
});

describe("helper roles", () => {
  it("need a spot, never overfill, and go back when the spot does", async () => {
    const event = await addEvent();
    const leader = await person({ role: "leader" });
    await saveRole(leader, { eventId: event.id, title: "Welcome desk", description: "", slots: 1 });
    const [role] = await t.db.select().from(eventsRoles);
    const [ana, ben] = await people(2);
    const help = (user: SessionUser, helping = true) => setHelping(user, { eventId: event.id, roleId: role.id, helping }, { now: NOW });

    await expect(help(ana)).rejects.toThrow("need a spot");
    await signUpAll(event, [ana, ben]);
    const tries = await Promise.allSettled([help(ana), help(ben)]);
    expect(tries.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await t.db.select().from(eventsRoleSignups)).toHaveLength(1);

    const [helper, other] = tries[0].status === "fulfilled" ? [ana, ben] : [ben, ana];
    // Others see how many people help, never who.
    const view = await getEventForMember(other, event.slug, NOW);
    expect(view?.roles).toMatchObject([{ title: "Welcome desk", slots: 1, taken: 1, mine: false }]);
    expect(JSON.stringify(view)).not.toContain(helper.username);

    await expect(saveRole(leader, { eventId: event.id, roleId: role.id, title: "Welcome desk", slots: 0 })).rejects.toThrow("at least 1");
    expect(await cancelSignUp(helper, { eventId: event.id }, { now: NOW })).toMatchObject({ roles: ["Welcome desk"] });
    for (let round = 0; round < 2; round++) {
      await assignHelper(leader, { eventId: event.id, roleId: role.id, userId: other.id }, { now: NOW });
      expect((await notesFor(other.id, "event_helper")).map((note) => note.title)).toEqual(["You're helping with “Welcome desk”"]);
      await removeHelper(leader, { eventId: event.id, roleId: role.id, userId: other.id }, { now: NOW });
    }
    expect((await notesFor(other.id, "event_helper")).map((note) => note.title)).toEqual(["You're no longer down for “Welcome desk”"]);

    const elsewhere = await addEvent();
    await expect(assignHelper(leader, { eventId: elsewhere.id, roleId: role.id, userId: other.id }, { now: NOW })).rejects.toThrow("isn't part of this event");
    await expect(setHelping(other, { eventId: elsewhere.id, roleId: role.id, helping: true }, { now: NOW })).rejects.toThrow("isn't available");
  });
});

describe("the online room", () => {
  it("is only sent to people with a spot, from 15 minutes before the start until the end", async () => {
    const url = "https://meet.example.org/debate-room";
    const event = await addEvent({ onlineUrl: url, location: "", capacity: 1 });
    const [ana, ben] = await people(2);
    const leader = await person({ role: "leader" });
    await signUpAll(event, [ana, ben]);
    const room = async (user: SessionUser, time: string) => (await getEventForMember(user, event.slug, at(EVENT_DAY, time)))?.room;

    expect(await room(ana, "09:44")).toMatchObject({ state: "soon", opensAt: at(EVENT_DAY, "09:45") });
    expect(await room(ana, "09:45")).toMatchObject({ state: "open", url });
    expect(await room(ana, "11:59")).toMatchObject({ state: "open", url });
    expect(await room(ana, "12:00")).toMatchObject({ state: "over" });
    for (const outsider of [ben, leader]) {
      const view = await getEventForMember(outsider, event.slug, at(EVENT_DAY, "10:30"));
      expect(view?.room.state).toBe("spot_needed");
      expect(JSON.stringify(view)).not.toContain("meet.example.org");
    }
    expect(JSON.stringify(await listEventsForMember(ana, { now: at(EVENT_DAY, "10:30") }))).not.toContain("meet.example.org");
  });

  it("stays closed to someone whose account was changed to guest, whatever they signed up for before", async () => {
    const event = await addEvent({ onlineUrl: "https://meet.example.org/debate-room" });
    const ana = await person();
    await signUp(ana, { eventId: event.id }, { now: NOW });
    const guest: SessionUser = { ...ana, role: "guest" };
    const view = await getEventForMember(guest, event.slug, at(EVENT_DAY, "10:30"));
    expect(view).toMatchObject({ mine: null, room: { state: "spot_needed" } });
    expect(JSON.stringify(view)).not.toContain("meet.example.org");
    expect((await listEventsForMember(guest, { now: NOW })).upcoming).toMatchObject([{ id: event.id, mine: null, registered: 1 }]);
  });
});

describe("accounts that change", () => {
  const DAY = 86_400_000;
  /** The account services use the real clock, so these events are planned around it. */
  const inDays = (days: number) => new Date(Date.now() + days * DAY);
  const dayIn = (days: number) => clubDayKey(inDays(days));
  const eventIn = (days: number, overrides: Partial<typeof eventsEvents.$inferInsert> = {}) =>
    addEvent({ startsAt: at(dayIn(days), "10:00"), endsAt: at(dayIn(days), "12:00"), capacity: 1, ...overrides });
  const hasSpot = async (event: EventRow) => (await signUps(event.id)).registered;
  const titlesFor = async (user: SessionUser) => (await notesFor(user.id)).map((note) => note.title).sort();
  afterEach(() => void vi.restoreAllMocks());

  it("pass their spot on when they can't come anymore: paused past the start, changed to guest, or deleted", async () => {
    const admin = await person({ role: "admin" });
    const [ana, ben, cleo, dan] = await people(4);
    const [event, over] = [await eventIn(10), await eventIn(-3)];
    await signUpAll(event, [ana, ben, cleo, dan], inDays(-9));
    await signUpAll(over, [ana, ben], inDays(-9));

    await banUser(admin, ana.id, { expiresInDays: 3 });
    expect(await hasSpot(event)).toEqual([ana.id]);
    await banUser(admin, ana.id, { expiresInDays: 30 });
    expect(await hasSpot(event)).toEqual([ben.id]);
    expect((await notesFor(ana.id, "event_removed")).map((note) => note.title)).toEqual(["You're off the list for Debate night"]);
    expect(await notesFor(ben.id, "event_promoted")).toHaveLength(1);

    await setUserRole(admin, ben.id, "leader");
    expect(await hasSpot(event)).toEqual([ben.id]);
    await setUserRole(admin, ben.id, "guest");
    expect(await hasSpot(event)).toEqual([cleo.id]);
    await deleteUser(admin, cleo.id);
    expect(await signUps(event.id)).toMatchObject({ registered: [dan.id], waitlisted: [] });
    // Who was signed up for an event that is over stays on record.
    expect(await signUps(over.id)).toMatchObject({ registered: [ana.id], waitlisted: [ben.id] });
    expect((await auditActions()).filter((action) => action === "event.signup_removed")).toHaveLength(2);
  });

  it("get a spot that was left over while they were paused, as soon as they look, try again or are unpaused", async () => {
    const admin = await person({ role: "admin" });
    const [ana, ben] = await people(2);
    const [looks, tries, unpaused] = [await eventIn(10), await eventIn(10), await eventIn(10)];
    for (const event of [looks, tries, unpaused]) await signUpAll(event, [ana, ben], inDays(-4));
    const pauseUntil = (banExpires: Date) => t.db.update(userTable).set({ banned: true, banExpires }).where(eq(userTable.id, ben.id));

    // Ben was paused until yesterday when Ana cancelled; nothing ran when the pause ended.
    await pauseUntil(inDays(-1));
    for (const event of [looks, tries, unpaused]) {
      await cancelSignUp(ana, { eventId: event.id }, { now: inDays(-2) });
      expect(await signUps(event.id)).toMatchObject({ registered: [], waitlisted: [ben.id] });
    }
    expect(await getEventForMember(ben, looks.slug)).toMatchObject({ mine: { status: "registered" }, spotsLeft: 0 });
    expect(await signUp(ben, { eventId: tries.id })).toMatchObject({ status: "registered", already: false });

    await pauseUntil(inDays(2));
    await unbanUser(admin, ben.id);
    expect(await hasSpot(unpaused)).toEqual([ben.id]);
  });

  it("keep hearing about changed plans during a pause that ends before the event", async () => {
    const [admin, leader, ana] = [await person({ role: "admin" }), await person({ role: "leader" }), await person()];
    const event = await eventIn(10);
    await signUp(ana, { eventId: event.id });
    await banUser(admin, ana.id, { expiresInDays: 3 });

    expect(await updateEvent(leader, formOf(await eventRow(event.id), { location: "Gym" }))).toMatchObject({ notified: 1 });
    expect(await titlesFor(ana)).toEqual(["New place: Debate night"]);
    expect(await cancelEvent(leader, { eventId: event.id, reason: "Snow day" })).toMatchObject({ notified: 1 });
    expect((await titlesFor(ana))[0]).toMatch(/^Cancelled: Debate night/);
    expect(await restoreEvent(leader, await onScreen(event.id))).toMatchObject({ notified: 1 });
    expect(await titlesFor(ana)).toEqual(["Back on: Debate night", "New place: Debate night"]);
  });

  it("lose a spot when a new date falls into their pause, and the next person gets it", async () => {
    const [admin, leader] = [await person({ role: "admin" }), await person({ role: "leader" })];
    const [ana, ben] = await people(2);
    const [event, over] = [await eventIn(12), await eventIn(-3)];
    for (const each of [event, over]) await signUpAll(each, [ana, ben], inDays(-9));
    await banUser(admin, ana.id, { expiresInDays: 9 });
    expect(await hasSpot(event)).toEqual([ana.id]);

    const moved = await updateEvent(leader, formOf(await eventRow(event.id), { date: dayIn(4), endDate: dayIn(4) }));
    expect(moved).toMatchObject({ promoted: 1, notified: 1 });
    expect(await signUps(event.id)).toMatchObject({ registered: [ben.id], waitlisted: [], cancelled: [ana.id] });
    expect(await titlesFor(ana)).toEqual(["You're off the list for Debate night"]);
    expect(await auditActions()).toContain("event.signup_removed");

    // Correcting the time of an event that is over doesn't change who was signed up for it.
    await updateEvent(leader, formOf(over, { startTime: "10:30" }));
    expect(await signUps(over.id)).toMatchObject({ registered: [ana.id], waitlisted: [ben.id] });
  });

  it("pass on the rest of their spots even when one event fails", async () => {
    const admin = await person({ role: "admin" });
    const [ana, ben, cleo, dan] = await people(4);
    // Events are handled in the order of their ids; the first one refuses every change.
    const [broken, fine] = [await eventIn(10, { capacity: 2 }), await eventIn(10, { capacity: 2 })].sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const event of [broken, fine]) await signUpAll(event, [ana, ben, cleo, dan], inDays(-9));
    await t.db.execute(sql`create function refuse() returns trigger language plpgsql as $$ begin raise exception 'broken'; end $$`);
    await t.db.execute(
      sql.raw(`create trigger refuse before update on events_registrations for each row when (old.event_id = '${broken.id}') execute function refuse()`),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await banUser(admin, ana.id);
    expect((await hasSpot(fine)).sort()).toEqual([ben.id, cleo.id].sort());
    await deleteUser(admin, ben.id);
    expect((await hasSpot(fine)).sort()).toEqual([cleo.id, dan.id].sort());
    expect(await signUps(broken.id)).toMatchObject({ registered: [ana.id], waitlisted: [cleo.id, dan.id] });
    expect(log).toHaveBeenCalledTimes(2);
  });
});

describe("who can do what", () => {
  it("keeps organizer tools away from members and public events with the advisor", async () => {
    const [member, leader, admin] = [await person(), await person({ role: "leader" }), await person({ role: "admin" })];
    await expect(createEvent(member, NEW_EVENT, { now: NOW })).rejects.toThrow("Only club leaders");
    await expect(createEvent(await person({ role: "leader", ageBand: "under13" }), NEW_EVENT, { now: NOW })).rejects.toThrow("parent's permission");
    await expect(createEvent(leader, { ...NEW_EVENT, audience: "public" }, { now: NOW })).rejects.toThrow("Only the advisor");

    const draft = await createEvent(leader, NEW_EVENT, { now: NOW });
    const stored = await eventRow(draft.id);
    expect(stored).toMatchObject({ status: "draft", slug: "debate-night", startsAt: at(EVENT_DAY, "18:00"), createdBy: leader.id });
    await expect(updateEvent(leader, formOf(stored, { audience: "public" }), { now: NOW })).rejects.toThrow("Only the advisor can make an event public");
    await updateEvent(admin, formOf(stored, { audience: "public" }), { now: NOW });
    await expect(publishEvent(leader, await onScreen(draft.id), { now: NOW })).rejects.toThrow("Only the advisor can publish a public event");
    await publishEvent(admin, await onScreen(draft.id), { now: NOW });

    // What the public reads can't change behind the advisor's back, but leaders still run the event.
    const live = await eventRow(draft.id);
    await expect(updateEvent(leader, formOf(live, { title: "Something else" }), { now: NOW })).rejects.toThrow("only the advisor can change its details");
    await expect(saveRole(leader, { eventId: live.id, title: "Set-up crew", slots: 2 })).resolves.toMatchObject({ created: true });
    await cancelEvent(leader, { eventId: live.id, reason: "The building is closed." }, { now: NOW });
    await expect(restoreEvent(leader, await onScreen(live.id), { now: NOW })).rejects.toThrow("Only the advisor");
    await restoreEvent(admin, await onScreen(live.id), { now: NOW });

    for (const attempt of [
      () => cancelEvent(member, { eventId: live.id, reason: "Because" }, { now: NOW }),
      () => openCheckIn(member, { eventId: live.id, minutes: 15 }, { now: at(EVENT_DAY, "17:50") }),
      () => exportSignUps(member, live.id),
      () => getEventConsole(member, live.id),
      () => getSignUpSheet(member, live.id),
      () => getAttendanceRoster(member, live.id),
      () => listStaffEvents(member, NOW),
    ]) {
      await expect(attempt()).rejects.toThrow("Only club leaders");
    }
  });

  it("refuses flagged text, and publishing without a place", async () => {
    const leader = await person({ role: "leader" });
    await expect(createEvent(leader, { ...NEW_EVENT, description: "Call me at 425-555-0123" }, { now: NOW })).rejects.toThrow("personal contact details");
    await expect(createEvent(leader, { ...NEW_EVENT, date: "2026-01-01" }, { now: NOW })).rejects.toThrow("90 days back");
    const { id } = await createEvent(leader, { ...NEW_EVENT, location: "" }, { now: NOW });
    await expect(publishEvent(leader, await onScreen(id), { now: NOW })).rejects.toThrow("Add a place or an online room");
  });
});

describe("the life of an event", () => {
  it("tells every member once when it's published, and never changes a shared link", async () => {
    const [leader, member] = [await person({ role: "leader" }), await person()];
    const guest = await person({ role: "guest" });
    const first = await createEvent(leader, NEW_EVENT, { now: NOW });
    const second = await createEvent(leader, NEW_EVENT, { now: NOW });
    expect([first.slug, second.slug]).toEqual(["debate-night", "debate-night-2"]);
    expect(await updateEvent(leader, formOf(await eventRow(second.id), { title: "Speech night" }), { now: NOW })).toMatchObject({ slug: "speech-night" });

    expect(await publishEvent(leader, { ...(await onScreen(first.id)), notify: true }, { now: NOW })).toMatchObject({ notified: 1 });
    expect(await notesFor(member.id, "event_new")).toHaveLength(1);
    expect([await notesFor(leader.id), await notesFor(guest.id)]).toEqual([[], []]);
    await expect(publishEvent(leader, { ...(await onScreen(first.id)), notify: true }, { now: NOW })).rejects.toThrow("already published");
    const renamed = await updateEvent(leader, formOf(await eventRow(first.id), { title: "Big debate night" }), { now: NOW });
    expect(renamed.slug).toBe("debate-night");
  });

  it("stops one organizer from overwriting another", async () => {
    const event = await addEvent();
    const [leo, mia] = [await person({ role: "leader" }), await person({ role: "leader" })];
    await updateEvent(leo, formOf(event, { title: "Debate evening" }), { now: NOW });
    await expect(updateEvent(mia, formOf(event, { summary: "An older version of the text." }), { now: NOW })).rejects.toThrow("Someone else saved changes");
    await expect(saveRecap(mia, { eventId: event.id, version: event.version, recap: "It was fun." }, { now: at(EVENT_DAY, "13:00") })).rejects.toThrow("Someone else saved");
    const latest = await eventRow(event.id);
    expect(latest).toMatchObject({ title: "Debate evening", summary: event.summary, version: event.version + 1 });
    await saveRecap(mia, { eventId: event.id, version: latest.version, recap: "It was fun." }, { now: at(EVENT_DAY, "13:00") });
    expect((await eventRow(event.id)).recap).toBe("It was fun.");
  });

  it("only puts the version online that the organizer has read", async () => {
    const [leader, admin] = [await person({ role: "leader" }), await person({ role: "admin" })];
    const event = await addEvent({ status: "draft", audience: "public" });
    const read = await onScreen(event.id);
    await updateEvent(leader, formOf(event, { summary: "A sentence the advisor hasn't seen." }), { now: NOW });
    await expect(publishEvent(admin, read, { now: NOW })).rejects.toThrow("read it before you publish");
    await expect(publishEvent(admin, { eventId: event.id }, { now: NOW })).rejects.toThrow("Reload the page");
    expect((await eventRow(event.id)).status).toBe("draft");
    await publishEvent(admin, await onScreen(event.id), { now: NOW });

    await cancelEvent(leader, { eventId: event.id, reason: "Snow day" }, { now: NOW });
    const cancelled = await onScreen(event.id);
    await updateEvent(await person({ role: "admin" }), formOf(await eventRow(event.id), { summary: "Another advisor's new sentence." }), { now: NOW });
    await expect(restoreEvent(admin, cancelled, { now: NOW })).rejects.toThrow("read it before you restore");
    expect((await eventRow(event.id)).status).toBe("cancelled");
  });

  it("tells people with a spot or on the waitlist about a new time or place, and about nothing else", async () => {
    const event = await addEvent({ capacity: 1 });
    const leader = await person({ role: "leader" });
    const [ana, ben, cleo] = await people(3);
    await signUpAll(event, [ana, ben, cleo]);
    await cancelSignUp(cleo, { eventId: event.id }, { now: NOW });

    expect(await updateEvent(leader, formOf(event, { title: "Debate evening", description: "New text" }), { now: NOW })).toMatchObject({ notified: 0 });
    const moved = await updateEvent(leader, formOf(await eventRow(event.id), { startTime: "11:00", endTime: "13:00", location: "Gym" }), { now: NOW });
    expect(moved.notified).toBe(2);
    const [note] = await notesFor(ben.id, "event_updated");
    expect(note).toMatchObject({ title: "New time and place: Debate evening" });
    expect(note.body).toContain("Sat, Jan 23 · 11:00 AM–1:00 PM · Gym");
    expect(await notesFor(cleo.id, "event_updated")).toHaveLength(0);
  });

  it("replaces unread notices instead of piling them up, and holds back after six rounds an hour, except to call the event off", async () => {
    const event = await addEvent();
    const leader = await person({ role: "leader" });
    const [ana, ben] = await people(2);
    await signUpAll(event, [ana, ben]);
    const change = async (changes: Record<string, unknown>) => updateEvent(leader, formOf(await eventRow(event.id), changes), { now: NOW });
    const callOff = () => cancelEvent(leader, { eventId: event.id, reason: "Snow day" }, { now: NOW });
    const titles = async (user: SessionUser) => (await notesFor(user.id)).map((note) => note.title).sort();

    await change({ startTime: "11:00", endTime: "13:00" });
    await t.db.update(notifications).set({ readAt: NOW }).where(eq(notifications.userId, ben.id));
    await change({ location: "Gym" });
    // Ana hasn't read about the new time yet, so her one notice names both.
    expect(await titles(ana)).toEqual(["New time and place: Debate night"]);
    expect(await titles(ben)).toEqual(["New place: Debate night", "New time: Debate night"]);

    for (let round = 0; round < 2; round++) {
      await callOff();
      await restoreEvent(leader, await onScreen(event.id), { now: NOW });
    }
    expect(await titles(ana)).toEqual(["Back on: Debate night", "New time and place: Debate night"]);

    await expect(change({ location: "Library" })).rejects.toThrow("Nothing was changed. This event already sent 6 notices within an hour");
    expect((await eventRow(event.id)).location).toBe("Gym");
    expect(await change({ description: "Bring a pen." })).toMatchObject({ notified: 0 });
    expect(await callOff()).toMatchObject({ notified: 2 });
    await expect(restoreEvent(leader, await onScreen(event.id), { now: NOW })).rejects.toThrow("Nothing was changed");
  });

  it("always lets the advisor correct an event, also after a leader used up the hour's notices", async () => {
    const event = await addEvent();
    const [leader, admin, ana] = [await person({ role: "leader" }), await person({ role: "admin" }), await person()];
    await signUp(ana, { eventId: event.id }, { now: NOW });
    const move = async (who: SessionUser, location: string) => updateEvent(who, formOf(await eventRow(event.id), { location }), { now: NOW });
    for (let room = 1; room <= 6; room++) await move(leader, `Room ${room}`);
    await expect(move(leader, "Room 7")).rejects.toThrow("Nothing was changed");
    expect(await move(admin, "School library")).toMatchObject({ notified: 1 });

    await cancelEvent(leader, { eventId: event.id, reason: "Snow day" }, { now: NOW });
    await expect(restoreEvent(leader, await onScreen(event.id), { now: NOW })).rejects.toThrow("Nothing was changed");
    expect(await restoreEvent(admin, await onScreen(event.id), { now: NOW })).toMatchObject({ notified: 1 });
    expect((await notesFor(ana.id)).map((note) => note.title).sort()).toEqual(["Back on: Debate night", "New place: Debate night"]);
  });

  it("cancels with a reason, keeps sign-ups for a restore, and refuses once someone attended", async () => {
    const event = await addEvent({ capacity: 1 });
    const leader = await person({ role: "leader" });
    const [ana, ben] = await people(2);
    await signUpAll(event, [ana, ben]);

    expect(await cancelEvent(leader, { eventId: event.id, reason: "School is closed for snow." }, { now: NOW })).toMatchObject({ notified: 2 });
    expect((await getEventForMember(ana, event.slug, NOW))?.cancelReason).toBe("School is closed for snow.");
    expect(await restoreEvent(leader, await onScreen(event.id), { now: NOW })).toMatchObject({ notified: 2 });
    expect(await signUps(event.id)).toMatchObject({ registered: [ana.id], waitlisted: [ben.id] });

    await setAttendance(leader, { eventId: event.id, userId: ana.id, present: true }, { now: at(EVENT_DAY, "10:10") });
    await expect(cancelEvent(leader, { eventId: event.id, reason: "Oops" }, { now: at(EVENT_DAY, "11:00") })).rejects.toThrow("already checked in");
    expect(await auditActions()).toEqual(expect.arrayContaining(["event.cancelled", "event.restored", "event.attendance_marked"]));
  });

  it("copies an event as a draft without its people, and deletes only drafts", async () => {
    const event = await addEvent({ audience: "public", locationPublic: true, capacity: 5, recap: "Great", reminderSentAt: NOW });
    const leader = await person({ role: "leader" });
    await saveRole(leader, { eventId: event.id, title: "Welcome desk", slots: 2 });
    await signUpAll(event, await people(2));

    const { id } = await duplicateEvent(leader, { eventId: event.id }, { now: NOW });
    const copy = await eventRow(id);
    expect(copy).toMatchObject({
      status: "draft",
      // A leader can't make a public event, not even by copying one.
      audience: "members",
      locationPublic: false,
      startsAt: at("2027-01-30", "10:00"),
      capacity: 5,
      recap: "",
      reminderSentAt: null,
      code: null,
    });
    expect((await getEventConsole(leader, id))?.helpers).toEqual({ roles: 1, slots: 2, taken: 0 });
    expect(await getSignUpSheet(leader, id)).toEqual([]);

    await expect(deleteDraft(leader, { eventId: event.id })).rejects.toThrow("Only drafts can be deleted");
    await deleteDraft(leader, { eventId: id });
    expect(await eventRow(id)).toBeUndefined();
  });

  it("sends one reminder, to people with a spot", async () => {
    const event = await addEvent({ capacity: 2 });
    const leader = await person({ role: "leader" });
    await expect(sendReminder(leader, { eventId: event.id }, { now: NOW })).rejects.toThrow("Nobody else has signed up");
    const [ana, ben] = await people(2);
    await signUpAll(event, [leader, ana, ben]);
    const sent = await sendReminder(leader, { eventId: event.id }, { now: at("2027-01-22", "15:00") });
    expect(sent.notified).toBe(1);
    // Never "tomorrow": it may be read a day later.
    expect((await notesFor(ana.id, "event_reminder"))[0].title).toBe("Reminder: Debate night on Sat, Jan 23 at 10:00 AM");
    expect([await notesFor(ben.id, "event_reminder"), await notesFor(leader.id, "event_reminder")]).toEqual([[], []]);
    await expect(sendReminder(leader, { eventId: event.id }, { now: at("2027-01-22", "16:00") })).rejects.toThrow("already went out");
  });

  it("takes back an unread reminder when the event moves, and allows a new one for another day", async () => {
    const event = await addEvent();
    const leader = await person({ role: "leader" });
    const [ana, ben] = await people(2);
    await signUpAll(event, [ana, ben]);
    const remind = () => sendReminder(leader, { eventId: event.id }, { now: NOW });
    const move = async (changes: Record<string, unknown>) => updateEvent(leader, formOf(await eventRow(event.id), changes), { now: NOW });
    await remind();
    await t.db.update(notifications).set({ readAt: NOW }).where(eq(notifications.userId, ben.id));

    await move({ startTime: "11:00", endTime: "13:00" });
    expect((await notesFor(ana.id)).map((note) => note.title)).toEqual(["New time: Debate night"]);
    // What someone has read stays in their list.
    expect(await notesFor(ben.id, "event_reminder")).toHaveLength(1);
    await expect(remind()).rejects.toThrow("already went out");

    await move({ date: "2027-01-30", endDate: "2027-01-30" });
    expect(await remind()).toMatchObject({ notified: 2 });
    expect((await notesFor(ana.id, "event_reminder")).map((note) => note.title)).toEqual(["Reminder: Debate night on Sat, Jan 30 at 11:00 AM"]);
  });
});

describe("check-in and attendance", () => {
  it("opens on the event's day, takes the code while it's open, and records and rewards one visit", async () => {
    const event = await addEvent();
    const leader = await person({ role: "leader" });
    const [ana, walkIn] = await people(2);
    await signUp(ana, { eventId: event.id }, { now: NOW });

    await expect(openCheckIn(leader, { eventId: event.id, minutes: 15 }, { now: at("2027-01-22", "10:00") })).rejects.toThrow("on the day of the event");
    await expect(openCheckIn(leader, { eventId: event.id, minutes: 20 }, { now: at(EVENT_DAY, "09:50") })).rejects.toThrow("15, 30, or 60");
    const { code } = await openCheckIn(leader, { eventId: event.id, minutes: 15 }, { now: at(EVENT_DAY, "09:50") });
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    const view = await getEventForMember(ana, event.slug, at(EVENT_DAY, "09:55"));
    expect(view?.checkInOpen).toBe(true);
    expect(JSON.stringify(view)).not.toContain(code);

    const typed = `${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`;
    expect(await checkInWithCode(ana, { code: typed }, { now: at(EVENT_DAY, "10:00") })).toMatchObject({ already: false, xp: 30, badges: ["first-event"] });
    expect(await checkInWithCode(ana, { code }, { now: at(EVENT_DAY, "10:01") })).toMatchObject({ already: true, xp: 0, badges: [] });
    expect(await checkInWithCode(walkIn, { code }, { now: at(EVENT_DAY, "10:02") })).toMatchObject({ already: false });
    expect(await t.db.select().from(eventsAttendance)).toHaveLength(2);
    expect(await xpFor(ana.id, "event_attend")).toHaveLength(1);

    const late = await person();
    await expect(checkInWithCode(late, { code }, { now: at(EVENT_DAY, "10:05") })).rejects.toThrow("has closed");
    await expect(checkInWithCode(late, { code: "ZZZZZZ" }, { now: at(EVENT_DAY, "10:00") })).rejects.toThrow("doesn't match");
    await expect(checkInWithCode(await person({ role: "guest" }), { code }, { now: at(EVENT_DAY, "10:00") })).rejects.toThrow("Guests can look around");

    const again = await openCheckIn(leader, { eventId: event.id, minutes: 60 }, { now: at(EVENT_DAY, "10:30") });
    await closeCheckIn(leader, { eventId: event.id }, { now: at(EVENT_DAY, "10:40") });
    await expect(checkInWithCode(late, { code: again.code }, { now: at(EVENT_DAY, "10:41") })).rejects.toThrow("has closed");
  });

  it("limits guesses to 10 per 10 minutes", async () => {
    const guesser = await person();
    for (let attempt = 0; attempt < 10; attempt++) {
      await expect(checkInWithCode(guesser, { code: "ZZZZZZ" }, { now: NOW })).rejects.toThrow("doesn't match");
    }
    await expect(checkInWithCode(guesser, { code: "ZZZZZZ" }, { now: NOW })).rejects.toThrow("lot of tries");
  });

  it("lets organizers correct attendance from the event's day on, keeping rewards at one", async () => {
    const event = await addEvent();
    const leader = await person({ role: "leader" });
    const ana = await person();
    const mark = (present: boolean, now = at(EVENT_DAY, "12:30")) => setAttendance(leader, { eventId: event.id, userId: ana.id, present }, { now });
    await expect(mark(true, at("2027-01-22", "18:00"))).rejects.toThrow("from the day of the event");
    expect(await mark(true)).toMatchObject({ changed: true, xp: 30 });
    expect(await notesFor(ana.id, "event_attendance")).toHaveLength(1);
    await t.db.update(notifications).set({ readAt: NOW }).where(eq(notifications.userId, ana.id));
    expect(await mark(false)).toMatchObject({ changed: true });
    // The notice about a mark that was a mistake goes with it, read or not.
    expect(await notesFor(ana.id, "event_attendance")).toEqual([]);
    expect(await mark(true)).toMatchObject({ changed: true, xp: 0 });
    expect(await notesFor(ana.id, "event_attendance")).toHaveLength(1);
    expect(await xpFor(ana.id, "event_attend")).toHaveLength(1);
  });

  it("awards Always There after five events", async () => {
    const leader = await person({ role: "leader" });
    const ana = await person();
    for (let week = 0; week < 5; week++) {
      const day = `2027-02-${String(1 + week).padStart(2, "0")}`;
      const event = await addEvent({ startsAt: at(day, "16:00"), endsAt: at(day, "17:00") });
      expect(await badgesOf(ana.id)).not.toContain("events-5");
      await setAttendance(leader, { eventId: event.id, userId: ana.id, present: true }, { now: at(day, "16:10") });
    }
    expect(await badgesOf(ana.id)).toEqual(expect.arrayContaining(["first-event", "events-5"]));
  });

  it("exports a sheet with names and usernames, never emails", async () => {
    const event = await addEvent({ capacity: 1 });
    const leader = await person({ role: "leader" });
    const maya = await person({ displayName: "Maya R.", username: "maya_r" });
    const formula = await person({ displayName: "=Ava", username: "ava_t" });
    await signUpAll(event, [maya, formula]);
    await setAttendance(leader, { eventId: event.id, userId: maya.id, present: true }, { now: at(EVENT_DAY, "10:10") });
    const file = await exportSignUps(leader, event.id);
    expect(file?.csv).toContain("Maya R.,maya_r,Member,Signed up,,2027-01-11 12:00,,Yes,Marked by staff,2027-01-23 10:10");
    expect(file?.csv).toContain("'=Ava,ava_t,Member,Waitlist,1");
    expect(file?.csv).not.toMatch(/@users\.civicvoices\.invalid/);
    expect(await auditActions()).toContain("event.signups_exported");
    expect(await exportSignUps(leader, "not-an-id")).toBeNull();
  });
});
