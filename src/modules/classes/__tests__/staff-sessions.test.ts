import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { ledger, rateLimits, user, userBadges } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { addDays } from "@/lib/dates";
import { markAllRead } from "@/lib/notifications";
import { clubDayKey, formatClub } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { CLASS_LIMITS } from "../constants";
import { classesAssignments, classesAttendance, classesMaterials, classesMembers, classesSessions } from "../schema";
import { createAssignmentAction, createSessionsAction } from "../staff/actions";
import { STAFF_LIMITS } from "../staff/constants";
import {
  cancelSession,
  createClass,
  createMaterial,
  createSessions,
  deleteSession,
  markAttendance,
  markEveryonePresent,
  postUpdate,
  restoreSession,
  updateSession,
  updateSessionNotes,
} from "../staff/mutations";
import { getOverview, getPeople, getSession } from "../staff/queries";
import { addAssignment, addSession, addWork, hours, inbox, NOW, setupClass } from "../staff/__tests__/fixtures";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));

const t = setupTestDb();

const clock = { startTime: "16:30", endTime: "17:30" };
const at = { now: NOW };

async function xpFor(userId: string) {
  const rows = await t.db.select().from(ledger).where(eq(ledger.userId, userId));
  return rows.filter((row) => row.reason === "class_attend" && row.currency === "xp").map((row) => row.amount);
}

describe("adding sessions", () => {
  it("repeats weekly at the same club time across daylight saving and keeps counting the titles", async () => {
    const s = await setupClass(t.db);
    await addSession(t.db, s.klass.id, { title: "Workshop 4" });
    const series = { classId: s.klass.id, title: "Workshop", date: "2027-03-09", ...clock, weeks: "3", numbered: "on" };
    const { ids } = await createSessions(s.teacher, series, at);
    const rows = await t.db.select().from(classesSessions).orderBy(classesSessions.startsAt);
    const added = rows.filter((row) => ids.includes(row.id));
    expect(added.map((row) => [row.title, formatClub(row.startsAt, "yyyy-MM-dd HH:mm")])).toEqual([
      ["Workshop 5", "2027-03-09 16:30"],
      ["Workshop 6", "2027-03-16 16:30"],
      ["Workshop 7", "2027-03-23 16:30"],
    ]);
    // Daylight saving starts on March 14, so the instant moves by an hour.
    expect(added.map((row) => row.startsAt.toISOString().slice(11, 16))).toEqual(["00:30", "23:30", "23:30"]);
  });

  it("refuses clashes, times that don't work, and dates far away", async () => {
    const s = await setupClass(t.db);
    const one = { classId: s.klass.id, title: "Workshop", date: "2027-01-19", ...clock };
    await createSessions(s.teacher, one, at);
    await expect(createSessions(s.teacher, { ...one, date: "2027-01-12", weeks: 2 }, at)).rejects.toThrow("already starts on Tue, Jan 19");
    await expect(createSessions(s.teacher, { ...one, endTime: "16:00" }, at)).rejects.toThrow("after it starts");
    await expect(createSessions(s.teacher, { ...one, date: "2029-01-19" }, at)).rejects.toThrow("within the next year");
    await expect(createSessions(s.teacher, { ...one, date: "2027-02-30" }, at)).rejects.toThrow("valid date");
    await expect(createSessions(s.teacher, { ...one, weeks: 21 }, at)).rejects.toThrow("1 to 20 weeks");
    expect(await t.db.select().from(classesSessions)).toHaveLength(1);
  });
});

const sessionForm = (session: typeof classesSessions.$inferSelect, extra: Record<string, string> = {}) => ({
  classId: session.classId,
  sessionId: session.id,
  title: session.title,
  date: formatClub(session.startsAt, "yyyy-MM-dd"),
  startTime: formatClub(session.startsAt, "HH:mm"),
  endTime: formatClub(session.endsAt, "HH:mm"),
  location: session.location,
  onlineUrl: session.onlineUrl ?? "",
  ...extra,
});

it("lets a teacher plan a whole term in one sitting, and then move it to another room", async () => {
  const s = await setupClass(t.db);
  vi.mocked(requireUser).mockResolvedValue(s.teacher);
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries({ classId: s.klass.id, ...fields })) data.set(name, value);
    return data;
  };
  for (let week = 1; week <= 12; week++) {
    const date = addDays(clubDayKey(new Date()), week * 7);
    expect(await createSessionsAction(null, form({ title: `Week ${week}`, date, ...clock }))).toMatchObject({ ok: true });
    expect(await createAssignmentAction(null, form({ title: `Homework ${week}`, publish: "on" }))).toMatchObject({ ok: true });
  }
  for (const session of await t.db.select().from(classesSessions)) {
    expect(await updateSession(s.teacher, sessionForm(session, { location: "Library" }))).toMatchObject({ notified: 2 });
  }
  expect(await postUpdate(s.teacher, { classId: s.klass.id, body: "We meet in the library from now on." })).toMatchObject({ notified: 2 });
});

describe("telling students", () => {
  it("replaces an unread notice about the same session instead of piling up", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id);
    const other = await addSession(t.db, s.klass.id, { title: "Other session", startsAt: hours(72) });
    const ref = { classId: s.klass.id, sessionId: session.id };
    const titles = async () => (await inbox(t.db, s.student.id)).map((n) => n.title);
    await cancelSession(s.teacher, { ...ref, sessionId: other.id, reason: "The room is flooded." }, at);
    for (let round = 0; round < 3; round++) {
      await cancelSession(s.teacher, { ...ref, reason: "The room is flooded." }, at);
      await restoreSession(s.teacher, ref, at);
    }
    expect(await titles()).toEqual(["Cancelled: Other session on Fri, Jan 15", "Back on: Workshop on Thu, Jan 14"]);

    // What a student has read stays. A new place never takes the place of an unread new time.
    await markAllRead(s.student.id);
    const change = async (extra: Record<string, string>) => {
      const [now] = await t.db.select().from(classesSessions).where(eq(classesSessions.id, session.id));
      await updateSession(s.teacher, sessionForm(now, extra), at);
    };
    await change({ startTime: "15:00", endTime: "16:00" });
    await change({ location: "Gym" });
    await change({ location: "Library" });
    expect(await titles()).toEqual(["Cancelled: Other session on Fri, Jan 15", "Back on: Workshop on Thu, Jan 14", "Moved: Workshop", "New place: Workshop"]);
    expect((await inbox(t.db, s.student.id)).at(-1)?.body).toContain("Library");
  });

  it("makes teachers wait at an hourly limit per class, with one of its own for cancellations, but never the advisor", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id);
    const ref = { classId: s.klass.id, sessionId: session.id };
    const { noticesPerHour, cancellationsPerHour } = STAFF_LIMITS;
    for (let n = 1; n <= noticesPerHour; n++) {
      await postUpdate(n % 2 ? s.teacher : s.coTeacher, { classId: s.klass.id, body: `Update ${n}` });
    }
    const move = (by: { id: string }) => updateSession(by, sessionForm(session, { location: "Library" }), at);
    await expect(move(s.teacher)).rejects.toThrow(/^Nothing was changed\. .* Try again in 60 minutes, or ask the advisor if it can't wait\.$/);
    expect((await getSession(s.teacher, s.klass.id, session.id))?.session.location).toBe("");
    expect((await inbox(t.db, s.student.id)).map((n) => n.body)).toEqual([`Update ${noticesPerHour}`]);

    await expect(move(s.admin)).resolves.toMatchObject({ notified: 2 });
    await expect(cancelSession(s.teacher, { ...ref, reason: "The room is flooded." }, at)).resolves.toEqual({ notified: 2 });
    expect((await inbox(t.db, s.student.id)).at(-1)?.title).toBe("Cancelled: Workshop on Thu, Jan 14");
    // Both count, and a teacher can't undo the cancellation to send another one.
    await expect(restoreSession(s.teacher, ref, at)).rejects.toThrow("Nothing was changed");
    const counts = (await t.db.select().from(rateLimits)).map((row) => row.count).sort((a, b) => a - b);
    expect(counts).toEqual([1, noticesPerHour + 2]);

    // Adding sessions only to call them off again ends somewhere, too.
    await t.db.update(rateLimits).set({ count: cancellationsPerHour });
    const next = await addSession(t.db, s.klass.id, { startsAt: hours(72) });
    const callOff = (by: { id: string }) => cancelSession(by, { classId: s.klass.id, sessionId: next.id, reason: "The room is flooded." }, at);
    await expect(callOff(s.teacher)).rejects.toThrow(`sent its students ${cancellationsPerHour} cancellations within an hour`);
    await expect(callOff(s.admin)).resolves.toEqual({ notified: 2 });
    await t.db.update(rateLimits).set({ windowStart: new Date(Date.now() - 3_600_000) });
    await expect(restoreSession(s.teacher, ref, at)).resolves.toEqual({ notified: 2 });
  });
});

describe("changing sessions", () => {
  it("tells students about a new time or place while the session is still ahead", async () => {
    const s = await setupClass(t.db);
    const ahead = await addSession(t.db, s.klass.id);
    const past = await addSession(t.db, s.klass.id, { startsAt: hours(-72) });
    expect(await updateSession(s.teacher, sessionForm(ahead, { title: "Hooks workshop", onlineUrl: "https://meet.example.org/a" }), at)).toMatchObject({ notified: 0 });
    expect(await updateSession(s.teacher, sessionForm(ahead, { date: "2027-01-20", startTime: "15:00", endTime: "16:00" }), at)).toMatchObject({ notified: 2 });
    expect(await updateSession(s.teacher, sessionForm(past, { startTime: "10:00", endTime: "11:00" }), at)).toMatchObject({ changed: ["time"], notified: 0 });
    const [notice] = await inbox(t.db, s.student.id);
    expect(notice).toMatchObject({
      type: "class_session_moved",
      body: "Speech lab · Now Wed, Jan 20 · 3:00–4:00 PM · Room 12",
      href: `/classes/${s.klass.id}/sessions/${ahead.id}`,
    });
    // Naming the usual room explicitly isn't a new place.
    const [now] = await t.db.select().from(classesSessions).where(eq(classesSessions.id, ahead.id));
    expect(await updateSession(s.teacher, sessionForm(now, { location: "Room 12" }), at)).toMatchObject({ changed: ["place"], notified: 0 });
    expect(await updateSession(s.teacher, sessionForm(now, { location: "Library" }), at)).toMatchObject({ notified: 2 });
  });

  it("won't move a session with attendance to a later time", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-1) });
    const ref = { classId: s.klass.id, sessionId: session.id };
    await markAttendance(s.teacher, { ...ref, userId: s.student.id, status: "absent" }, at);
    await expect(updateSession(s.teacher, sessionForm(session, { date: "2027-01-19" }), at)).rejects.toThrow("Attendance is already marked");
    await markAttendance(s.teacher, { ...ref, userId: s.student.id, status: null }, at);
    await expect(updateSession(s.teacher, sessionForm(session, { date: "2027-01-19" }), at)).resolves.toMatchObject({ notified: 2 });
  });

  it("cancels with a reason, restores, and deletes without touching materials or assignments", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id);
    const ref = { classId: s.klass.id, sessionId: session.id };
    await createMaterial(s.teacher, { classId: s.klass.id, kind: "page", title: "Notes", body: "Read this.", sessionId: session.id });
    await addAssignment(t.db, s.klass.id, { sessionId: session.id });

    await expect(cancelSession(s.teacher, { ...ref, reason: " " }, at)).rejects.toThrow("Tell students why");
    expect(await cancelSession(s.teacher, { ...ref, reason: "The room is flooded." }, at)).toEqual({ notified: 2 });
    await expect(cancelSession(s.teacher, { ...ref, reason: "Again" }, at)).rejects.toThrow("already cancelled");
    expect(await restoreSession(s.coTeacher, ref, at)).toEqual({ notified: 2 });
    expect((await inbox(t.db, s.student.id)).map((n) => n.type)).toEqual(["class_session_restored"]);
    expect(await inbox(t.db, s.coTeacher.id)).toHaveLength(0);

    await deleteSession(s.teacher, ref);
    expect((await t.db.select().from(classesMaterials)).map((row) => row.sessionId)).toEqual([null]);
    expect((await t.db.select().from(classesAssignments)).map((row) => row.sessionId)).toEqual([null]);
    expect(await inbox(t.db, s.student.id)).toHaveLength(1);
  });

  it("stores a form's line breaks as the page shows them, counted once towards the limit", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id);
    const typed = "a\n".repeat(CLASS_LIMITS.sessionNotes / 2 - 1) + "ab";
    await updateSessionNotes(s.teacher, { classId: s.klass.id, sessionId: session.id, field: "plan", body: typed.replaceAll("\n", "\r\n") });
    expect((await getSession(s.teacher, s.klass.id, session.id))?.session.plan).toBe(typed);
  });

  it("only touches sessions of its own class", async () => {
    const s = await setupClass(t.db);
    const other = await createClass(s.teacher, { title: "Other class", summary: "Another one." });
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-1) });
    const foreign = { classId: other.id, sessionId: session.id };
    await expect(updateSessionNotes(s.teacher, { ...foreign, field: "plan", body: "Hi" })).rejects.toThrow("isn't in this class");
    await expect(cancelSession(s.teacher, { ...foreign, reason: "No room" }, at)).rejects.toThrow("isn't in this class");
    await expect(markEveryonePresent(s.teacher, foreign, at)).rejects.toThrow("isn't in this class");
    expect(await getSession(s.teacher, other.id, session.id)).toBeNull();
  });
});

describe("attendance", () => {
  it("opens 30 minutes before the start and stays closed for cancelled sessions", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(1) });
    const mark = { classId: s.klass.id, sessionId: session.id, userId: s.student.id, status: "present" };
    await expect(markAttendance(s.teacher, mark, { now: hours(0.49) })).rejects.toThrow("Attendance opens Tuesday, January 12 at 12:30 PM");
    await expect(markAttendance(s.teacher, mark, { now: hours(0.5) })).resolves.toMatchObject({ changed: true });
    await markAttendance(s.teacher, { ...mark, status: null }, { now: hours(0.6) });
    await cancelSession(s.teacher, { classId: s.klass.id, sessionId: session.id, reason: "No room" }, at);
    await expect(markAttendance(s.teacher, mark, { now: hours(2) })).rejects.toThrow("cancelled");
  });

  it("rewards being there once per session, and keeps the reward when the mark is corrected", async () => {
    const s = await setupClass(t.db);
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-1) });
    const mark = (status: string | null) => markAttendance(s.teacher, { classId: s.klass.id, sessionId: session.id, userId: s.student.id, status }, at);
    expect(await mark("absent")).toMatchObject({ xp: 0 });
    expect(await xpFor(s.student.id)).toEqual([]);
    expect(await mark("late")).toMatchObject({ xp: 25 });
    expect(await mark("late")).toMatchObject({ changed: false, xp: 0 });
    await mark("excused");
    await mark(null);
    expect(await mark("present")).toMatchObject({ xp: 0 });
    expect(await xpFor(s.student.id)).toEqual([25]);
    expect((await t.db.select().from(userBadges).where(eq(userBadges.userId, s.student.id))).map((row) => row.badgeId)).toContain("first-class");
    await expect(cancelSession(s.teacher, { classId: s.klass.id, sessionId: session.id, reason: "No room" }, at)).rejects.toThrow("1 student is marked present or late");
  });

  it("marks everyone who has no mark yet, except paused accounts, and only students of the class", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: s.outsider.id, role: "student" });
    await t.db.update(user).set({ banned: true }).where(eq(user.id, s.outsider.id));
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-1) });
    const target = { ...ref, sessionId: session.id };
    await markAttendance(s.teacher, { ...target, userId: s.classmate.id, status: "excused" }, at);
    expect(await markEveryonePresent(s.teacher, target, at)).toEqual({ marked: 1 });
    expect(await markEveryonePresent(s.teacher, target, at)).toEqual({ marked: 0 });
    const roster = (await getSession(s.teacher, s.klass.id, session.id))!.roster;
    expect(roster.map((row) => [row.displayName, row.status])).toEqual([
      ["Maya R.", "present"],
      ["Theo B.", "excused"],
      ["Zoe L.", null],
    ]);
    expect(await xpFor(s.student.id)).toEqual([25]);
    await expect(markAttendance(s.teacher, { ...target, userId: s.otherLeader.id, status: "present" }, at)).rejects.toThrow("aren't a student");
    await expect(markAttendance(s.teacher, { ...target, userId: s.coTeacher.id, status: "present" }, at)).rejects.toThrow("aren't a student");
  });

  it("leaves cancelled sessions and people who left out of the numbers, but keeps their record", async () => {
    const s = await setupClass(t.db);
    const held = await addSession(t.db, s.klass.id, { startsAt: hours(-48) });
    const cancelled = await addSession(t.db, s.klass.id, { startsAt: hours(-24), status: "cancelled", cancelReason: "Snow" });
    const missed = await addSession(t.db, s.klass.id, { startsAt: hours(-3), title: "Unmarked" });
    const mark = (sessionId: string, userId: string, status: "present" | "absent" | "excused") => ({ sessionId, userId, status });
    await t.db.insert(classesAttendance).values([
      mark(held.id, s.student.id, "present"),
      mark(cancelled.id, s.student.id, "absent"),
      mark(held.id, s.classmate.id, "absent"),
    ]);
    await t.db.delete(classesMembers).where(eq(classesMembers.userId, s.classmate.id));
    await addWork(t.db, (await addAssignment(t.db, s.klass.id)).id, s.classmate.id);

    const [student] = (await getPeople(s.teacher, s.klass.id, at)).students;
    expect(student.attendance).toEqual({ present: 1, late: 0, excused: 0, absent: 0 });
    const overview = await getOverview(s.teacher, s.klass.id, at);
    expect(overview.stats).toMatchObject({ students: 1, attendance: 100, waiting: 0 });
    expect(overview.unmarked.map((session) => session.id)).toEqual([missed.id]);
    expect((await getSession(s.teacher, s.klass.id, held.id))!.roster.map((row) => [row.displayName, row.enrolled])).toEqual([
      ["Maya R.", true],
      ["Theo B.", false],
    ]);
  });
});
