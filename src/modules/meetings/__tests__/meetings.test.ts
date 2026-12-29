import { and, eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditLog, ledger, notifications, userBadges } from "@/db/schema";
import { CLUB } from "@/config/club";
import { clubDateTime } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { buildCalendarFeed } from "../calendar";
import { DEFAULT_MEETING_TITLE, SCHEDULE_CANCEL_REASON } from "../constants";
import {
  cancelMeeting,
  checkInWithCode,
  closeCheckIn,
  createSpecialMeeting,
  deleteSpecialMeeting,
  exportAttendance,
  openCheckIn,
  restoreMeeting,
  sendReminder,
  setAttendance,
  setRsvp,
  updateMeetingDetails,
  updateMeetingNotes,
} from "../mutations";
import {
  getAttendanceSummary,
  getMeetingForMember,
  getMeetingForStaff,
  getNextMeetingForUser,
  getOpenCheckIns,
  getTermOverview,
  listMeetingsForMember,
} from "../queries";
import { meetingsAttendance, meetingsMeetings, meetingsRsvps } from "../schema";
import { seedMeetings } from "../seed";

const t = setupTestDb();

const at = (date: string, time: string) => clubDateTime(date, time);

async function addMeeting(date: string, overrides: Partial<typeof meetingsMeetings.$inferInsert> = {}) {
  const [row] = await t.db
    .insert(meetingsMeetings)
    .values({
      date,
      kind: "regular",
      status: "scheduled",
      title: DEFAULT_MEETING_TITLE,
      location: CLUB.schedule.location,
      startsAt: at(date, "16:20"),
      endsAt: at(date, "17:20"),
      ...overrides,
    })
    .returning();
  return row;
}

/** XP ledger rows for a reason (coins are separate rows). */
async function ledgerFor(userId: string, reason: string) {
  return t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));
}

async function badgesOf(userId: string) {
  return (await t.db.select({ id: userBadges.badgeId }).from(userBadges).where(eq(userBadges.userId, userId))).map((row) => row.id);
}

async function notificationsFor(userId: string, type?: string) {
  const rows = await t.db.select().from(notifications).where(eq(notifications.userId, userId));
  return type ? rows.filter((row) => row.type === type) : rows;
}

async function auditActions() {
  return (await t.db.select({ action: auditLog.action }).from(auditLog)).map((row) => row.action);
}

/** Open check-in at 4:15 PM on the meeting's day and return the code. */
async function openAt(staff: { id: string }, meeting: { id: string; date: string }, minutes = 15) {
  const opened = await openCheckIn(staff, { meetingId: meeting.id, minutes }, { now: at(meeting.date, "16:15") });
  return opened.code;
}

describe("RSVPs", () => {
  it("are private: members see their own RSVP and only anonymous counts", async () => {
    const meeting = await addMeeting("2027-01-05");
    const [maya, leo, ava] = await Promise.all([createTestUser(t.db), createTestUser(t.db), createTestUser(t.db)]);
    const now = at("2027-01-04", "12:00");
    await setRsvp(maya, { meetingId: meeting.id, response: "going" }, { now });
    await setRsvp(leo, { meetingId: meeting.id, response: "maybe" }, { now });

    const [forAva] = await listMeetingsForMember(ava);
    expect(forAva).toMatchObject({ myRsvp: null, goingCount: 1, attended: false });
    expect(Object.keys(forAva)).not.toContain("code");
    expect((await getMeetingForMember(maya, "2027-01-05"))?.myRsvp).toBe("going");
    expect(await getNextMeetingForUser(leo, now)).toMatchObject({ rsvp: "maybe", goingCount: 1, phase: "upcoming" });

    await expect(getMeetingForStaff(ava, "2027-01-05")).rejects.toThrow("Only club leaders");
    await expect(getTermOverview(ava)).rejects.toThrow("Only club leaders");
  });

  it("earn XP once per meeting for going/maybe, never for not going", async () => {
    const meeting = await addMeeting("2027-01-05");
    const member = await createTestUser(t.db);
    const now = at("2027-01-04", "12:00");
    expect((await setRsvp(member, { meetingId: meeting.id, response: "not_going" }, { now })).xp).toBe(0);
    expect((await setRsvp(member, { meetingId: meeting.id, response: "going" }, { now })).xp).toBe(2);
    expect((await setRsvp(member, { meetingId: meeting.id, response: "maybe" }, { now })).xp).toBe(0);
    expect(await setRsvp(member, { meetingId: meeting.id, response: "going" }, { now })).toMatchObject({ xp: 0, goingCount: 1 });
    const rewards = await ledgerFor(member.id, "meeting_rsvp");
    expect(rewards).toHaveLength(1);
    expect(rewards[0]).toMatchObject({ refType: "meeting", refId: meeting.id, amount: 2 });
    expect(await t.db.select().from(meetingsRsvps)).toHaveLength(1);
  });

  it("are open to consent-pending members but not guests or paused accounts, and close when meetings end or are cancelled", async () => {
    const meeting = await addMeeting("2027-01-05");
    const cancelled = await addMeeting("2027-01-12", { status: "cancelled", cancelReason: "Snow day" });
    const now = at("2027-01-04", "12:00");
    const young = await createTestUser(t.db, { ageBand: "under13" });
    expect(young.consentStatus).toBe("pending");
    await expect(setRsvp(young, { meetingId: meeting.id, response: "going" }, { now })).resolves.toMatchObject({ response: "going" });
    const guest = await createTestUser(t.db, { role: "guest" });
    await expect(setRsvp(guest, { meetingId: meeting.id, response: "going" }, { now })).rejects.toThrow("Guests can follow");
    const paused = await createTestUser(t.db, { banned: true });
    await expect(setRsvp(paused, { meetingId: meeting.id, response: "going" }, { now })).rejects.toThrow("can't do that right now");
    await expect(setRsvp(young, { meetingId: cancelled.id, response: "going" }, { now })).rejects.toThrow("cancelled");
    await expect(setRsvp(young, { meetingId: meeting.id, response: "maybe" }, { now: at("2027-01-05", "17:30") })).rejects.toThrow("has ended");
  });
});

describe("check-in", () => {
  it("opens only on the meeting's club day, accepts the code while open, and records one attendance", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const [maya, leo] = await Promise.all([createTestUser(t.db), createTestUser(t.db)]);

    await expect(openCheckIn(leader, { meetingId: meeting.id, minutes: 15 }, { now: at("2027-01-04", "16:15") })).rejects.toThrow("meeting day");
    await expect(openCheckIn(maya, { meetingId: meeting.id, minutes: 15 }, { now: at("2027-01-05", "16:15") })).rejects.toThrow("Only club leaders");
    await expect(openCheckIn(leader, { meetingId: meeting.id, minutes: 45 }, { now: at("2027-01-05", "16:15") })).rejects.toThrow("15, 30, or 60");

    const code = await openAt(leader, meeting);
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    await expect(openCheckIn(leader, { meetingId: meeting.id, minutes: 15 }, { now: at("2027-01-05", "16:16") })).rejects.toThrow("already open");
    expect((await getOpenCheckIns(maya, at("2027-01-05", "16:20")))[0]).not.toHaveProperty("code");

    const typed = `${code.slice(0, 3).toLowerCase()} ${code.slice(3)}`;
    const first = await checkInWithCode(maya, { code: typed }, { now: at("2027-01-05", "16:20") });
    expect(first).toMatchObject({ alreadyCheckedIn: false, xp: 30, coins: 20, badges: ["first-meeting"], meeting: { date: "2027-01-05" } });
    const again = await checkInWithCode(maya, { code }, { now: at("2027-01-05", "16:22") });
    expect(again).toMatchObject({ alreadyCheckedIn: true, xp: 0, badges: [] });
    expect(await ledgerFor(maya.id, "meeting_attend")).toHaveLength(1);
    expect(await t.db.select().from(meetingsAttendance)).toHaveLength(1);
    expect(await badgesOf(maya.id)).toContain("first-meeting");

    await expect(checkInWithCode(leo, { code }, { now: at("2027-01-05", "16:30") })).rejects.toThrow("has closed");
    await expect(checkInWithCode(leo, { code: "ZZZZZZ" }, { now: at("2027-01-05", "16:25") })).rejects.toThrow("doesn't match");
    await expect(checkInWithCode(leo, { code: "abc" }, { now: at("2027-01-05", "16:25") })).rejects.toThrow("6-character code");

    expect(await getAttendanceSummary(maya.id, { now: at("2027-01-05", "18:00") })).toMatchObject({
      attended: 1,
      held: 1,
      thisMonth: { key: "2027-01", attended: 1, held: 1 },
      lastAttended: { date: "2027-01-05" },
    });
    expect((await getAttendanceSummary(leo.id, { now: at("2027-01-05", "18:00") })).attended).toBe(0);
  });

  it("lets staff close check-in early (audited)", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const code = await openAt(leader, meeting, 30);
    await closeCheckIn(leader, { meetingId: meeting.id }, { now: at("2027-01-05", "16:25") });
    await expect(checkInWithCode(member, { code }, { now: at("2027-01-05", "16:26") })).rejects.toThrow("has closed");
    await expect(closeCheckIn(leader, { meetingId: meeting.id }, { now: at("2027-01-05", "16:27") })).rejects.toThrow("isn't open");
    expect(await auditActions()).toEqual(expect.arrayContaining(["meeting.check_in_opened", "meeting.check_in_closed"]));
  });

  it("is for members, leaders, alumni and the advisor — consent-pending yes, guests and paused accounts no", async () => {
    const meeting = await addMeeting("2027-01-05");
    const admin = await createTestUser(t.db, { role: "admin" });
    const code = await openAt(admin, meeting);
    const now = at("2027-01-05", "16:20");
    const young = await createTestUser(t.db, { ageBand: "under13" });
    const alumni = await createTestUser(t.db, { role: "alumni" });
    await expect(checkInWithCode(young, { code }, { now })).resolves.toMatchObject({ alreadyCheckedIn: false });
    await expect(checkInWithCode(alumni, { code }, { now })).resolves.toMatchObject({ alreadyCheckedIn: false });
    await expect(checkInWithCode(admin, { code }, { now })).resolves.toMatchObject({ alreadyCheckedIn: false });
    const guest = await createTestUser(t.db, { role: "guest" });
    await expect(checkInWithCode(guest, { code }, { now })).rejects.toThrow("Guests can follow");
    const paused = await createTestUser(t.db, { banned: true });
    await expect(checkInWithCode(paused, { code }, { now })).rejects.toThrow("can't do that right now");
  });

  it("rate-limits code attempts to 10 per 10 minutes per member", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const code = await openAt(leader, meeting);
    const now = at("2027-01-05", "16:20");
    for (let attempt = 0; attempt < 10; attempt++) {
      await expect(checkInWithCode(member, { code: "ZZZZZZ" }, { now })).rejects.toThrow("doesn't match");
    }
    await expect(checkInWithCode(member, { code }, { now })).rejects.toThrow("lot of tries");
    await expect(checkInWithCode(await createTestUser(t.db), { code }, { now })).resolves.toMatchObject({ alreadyCheckedIn: false });
  });

  it("stays closed for cancelled meetings", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const code = await openAt(leader, meeting);
    await cancelMeeting(leader, { meetingId: meeting.id, reason: "The building lost power." }, { now: at("2027-01-05", "16:16") });
    await expect(checkInWithCode(member, { code }, { now: at("2027-01-05", "16:20") })).rejects.toThrow("cancelled");
    await expect(openCheckIn(leader, { meetingId: meeting.id, minutes: 15 }, { now: at("2027-01-05", "16:21") })).rejects.toThrow("cancelled");
    const [row] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.id, meeting.id));
    expect(row.checkInClosesAt?.getTime()).toBe(at("2027-01-05", "16:16").getTime());
  });
});

describe("staff attendance", () => {
  it("marks members present from the meeting day (rewarded once, notified, audited) and absent without taking rewards back", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const input = { meetingId: meeting.id, userId: member.id, present: true };

    await expect(setAttendance(leader, input, { now: at("2027-01-04", "16:30") })).rejects.toThrow("from the meeting day");
    await expect(setAttendance(member, input, { now: at("2027-01-05", "16:30") })).rejects.toThrow("Only club leaders");

    const marked = await setAttendance(leader, input, { now: at("2027-01-05", "16:30") });
    expect(marked).toMatchObject({ present: true, changed: true, xp: 30 });
    const [row] = await t.db.select().from(meetingsAttendance);
    expect(row).toMatchObject({ method: "staff", markedBy: leader.id, userId: member.id });
    expect(await notificationsFor(member.id, "meeting_attendance")).toHaveLength(1);

    expect(await setAttendance(leader, { ...input, present: false }, { now: at("2027-01-05", "16:40") })).toMatchObject({ changed: true });
    expect(await t.db.select().from(meetingsAttendance)).toHaveLength(0);
    expect(await setAttendance(leader, input, { now: at("2027-01-05", "16:45") })).toMatchObject({ changed: true, xp: 0 });
    expect(await ledgerFor(member.id, "meeting_attend")).toHaveLength(1);
    expect(await auditActions()).toEqual(expect.arrayContaining(["meeting.attendance_marked", "meeting.attendance_removed"]));

    const guest = await createTestUser(t.db, { role: "guest" });
    await expect(setAttendance(leader, { ...input, userId: guest.id }, { now: at("2027-01-05", "16:50") })).rejects.toThrow("Only active club accounts");
  });

  it("keeps the roster and CSV export staff-only, without emails", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader", displayName: "Leo K." });
    const maya = await createTestUser(t.db, { displayName: "Maya R.", username: "maya_r" });
    await createTestUser(t.db, { displayName: "=Ava", username: "ava_t" });
    const guest = await createTestUser(t.db, { role: "guest", username: "parent_1" });
    await setRsvp(maya, { meetingId: meeting.id, response: "going" }, { now: at("2027-01-04", "12:00") });
    await setAttendance(leader, { meetingId: meeting.id, userId: maya.id, present: true }, { now: at("2027-01-05", "16:30") });

    const detail = await getMeetingForStaff(leader, "2027-01-05", { now: at("2027-01-05", "16:35") });
    const names = detail?.roster.map((entry) => entry.username) ?? [];
    expect(names).toEqual(expect.arrayContaining(["maya_r", "ava_t", leader.username]));
    expect(names).not.toContain(guest.username);
    expect(detail?.roster.find((entry) => entry.username === "maya_r")).toMatchObject({ rsvp: "going", attendance: { method: "staff" } });
    expect(detail?.counts).toMatchObject({ going: 1, attended: 1 });

    await expect(exportAttendance(maya, "2027-01-05")).rejects.toThrow("Only club leaders");
    const file = await exportAttendance(leader, "2027-01-05");
    expect(file?.filename).toBe("civic-voices-attendance-2027-01-05.csv");
    expect(file?.csv).toContain("Maya R.,maya_r,Member,Going,Yes,Marked by staff,2027-01-05 16:30");
    expect(file?.csv).toContain("'=Ava,ava_t,Member,,No,,");
    expect(file?.csv).not.toMatch(/@users\.civicvoices\.invalid|email/i);
    expect(await auditActions()).toContain("meeting.attendance_exported");
    expect(await exportAttendance(leader, "2027-01-06")).toBeNull();
  });
});

describe("badges", () => {
  it("awards Perfect Attendance once every held meeting of a month (two or more) is attended", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const feb2 = await addMeeting("2027-02-02");
    const feb9 = await addMeeting("2027-02-09");
    await addMeeting("2027-02-16", { status: "cancelled", cancelReason: "Mid-winter break" });
    await setAttendance(leader, { meetingId: feb2.id, userId: member.id, present: true }, { now: at("2027-02-02", "16:30") });
    expect(await badgesOf(member.id)).not.toContain("perfect-attendance-month");
    await setAttendance(leader, { meetingId: feb9.id, userId: member.id, present: true }, { now: at("2027-02-09", "16:30") });
    expect(await badgesOf(member.id)).toContain("perfect-attendance-month");

    const solo = await createTestUser(t.db);
    const dec = await addMeeting("2026-12-15", { kind: "special", title: "Holiday service project" });
    await setAttendance(leader, { meetingId: dec.id, userId: solo.id, present: true }, { now: at("2026-12-15", "16:30") });
    expect(await badgesOf(solo.id)).toEqual(["first-meeting"]);
  });

  it("re-checks the month when a meeting is cancelled", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const mar2 = await addMeeting("2027-03-02");
    const mar9 = await addMeeting("2027-03-09");
    const mar16 = await addMeeting("2027-03-16");
    for (const meeting of [mar2, mar9]) {
      await setAttendance(leader, { meetingId: meeting.id, userId: member.id, present: true }, { now: at(meeting.date, "16:30") });
    }
    expect(await badgesOf(member.id)).not.toContain("perfect-attendance-month");
    await cancelMeeting(leader, { meetingId: mar16.id, reason: "Spring conferences" }, { now: at("2027-03-10", "12:00") });
    expect(await badgesOf(member.id)).toContain("perfect-attendance-month");
  });
});

describe("staff meeting tools", () => {
  it("adds special meetings (free dates only, screened text, optional notification) and deletes only special ones", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const now = at("2026-12-06", "10:00");
    const input = { date: "2026-12-06", startTime: "16:20", endTime: "17:20", title: "Check-in rehearsal", location: "Room 204", notify: true };

    await expect(createSpecialMeeting(member, input, { now })).rejects.toThrow("Only club leaders");
    const young = await createTestUser(t.db, { role: "leader", ageBand: "under13" });
    await expect(createSpecialMeeting(young, input, { now })).rejects.toThrow("parent's permission");
    await expect(createSpecialMeeting(leader, { ...input, title: "Call 425-555-0123 for rides" }, { now })).rejects.toThrow("personal contact details");
    await expect(createSpecialMeeting(leader, { ...input, date: "2026-10-01" }, { now })).rejects.toThrow("30 days back");

    const created = await createSpecialMeeting(leader, input, { now });
    expect(created).toMatchObject({ date: "2026-12-06", notified: 2 });
    expect(await notificationsFor(member.id, "meeting_special")).toHaveLength(1);
    expect(await notificationsFor(leader.id)).toHaveLength(0);
    await expect(createSpecialMeeting(leader, input, { now })).rejects.toThrow("already a meeting");

    const regular = await addMeeting("2027-01-05");
    await expect(deleteSpecialMeeting(leader, { meetingId: regular.id })).rejects.toThrow("cancel this one instead");
    await deleteSpecialMeeting(leader, { meetingId: created.id });
    expect(await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.id, created.id))).toHaveLength(0);
    expect(await auditActions()).toEqual(expect.arrayContaining(["meeting.created", "meeting.deleted"]));
  });

  it("edits details and notes, telling RSVP'd members about time changes", async () => {
    const meeting = await addMeeting("2027-01-12");
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const now = at("2027-01-06", "12:00");
    await setRsvp(member, { meetingId: meeting.id, response: "going" }, { now });

    const details = { meetingId: meeting.id, title: "Debate workshop", startTime: "16:30", endTime: "17:30", location: CLUB.schedule.location };
    expect(await updateMeetingDetails(leader, details, { now })).toMatchObject({ notified: 1 });
    expect(await updateMeetingDetails(leader, details, { now })).toMatchObject({ notified: 0 });
    await updateMeetingNotes(leader, { meetingId: meeting.id, field: "agenda", body: "1. Warm-up\n2. Debate rounds" }, { now });
    await expect(updateMeetingNotes(leader, { meetingId: meeting.id, field: "minutes", body: "Email me at someone@example.com" }, { now })).rejects.toThrow(
      "personal contact details",
    );

    const view = await getMeetingForMember(member, "2027-01-12");
    expect(view).toMatchObject({ title: "Debate workshop", agenda: "1. Warm-up\n2. Debate rounds", hasAgenda: true });
    expect(view?.startsAt.getTime()).toBe(at("2027-01-12", "16:30").getTime());
    const [row] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.id, meeting.id));
    expect(row.editedBy).toBe(leader.id);
  });

  it("cancels with a reason (notifying RSVPs), refuses once members checked in, and restores", async () => {
    const meeting = await addMeeting("2027-01-12");
    const leader = await createTestUser(t.db, { role: "leader" });
    const going = await createTestUser(t.db);
    const notGoing = await createTestUser(t.db);
    const now = at("2027-01-10", "12:00");
    await setRsvp(going, { meetingId: meeting.id, response: "going" }, { now });
    await setRsvp(notGoing, { meetingId: meeting.id, response: "not_going" }, { now });
    await setRsvp(leader, { meetingId: meeting.id, response: "going" }, { now });

    expect(await cancelMeeting(leader, { meetingId: meeting.id, reason: "School closed for snow." }, { now })).toMatchObject({ notified: 1 });
    expect(await notificationsFor(going.id, "meeting_cancelled")).toHaveLength(1);
    expect(await notificationsFor(notGoing.id, "meeting_cancelled")).toHaveLength(0);
    expect(await notificationsFor(leader.id, "meeting_cancelled")).toHaveLength(0);
    expect((await getMeetingForMember(going, "2027-01-12"))?.cancelReason).toBe("School closed for snow.");
    await expect(cancelMeeting(leader, { meetingId: meeting.id, reason: "Again" }, { now })).rejects.toThrow("already cancelled");
    expect(await restoreMeeting(leader, { meetingId: meeting.id }, { now })).toMatchObject({ notified: 1 });

    const held = await addMeeting("2027-01-19");
    await setAttendance(leader, { meetingId: held.id, userId: going.id, present: true }, { now: at("2027-01-19", "16:30") });
    await expect(cancelMeeting(leader, { meetingId: held.id, reason: "Oops" }, { now: at("2027-01-19", "17:00") })).rejects.toThrow("already checked in");
  });

  it("sends one reminder per meeting to going/maybe RSVPs", async () => {
    const meeting = await addMeeting("2027-01-05");
    const leader = await createTestUser(t.db, { role: "leader" });
    const [going, maybe, no] = await Promise.all([createTestUser(t.db), createTestUser(t.db), createTestUser(t.db)]);
    const now = at("2027-01-04", "17:00");
    await expect(sendReminder(leader, { meetingId: meeting.id }, { now })).rejects.toThrow("Nobody has answered");
    await setRsvp(going, { meetingId: meeting.id, response: "going" }, { now });
    await setRsvp(maybe, { meetingId: meeting.id, response: "maybe" }, { now });
    await setRsvp(no, { meetingId: meeting.id, response: "not_going" }, { now });
    await setRsvp(leader, { meetingId: meeting.id, response: "going" }, { now });

    await expect(sendReminder(going, { meetingId: meeting.id }, { now })).rejects.toThrow("Only club leaders");
    expect(await sendReminder(leader, { meetingId: meeting.id }, { now })).toMatchObject({ notified: 2 });
    await expect(sendReminder(leader, { meetingId: meeting.id }, { now })).rejects.toThrow("already went out");
    expect(await notificationsFor(going.id, "meeting_reminder")).toHaveLength(1);
    expect(await notificationsFor(maybe.id, "meeting_reminder")).toHaveLength(1);
    expect(await notificationsFor(no.id, "meeting_reminder")).toHaveLength(0);
    expect(await notificationsFor(leader.id, "meeting_reminder")).toHaveLength(0);
    expect(await auditActions()).toContain("meeting.reminder_sent");
  });
});

describe("hub and overview data", () => {
  it("returns the next scheduled meeting with the cancelled ones before it", async () => {
    await addMeeting("2027-01-05", { status: "cancelled", cancelReason: "Snow day" });
    const next = await addMeeting("2027-01-12");
    await addMeeting("2026-12-01");
    await addMeeting("2026-12-24", { kind: "special", title: "Story practice" });
    const member = await createTestUser(t.db);
    // Only the weekly meetings have a number.
    expect(await getNextMeetingForUser(member, at("2026-12-20", "12:00"))).toMatchObject({ meeting: { title: "Story practice" }, number: null, total: 2 });
    const result = await getNextMeetingForUser(member, at("2027-01-04", "12:00"));
    expect(result).toMatchObject({ meeting: { id: next.id }, number: 2, total: 2, attended: false, checkInOpen: false });
    expect(result?.cancelledBefore.map((meeting) => meeting.date)).toEqual(["2027-01-05"]);
    expect(await getNextMeetingForUser(member, at("2027-01-13", "12:00"))).toBeNull();

    const leader = await createTestUser(t.db, { role: "leader" });
    const overview = await getTermOverview(leader, { now: at("2027-01-04", "12:00") });
    expect(overview.stats).toMatchObject({ total: 3, held: 2, cancelled: 1 });
  });
});

describe("calendar feed", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("names the school; only people who are signed in see the room", async () => {
    vi.stubEnv("CLUB_MEETING_ROOM", "Room 7");
    const now = at("2027-01-04", "12:00");
    await addMeeting("2027-01-05", { title: "Kickoff" });
    await addMeeting("2027-01-12", { location: "School library" });
    const feed = await buildCalendarFeed({ site: "" });
    expect(feed.ok && feed.body).toContain(`LOCATION:${CLUB.schedule.location}`);
    expect(feed.ok && feed.body).not.toMatch(/Room 7|library/);

    const member = await createTestUser(t.db);
    const withRoom = `${CLUB.schedule.location}, Room 7`;
    expect((await listMeetingsForMember(member)).map((meeting) => meeting.location)).toEqual([withRoom, "School library"]);
    expect((await getMeetingForMember(member, "2027-01-05"))?.location).toBe(withRoom);
    expect((await getNextMeetingForUser(member, now))?.meeting.location).toBe(withRoom);
    // Staff edit the stored place, so the room never ends up in the database.
    const leader = await createTestUser(t.db, { role: "leader" });
    expect((await getMeetingForStaff(leader, "2027-01-05", { now }))?.meeting.location).toBe(CLUB.schedule.location);
  });

  it("is public-safe: titles, times and cancellations only", async () => {
    await addMeeting("2027-01-05", { agenda: "Secret agenda item", minutes: "Private minutes" });
    await addMeeting("2027-01-12", { status: "cancelled", cancelReason: "Snow day at the school" });
    await addMeeting("2027-01-14", { kind: "special", title: "Volunteer day", location: "Crossroads Park shelter" });

    const feed = await buildCalendarFeed({ site: "https://civic.example" });
    expect(feed.ok).toBe(true);
    if (!feed.ok) return;
    expect(feed.source).toBe("database");
    expect(feed.body).toContain("UID:civic-voices-meeting-2027-01-05@civicvoices");
    expect(feed.body).toContain("STATUS:CANCELLED");
    expect(feed.body).toContain("Civic Voices: Volunteer day");
    expect(feed.body).not.toMatch(/Secret agenda|Private minutes|Snow day|Crossroads Park/);

    const single = await buildCalendarFeed({ date: "2027-01-14", site: "https://civic.example" });
    expect(single.ok && single.body.match(/BEGIN:VEVENT/g)?.length).toBe(1);
    expect(single.ok && single.filename).toBe("civic-voices-meeting-2027-01-14.ics");
    expect(await buildCalendarFeed({ date: "2027-01-06" })).toMatchObject({ ok: false, status: 404 });
    expect(await buildCalendarFeed({ date: "nope" })).toMatchObject({ ok: false, status: 404 });
  });

  it("falls back to the club schedule before the meetings are seeded", async () => {
    const feed = await buildCalendarFeed({ site: "" });
    expect(feed.ok && feed.source).toBe("schedule");
    expect(feed.ok && feed.body.match(/BEGIN:VEVENT/g)?.length).toBe(18);
    expect(feed.ok && feed.body).toContain("Civic Voices club meeting: Slide karaoke");
  });
});

describe("seed", () => {
  const schedule = { dates: ["2027-01-05", "2027-01-12", "2027-01-19"], startTime: "16:20", endTime: "17:20", location: CLUB.schedule.location };
  const now = at("2026-12-06", "12:00");
  const ctx = (env: "development" | "production" = "production", memberId?: string) => ({
    db: t.db,
    env,
    adminId: "",
    demo: memberId ? { memberId } : {},
    log: () => {},
  });

  it("creates every scheduled date once, keeps staff edits, and follows schedule changes for untouched meetings", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const base = { ...ctx(), adminId: admin.id };
    await seedMeetings(base, { schedule, now });
    await seedMeetings(base, { schedule, now });
    expect(await t.db.select().from(meetingsMeetings)).toHaveLength(3);

    const [jan12] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.date, "2027-01-12"));
    await updateMeetingDetails(admin, { meetingId: jan12.id, title: "Guest workshop", startTime: "16:20", endTime: "17:20", location: CLUB.schedule.location }, { now });

    // Jan 12 and Jan 19 leave the schedule, Jan 26 joins it, and the start time moves.
    await seedMeetings(base, { schedule: { ...schedule, dates: ["2027-01-05", "2027-01-26"], startTime: "16:30" }, now });
    const rows = Object.fromEntries((await t.db.select().from(meetingsMeetings)).map((row) => [row.date, row]));
    expect(Object.keys(rows).sort()).toEqual(["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"]);
    expect(rows["2027-01-12"]).toMatchObject({ status: "scheduled", title: "Guest workshop" });
    expect(rows["2027-01-19"]).toMatchObject({ status: "cancelled", cancelReason: SCHEDULE_CANCEL_REASON });
    expect(rows["2027-01-05"].startsAt.getTime()).toBe(at("2027-01-05", "16:30").getTime());

    await seedMeetings(base, { schedule: { ...schedule, dates: ["2027-01-05", "2027-01-19", "2027-01-26"] }, now });
    const [jan19] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.date, "2027-01-19"));
    expect(jan19).toMatchObject({ status: "scheduled", cancelReason: null });
  });

  it("tells people who wanted to come, once, when a date leaves the schedule", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const [going, no] = await Promise.all([createTestUser(t.db), createTestUser(t.db)]);
    const base = { ...ctx(), adminId: admin.id };
    await seedMeetings(base, { schedule, now });
    const [jan12] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.date, "2027-01-12"));
    await setRsvp(going, { meetingId: jan12.id, response: "going" }, { now });
    await setRsvp(no, { meetingId: jan12.id, response: "not_going" }, { now });

    const shorter = { ...schedule, dates: ["2027-01-05", "2027-01-19"] };
    await seedMeetings(base, { schedule: shorter, now });
    await seedMeetings(base, { schedule: shorter, now });
    expect(await notificationsFor(going.id, "meeting_cancelled")).toMatchObject([{ title: "No meeting on Tue, Jan 12", body: SCHEDULE_CANCEL_REASON }]);
    expect(await notificationsFor(no.id, "meeting_cancelled")).toHaveLength(0);
  });

  it("adds demo data only in development", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const member = await createTestUser(t.db);
    await seedMeetings({ ...ctx("production", member.id), adminId: admin.id }, { schedule, now });
    expect(await t.db.select().from(meetingsRsvps)).toHaveLength(0);
    await seedMeetings({ ...ctx("development", member.id), adminId: admin.id }, { schedule, now });
    await seedMeetings({ ...ctx("development", member.id), adminId: admin.id }, { schedule, now });
    expect(await t.db.select().from(meetingsRsvps)).toHaveLength(1);
    const [first] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.date, "2027-01-05"));
    expect(await ledgerFor(member.id, "meeting_rsvp")).toHaveLength(0);
    expect(first).toMatchObject({ title: "Kickoff and quick debates", agenda: expect.stringContaining("Mini-debates (30 min)") });
  });

  it("brings a new plan to meetings nobody edited, and leaves the others alone", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const base = { ...ctx(), adminId: admin.id };
    await seedMeetings(base, { schedule: { ...schedule, plan: () => ({ title: DEFAULT_MEETING_TITLE, agenda: "" }) }, now });
    const [jan12] = await t.db.select().from(meetingsMeetings).where(eq(meetingsMeetings.date, "2027-01-12"));
    await updateMeetingNotes(admin, { meetingId: jan12.id, field: "agenda", body: "Our own agenda" }, { now });

    await seedMeetings(base, { schedule, now: at("2027-01-06", "12:00") });
    const rows = Object.fromEntries((await t.db.select().from(meetingsMeetings)).map((row) => [row.date, row]));
    expect(rows["2027-01-05"]).toMatchObject({ title: DEFAULT_MEETING_TITLE, agenda: "" }); // already over
    expect(rows["2027-01-12"]).toMatchObject({ title: "Slide karaoke", agenda: "Our own agenda" }); // nobody chose the old title
    expect(rows["2027-01-19"]).toMatchObject({ title: "Pitch challenge", agenda: expect.stringContaining("Sell me this") });
  });
});
