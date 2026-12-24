import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { auditLog, learnCourses, ledger, notifications, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { calendarSource } from "../calendar-source";
import {
  classesAssignments,
  classesAttendance,
  classesClasses,
  classesMaterials,
  classesMembers,
  classesSessions,
  classesSubmissions,
  classesUpdates,
} from "../schema";
import { searchSources } from "../search";
import { dueText } from "../service";
import {
  joinClassWithCode,
  joinOpenClass,
  leaveClass,
  previewClassByCode,
  saveDraft as saveDraftFor,
  takeBackWork as takeBackWorkFor,
  turnInWork as turnInWorkFor,
} from "../student/mutations";
import {
  getClassAbout,
  getClassAssignment,
  getClassesHome,
  getClassMaterial,
  getClassNav,
  getClassOverview,
  getClassPeople,
  getClassSession,
  getClassTodos,
  getClassView,
  getMyGrades,
  listClassAssignments,
  listClassMaterials,
  listClassSessions,
} from "../student/queries";
import { workHeading, workVersion } from "../student/service";

const t = setupTestDb();

const NOW = new Date("2027-01-12T20:00:00Z");
const hours = (n: number) => new Date(NOW.getTime() + n * 3_600_000);
const days = (n: number) => hours(n * 24);
const at = (now: Date) => ({ now });

const CODE = "K7Q2M9";
const ROOM = "https://meet.example.org/speak-up-room";

let teacher: SessionUser;
let maya: SessionUser;
let leo: SessionUser;
let outsider: SessionUser;

beforeEach(async () => {
  teacher = await createTestUser(t.db, { role: "leader", displayName: "Tara T." });
  maya = await createTestUser(t.db, { displayName: "Maya R." });
  leo = await createTestUser(t.db, { displayName: "Leo K." });
  outsider = await createTestUser(t.db, { displayName: "Olive O." });
});

async function addClass(values: Partial<typeof classesClasses.$inferInsert> = {}, students: SessionUser[] = [maya, leo], teachers: SessionUser[] = [teacher]) {
  const [klass] = await t.db
    .insert(classesClasses)
    .values({ title: "Speak Up Lab", summary: "Short talks, real feedback.", status: "active", joinCode: CODE, onlineUrl: ROOM, location: "Room 204", ...values })
    .returning();
  const members = [...teachers.map((person) => ({ person, role: "teacher" as const })), ...students.map((person) => ({ person, role: "student" as const }))];
  if (members.length) await t.db.insert(classesMembers).values(members.map(({ person, role }) => ({ classId: klass.id, userId: person.id, role })));
  return klass;
}

async function addAssignment(classId: string, values: Partial<typeof classesAssignments.$inferInsert> = {}) {
  const [row] = await t.db
    .insert(classesAssignments)
    .values({ classId, title: "Outline your talk", instructions: "One idea, two reasons.", points: 10, dueAt: days(2), status: "published", ...values })
    .returning();
  return row;
}

async function addSession(classId: string, startsAt: Date, values: Partial<typeof classesSessions.$inferInsert> = {}) {
  const [row] = await t.db
    .insert(classesSessions)
    .values({ classId, title: "Finding your hook", startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000), ...values })
    .returning();
  return row;
}

const submissionOf = async (assignmentId: string, person: SessionUser) =>
  (await t.db.select().from(classesSubmissions).where(and(eq(classesSubmissions.assignmentId, assignmentId), eq(classesSubmissions.userId, person.id))))[0];

/** What the teacher's console writes: a private grade, or the grade with the work handed back. */
async function grade(assignmentId: string, person: SessionUser, when: Date, values: { score: number; feedback: string; returned: boolean }) {
  const { returned, ...result } = values;
  await t.db
    .update(classesSubmissions)
    .set({ ...result, gradedBy: teacher.id, gradedAt: when, updatedAt: when, ...(returned ? { status: "returned" as const, returnedAt: when } : {}) })
    .where(and(eq(classesSubmissions.assignmentId, assignmentId), eq(classesSubmissions.userId, person.id)));
}

/** `basedOn`: the version or versions of the stored text this edit builds on. */
const work = (classId: string, assignmentId: string, body: string, basedOn: string | string[] = [], linkUrl = "") => ({
  classId,
  assignmentId,
  body,
  linkUrl,
  basedOn: [basedOn].flat(),
});
const versionOf = (body: string) => workVersion({ body, linkUrl: null });

/** Like the page does: every change names the account the page was opened with. */
const opened = (viewer: SessionUser, input: object) => ({ account: viewer.id, ...input });
type When = { now?: Date };
const trySave = (viewer: SessionUser, input: object, when?: When) => saveDraftFor(viewer, opened(viewer, input), when);
async function saveDraft(viewer: SessionUser, input: object, when?: When) {
  const result = await trySave(viewer, input, when);
  if (result.status !== "saved") throw new Error("Other text is stored.");
  return result;
}
const turnInWork = (viewer: SessionUser, input: object, when?: When) => turnInWorkFor(viewer, opened(viewer, input), when);
const takeBackWork = (viewer: SessionUser, input: object, when?: When) => takeBackWorkFor(viewer, opened(viewer, input), when);
const noticesFor = (person: SessionUser) =>
  t.db.select().from(notifications).where(and(eq(notifications.userId, person.id), eq(notifications.type, "class_turned_in")));

describe("what a student can see", () => {
  it("shows only their own work, and a grade only once it is returned", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    await turnInWork(maya, work(klass.id, assignment.id, "Maya's outline"), at(NOW));
    await turnInWork(leo, work(klass.id, assignment.id, "Leo's outline"), at(NOW));
    await grade(assignment.id, maya, hours(1), { score: 7.5, feedback: "Lead with the story.", returned: false });
    await grade(assignment.id, leo, hours(1), { score: 9, feedback: "Great hook.", returned: true });

    const pagesFor = async (viewer: SessionUser) => ({
      assignment: await getClassAssignment(viewer, klass.id, assignment.id, hours(2)),
      list: await listClassAssignments(viewer, klass.id, hours(2)),
      overview: await getClassOverview(viewer, klass.id, hours(2)),
      grades: await getMyGrades(viewer, klass.id, hours(2)),
      home: await getClassesHome(viewer, hours(2)),
    });

    const forMaya = await pagesFor(maya);
    expect(forMaya.assignment?.work).toMatchObject({ status: "submitted", body: "Maya's outline", returned: null });
    expect(forMaya.grades).toMatchObject({ average: null, scored: 0 });
    const sent = JSON.stringify(forMaya);
    for (const secret of ["7.5", "Lead with the story", "Leo's outline", "Great hook"]) expect(sent).not.toContain(secret);

    const forLeo = await pagesFor(leo);
    expect(forLeo.assignment?.work?.returned).toMatchObject({ score: 9, feedback: "Great hook.", by: "Tara T." });
    expect(forLeo.grades).toMatchObject({ average: 90, scored: 1 });
    expect(forLeo.overview?.returned).toMatchObject([{ title: "Outline your talk", score: 9, points: 10 }]);
    expect(JSON.stringify(forLeo)).not.toContain("Maya's outline");

    await grade(assignment.id, maya, hours(3), { score: 7.5, feedback: "Lead with the story.", returned: true });
    expect((await getClassAssignment(maya, klass.id, assignment.id, hours(4)))?.work?.returned).toMatchObject({ score: 7.5, feedback: "Lead with the story." });
  });

  it("shows their own attendance and nobody else's", async () => {
    const klass = await addClass();
    const first = await addSession(klass.id, days(-7), { title: "Week 1" });
    const second = await addSession(klass.id, days(-1), { title: "Week 2" });
    await t.db.insert(classesAttendance).values([
      { sessionId: first.id, userId: maya.id, status: "late" },
      { sessionId: second.id, userId: maya.id, status: "excused" },
      { sessionId: first.id, userId: leo.id, status: "absent" },
    ]);
    expect((await listClassSessions(maya, klass.id, NOW))?.map((session) => session.attendance)).toEqual(["late", "excused"]);
    expect((await getMyGrades(maya, klass.id, NOW))?.attendance).toEqual({ attended: 1, expected: 1, excused: 1 });
    expect((await getMyGrades(leo, klass.id, NOW))?.attendance).toEqual({ attended: 0, expected: 1, excused: 0 });
    // The teacher has the gradebook; the student pages never show them anyone's results.
    expect(await getMyGrades(teacher, klass.id, NOW)).toBeNull();
    expect((await listClassSessions(teacher, klass.id, NOW))?.every((session) => session.attendance === null)).toBe(true);
  });

  it("sends the online room only while it is open, and the join code never", async () => {
    const klass = await addClass();
    const session = await addSession(klass.id, hours(1));
    const online = await addSession(klass.id, days(3), { onlineUrl: "https://other.example.org/x", location: "" });
    const everything = async (now: Date) =>
      JSON.stringify([
        await getClassesHome(maya, now),
        await getClassOverview(maya, klass.id, now),
        await getClassSession(maya, klass.id, session.id, now),
        await getClassNav(maya, klass.id, now),
        await getClassPeople(maya, klass.id),
        await getClassesHome(teacher, now),
        await getClassView(teacher, klass.id),
      ]);

    const before = await everything(NOW);
    expect(before).not.toContain(ROOM);
    expect(before).not.toContain(CODE);
    expect(before).not.toContain("@users.civicvoices.invalid");
    expect(await getClassSession(maya, klass.id, session.id, NOW)).toMatchObject({ phase: "upcoming", roomHost: "meet.example.org", roomUrl: null, place: "Room 204" });

    // 15 minutes before the start.
    expect(await getClassSession(maya, klass.id, session.id, hours(0.75))).toMatchObject({ phase: "soon", roomUrl: ROOM });
    expect((await getClassNav(maya, klass.id, hours(1.5)))?.live).toMatchObject({ phase: "live", roomUrl: ROOM });
    expect(await everything(hours(1.5))).not.toContain(CODE);
    expect(await getClassSession(maya, klass.id, session.id, hours(2))).toMatchObject({ phase: "ended", roomUrl: null });
    expect(await getClassSession(maya, klass.id, online.id, NOW)).toMatchObject({ roomHost: "other.example.org", roomUrl: null });

    await t.db.update(classesClasses).set({ status: "archived" }).where(eq(classesClasses.id, klass.id));
    expect(await getClassSession(maya, klass.id, session.id, hours(1.5))).toMatchObject({ roomUrl: null });
  });

  it("keeps outsiders out, and only shows open classes to people who may join", async () => {
    const klass = await addClass({ enrollment: "code" });
    const session = await addSession(klass.id, hours(1));
    const assignment = await addAssignment(klass.id);
    const [material] = await t.db.insert(classesMaterials).values({ classId: klass.id, kind: "page", title: "Story map", body: "Private notes" }).returning();
    const everyRead = (viewer: SessionUser) =>
      Promise.all([
        getClassOverview(viewer, klass.id, NOW),
        getClassSession(viewer, klass.id, session.id, NOW),
        getClassAssignment(viewer, klass.id, assignment.id, NOW),
        getClassMaterial(viewer, klass.id, material.id),
        listClassMaterials(viewer, klass.id),
        getClassPeople(viewer, klass.id),
        getMyGrades(viewer, klass.id, NOW),
      ]);

    expect(await getClassView(outsider, klass.id)).toBeNull();
    expect((await everyRead(outsider)).every((result) => result === null)).toBe(true);

    await t.db.update(classesClasses).set({ enrollment: "open" }).where(eq(classesClasses.id, klass.id));
    // Queries memoize access per request; outside a request every call reads again.
    expect(await getClassView(outsider, klass.id)).toMatchObject({ kind: "about" });
    const about = await getClassAbout(outsider, klass.id);
    expect(about).toMatchObject({ students: 2, gate: { ok: true }, teachers: [{ displayName: "Tara T." }] });
    expect(JSON.stringify(about)).not.toMatch(/Room 204|meet\.example\.org|K7Q2M9|Maya/);
    expect((await everyRead(outsider)).every((result) => result === null)).toBe(true);

    await t.db.update(classesClasses).set({ status: "draft" }).where(eq(classesClasses.id, klass.id));
    expect(await getClassView(outsider, klass.id)).toBeNull();
    expect(await getClassView(maya, klass.id)).toBeNull();
    expect((await getClassesHome(maya, NOW)).enrolled).toEqual([]);
    expect(await getClassView(teacher, klass.id)).toMatchObject({ kind: "staff" });
  });

  it("never opens another class's session, assignment or material by id", async () => {
    const mine = await addClass();
    const other = await addClass({ title: "Debate Club", joinCode: "ZZZZZZ" }, [leo]);
    const session = await addSession(other.id, hours(1));
    const assignment = await addAssignment(other.id);
    const [material] = await t.db.insert(classesMaterials).values({ classId: other.id, kind: "page", title: "Rules", body: "…" }).returning();
    expect(await getClassSession(maya, mine.id, session.id, NOW)).toBeNull();
    expect(await getClassAssignment(maya, mine.id, assignment.id, NOW)).toBeNull();
    expect(await getClassMaterial(maya, mine.id, material.id)).toBeNull();
    await expect(saveDraft(maya, work(mine.id, assignment.id, "x"), at(NOW))).rejects.toThrow("isn't available");
    await expect(turnInWork(maya, work(other.id, assignment.id, "x"), at(NOW))).rejects.toThrow("isn't available");
    expect(await t.db.select().from(classesSubmissions)).toHaveLength(0);
  });

  it("lists active teachers and classmates only, and hides draft assignments", async () => {
    const paused = await createTestUser(t.db, { displayName: "Paused P.", banned: true });
    const formerLeader = await createTestUser(t.db, { displayName: "Former F." });
    const klass = await addClass({}, [maya, leo, paused], [teacher, formerLeader]);
    await addAssignment(klass.id, { title: "Still secret", status: "draft" });
    expect(await getClassPeople(maya, klass.id)).toMatchObject({ teachers: [{ displayName: "Tara T." }], students: [{ displayName: "Leo K." }, { displayName: "Maya R." }] });
    expect(await listClassAssignments(maya, klass.id, NOW)).toEqual([]);
  });

  it("only links materials to safe addresses", async () => {
    const klass = await addClass();
    await t.db.insert(classesMaterials).values([
      { classId: klass.id, kind: "link", title: "Guide", url: "https://www.example.org/guide", position: 1 },
      { classId: klass.id, kind: "link", title: "Bad link", url: "javascript:alert(1)", position: 2 },
      { classId: klass.id, kind: "lesson", title: "Lesson", href: "//evil.example.org", position: 3 },
    ]);
    expect((await listClassMaterials(maya, klass.id))?.map(({ href, host }) => [href, host])).toEqual([
      ["https://www.example.org/guide", "example.org"],
      [null, null],
      [null, null],
    ]);
  });
});

describe("joining and leaving", () => {
  it("joins with a typed code after a preview that gives nothing private away", async () => {
    const klass = await addClass({ scheduleNote: "Wednesdays" });
    const preview = await previewClassByCode(outsider, " k7q-2m9 ");
    expect(preview).toMatchObject({ status: "found", member: null, preview: { klass: { title: "Speak Up Lab", scheduleNote: "Wednesdays" }, students: 2 } });
    expect(JSON.stringify(preview)).not.toMatch(/Room 204|meet\.example\.org|Maya|K7Q2M9/);

    expect(await joinClassWithCode(outsider, CODE)).toEqual({ classId: klass.id, title: "Speak Up Lab", joined: true });
    expect(await joinClassWithCode(outsider, CODE)).toMatchObject({ joined: false });
    expect(await getClassView(outsider, klass.id)).toMatchObject({ kind: "student" });
    expect(await previewClassByCode(outsider, CODE)).toMatchObject({ status: "found", member: "student" });
    const audits = await t.db.select().from(auditLog).where(eq(auditLog.action, "class.joined"));
    expect(audits).toMatchObject([{ actorId: outsider.id, targetId: klass.id, meta: { via: "code" } }]);
  });

  it("answers wrong codes and classes that don't take them the same way, ten times at most", async () => {
    await addClass({ enrollment: "closed", joinCode: "AAAAAA" });
    await addClass({ status: "draft", joinCode: "BBBBBB" });
    await addClass({ status: "archived", joinCode: "CCCCCC" });
    await addClass();
    const answers = new Set<string>();
    for (const code of ["AAAAAA", "BBBBBB", "CCCCCC", "DDDDDD"]) {
      const preview = await previewClassByCode(outsider, code);
      if (preview.status === "refused") answers.add(preview.reason);
      await joinClassWithCode(outsider, code).catch((error: Error) => answers.add(error.message));
    }
    expect([...answers]).toEqual(["That code doesn't match a class you can join. Check it with your teacher and try again."]);

    // Right codes and codes that can't exist don't use up tries.
    expect(await previewClassByCode(outsider, CODE)).toMatchObject({ status: "found" });
    await expect(joinClassWithCode(outsider, "K7Q")).rejects.toThrow("6-character code");
    await Promise.allSettled(Array.from({ length: 6 }, () => joinClassWithCode(outsider, "EEEEEE")));
    await expect(joinClassWithCode(outsider, CODE)).rejects.toThrow("a lot of tries");
    expect(await previewClassByCode(outsider, CODE)).toMatchObject({ status: "refused", reason: expect.stringContaining("a lot of tries") });
    // Someone else isn't affected.
    await expect(joinClassWithCode(await createTestUser(t.db), CODE)).resolves.toMatchObject({ joined: true });
  });

  it("never lets a class grow past its size", async () => {
    const klass = await addClass({ enrollment: "open", capacity: 4 });
    const others = await Promise.all(Array.from({ length: 5 }, () => createTestUser(t.db)));
    const results = await Promise.allSettled(others.map((person) => joinOpenClass(person, { classId: klass.id })));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({ reason: { message: expect.stringContaining("full") } });
    expect(await getClassAbout(others.find((_, index) => results[index].status === "rejected")!, klass.id)).toMatchObject({ students: 4, gate: { ok: false } });
  });

  it("opens a class by its page only when it is open to every member", async () => {
    const klass = await addClass({ enrollment: "code" });
    await expect(joinOpenClass(outsider, { classId: klass.id })).rejects.toThrow("isn't available");
    await expect(joinOpenClass(outsider, { classId: "nope" })).rejects.toThrow("isn't available");
    await t.db.update(classesClasses).set({ enrollment: "open", status: "archived" }).where(eq(classesClasses.id, klass.id));
    await expect(joinOpenClass(outsider, { classId: klass.id })).rejects.toThrow("isn't available");
  });

  it("is for members: guests, paused accounts and the advisor can't, consent-pending members and leaders can", async () => {
    const klass = await addClass({ enrollment: "open" });
    const join = async (person: SessionUser) => joinOpenClass(person, { classId: klass.id });
    await expect(join(await createTestUser(t.db, { role: "guest" }))).rejects.toThrow("club members");
    await expect(join(await createTestUser(t.db, { banned: true }))).rejects.toThrow("sign in again");
    await expect(join(await createTestUser(t.db, { role: "admin" }))).rejects.toThrow("every class");
    await expect(join(await createTestUser(t.db, { ageBand: "under13" }))).resolves.toMatchObject({ joined: true });
    const otherLeader = await createTestUser(t.db, { role: "leader" });
    await expect(join(otherLeader)).resolves.toMatchObject({ joined: true });
    expect(await getClassView(otherLeader, klass.id)).toMatchObject({ kind: "student" });
    // Its own teacher stays a teacher.
    await expect(join(teacher)).resolves.toMatchObject({ joined: false });
  });

  it("gives work and attendance back to a student who rejoins", async () => {
    const klass = await addClass({ enrollment: "open" });
    const session = await addSession(klass.id, days(-1));
    const assignment = await addAssignment(klass.id);
    await saveDraft(maya, work(klass.id, assignment.id, "Half an outline"), at(NOW));
    await t.db.insert(classesAttendance).values({ sessionId: session.id, userId: maya.id, status: "present" });

    await leaveClass(maya, { classId: klass.id });
    expect(await getClassView(maya, klass.id)).toMatchObject({ kind: "about" });
    await expect(saveDraft(maya, work(klass.id, assignment.id, "More"), at(NOW))).rejects.toThrow("isn't available");
    await expect(leaveClass(maya, { classId: klass.id })).rejects.toThrow("isn't available");

    await joinOpenClass(maya, { classId: klass.id });
    expect((await getClassAssignment(maya, klass.id, assignment.id, NOW))?.work?.body).toBe("Half an outline");
    expect((await getMyGrades(maya, klass.id, NOW))?.attendance.attended).toBe(1);

    await t.db.update(classesClasses).set({ status: "archived" }).where(eq(classesClasses.id, klass.id));
    await expect(leaveClass(maya, { classId: klass.id })).rejects.toThrow("has ended");
    expect((await getClassesHome(maya, NOW)).past).toMatchObject([{ klass: { title: "Speak Up Lab" }, as: "student" }]);
  });
});

describe("drafts", () => {
  it("never replaces text from another device that an edit doesn't build on", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const intro = await saveDraft(maya, work(klass.id, assignment.id, "Intro"), at(NOW));
    expect(intro).toMatchObject({ stateChanged: true, version: versionOf("Intro") });
    await saveDraft(maya, work(klass.id, assignment.id, "Eight hundred words", intro.version), at(hours(1)));

    // A laptop that still has "Intro" open. Emptying the text there may not delete it either.
    const stored = { body: "Eight hundred words", linkUrl: null, version: versionOf("Eight hundred words"), savedAt: hours(1).toISOString() };
    for (const body of ["Intro x", ""]) {
      expect(await trySave(maya, work(klass.id, assignment.id, body, intro.version), at(hours(2)))).toEqual({ status: "conflict", stored });
    }
    expect(await submissionOf(assignment.id, maya)).toMatchObject({ body: "Eight hundred words", updatedAt: hours(1) });
    // The student saw both and chose the laptop's.
    await saveDraft(maya, work(klass.id, assignment.id, "Intro x", stored.version), at(hours(3)));
    expect(await submissionOf(assignment.id, maya)).toMatchObject({ body: "Intro x" });
  });

  it("takes a save again when its answer got lost, and what was typed after it", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const intro = await saveDraft(maya, work(klass.id, assignment.id, "Intro"), at(NOW));
    await saveDraft(maya, work(klass.id, assignment.id, "Intro, and more", intro.version), at(hours(1)));
    expect(await saveDraft(maya, work(klass.id, assignment.id, "Intro, and more", intro.version), at(hours(2)))).toMatchObject({
      stateChanged: false,
      savedAt: hours(1).toISOString(),
    });
    await saveDraft(maya, work(klass.id, assignment.id, "Intro, and even more", [intro.version, versionOf("Intro, and more")]), at(hours(3)));
    expect(await submissionOf(assignment.id, maya)).toMatchObject({ body: "Intro, and even more" });
    expect(await t.db.select().from(classesSubmissions)).toHaveLength(1);
  });
  it("goes back to to-do when a first draft is emptied", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const draft = await saveDraft(maya, work(klass.id, assignment.id, "Hm"), at(NOW));
    expect(await saveDraft(maya, work(klass.id, assignment.id, "  \n", draft.version), at(NOW))).toMatchObject({ stateChanged: true });
    expect(await submissionOf(assignment.id, maya)).toBeUndefined();
    expect((await getClassAssignment(maya, klass.id, assignment.id, NOW))?.state).toBe("todo");
  });

  it("refuses work nobody could turn in", async () => {
    const klass = await addClass();
    const closed = await addAssignment(klass.id, { status: "closed" });
    const strict = await addAssignment(klass.id, { dueAt: days(-1), allowLate: false });
    const open = await addAssignment(klass.id);
    await expect(saveDraft(maya, work(klass.id, closed.id, "x"), at(NOW))).rejects.toThrow("closed");
    await expect(saveDraft(maya, work(klass.id, strict.id, "x"), at(NOW))).rejects.toThrow("doesn't take late work");
    await expect(saveDraft(maya, work(klass.id, open.id, "x", "", "http://example.org/doc"), at(NOW))).rejects.toThrow("https://");
    await expect(saveDraft(maya, work(klass.id, open.id, "x".repeat(20_001)), at(NOW))).rejects.toThrow("20,000");
    await expect(saveDraft(teacher, work(klass.id, open.id, "x"), at(NOW))).rejects.toThrow("isn't available");
    await expect(turnInWork(maya, work(klass.id, open.id, "   "), at(NOW))).rejects.toThrow("Add your work first");
    expect(await t.db.select().from(classesSubmissions)).toHaveLength(0);
  });

  it("explains itself to members waiting for a parent's permission, and stops when the class ends", async () => {
    const young = await createTestUser(t.db, { ageBand: "under13" });
    const klass = await addClass({}, [maya, young]);
    const assignment = await addAssignment(klass.id);
    const page = await getClassAssignment(young, klass.id, assignment.id, NOW);
    expect(page?.work?.edit).toMatchObject({ ok: false, reason: expect.stringContaining("parent's permission") });
    expect((await getClassView(young, klass.id))?.notice?.title).toBe("You can't turn in work yet");
    await expect(turnInWork(young, work(klass.id, assignment.id, "Mine"), at(NOW))).rejects.toThrow("parent");
    await t.db.update(user).set({ consentStatus: "granted" }).where(eq(user.id, young.id));
    await expect(turnInWork(young, work(klass.id, assignment.id, "Mine"), at(NOW))).resolves.toMatchObject({ status: "turned_in" });

    await t.db.update(classesClasses).set({ status: "archived" }).where(eq(classesClasses.id, klass.id));
    await expect(saveDraft(maya, work(klass.id, assignment.id, "x"), at(NOW))).rejects.toThrow("has ended");
    await expect(takeBackWork(young, { classId: klass.id, assignmentId: assignment.id }, at(NOW))).rejects.toThrow("has ended");
  });
});

describe("a tab that outlives its session", () => {
  it("never touches the work of whoever is signed in on that computer now", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    await saveDraft(leo, work(klass.id, assignment.id, "Leo's private draft"), at(NOW));

    const mayasTab = { ...work(klass.id, assignment.id, "Maya's text"), account: maya.id };
    await expect(saveDraft(leo, mayasTab, at(hours(1)))).rejects.toThrow("Someone else is signed in");
    await expect(turnInWork(leo, mayasTab, at(hours(1)))).rejects.toThrow("Someone else is signed in");
    expect(await submissionOf(assignment.id, leo)).toMatchObject({ body: "Leo's private draft", status: "draft", attempt: 0 });
    expect(await submissionOf(assignment.id, maya)).toBeUndefined();

    await turnInWork(leo, work(klass.id, assignment.id, "Leo's private draft", versionOf("Leo's private draft")), at(hours(1)));
    await expect(takeBackWork(leo, mayasTab, at(hours(2)))).rejects.toThrow("Someone else is signed in");
    expect(await submissionOf(assignment.id, leo)).toMatchObject({ status: "submitted" });
  });
});

describe("a student whose account became a guest", () => {
  it("doesn't see the class anywhere until the role is changed back", async () => {
    const klass = await addClass();
    const session = await addSession(klass.id, hours(0.1));
    const everywhere = async () => [
      await getClassView(maya, klass.id),
      await getClassSession(maya, klass.id, session.id, NOW),
      await getClassPeople(maya, klass.id),
      await listClassMaterials(maya, klass.id),
      (await getClassesHome(maya, NOW)).enrolled[0] ?? null,
      (await calendarSource.list(maya, { from: days(-1), to: days(1) }))[0] ?? null,
    ];
    expect((await everywhere()).every(Boolean)).toBe(true);
    await t.db.update(user).set({ role: "guest" }).where(eq(user.id, maya.id));
    expect((await everywhere()).every((result) => result === null)).toBe(true);
    await t.db.update(user).set({ role: "member" }).where(eq(user.id, maya.id));
    expect((await everywhere()).every(Boolean)).toBe(true);
  });
});

describe("turning in", () => {
  it("rewards the first time once and tells the teachers once while they haven't looked", async () => {
    const coTeacher = await createTestUser(t.db, { role: "leader" });
    const klass = await addClass({}, [maya, leo], [teacher, coTeacher]);
    const assignment = await addAssignment(klass.id);
    const ref = { classId: klass.id, assignmentId: assignment.id };
    const draft = await saveDraft(maya, work(klass.id, assignment.id, "My talk"), at(NOW));
    expect(await turnInWork(maya, work(klass.id, assignment.id, "My talk, finished", draft.version), at(NOW))).toEqual({
      status: "turned_in",
      late: false,
      attempt: 1,
      xp: 20,
      coins: 10,
      badges: ["first-assignment"],
    });
    expect(await noticesFor(teacher)).toMatchObject([
      { title: 'Maya R. turned in "Outline your talk"', body: "Speak Up Lab", href: `/admin/classes/${klass.id}/assignments/${assignment.id}/grade/${maya.id}` },
    ]);
    await expect(turnInWork(maya, work(klass.id, assignment.id, "Again"), at(NOW))).rejects.toThrow("already turned this in");

    expect(await takeBackWork(maya, ref, at(NOW))).toEqual({ status: "draft" });
    expect((await submissionOf(assignment.id, maya)).body).toBe("My talk, finished");
    expect(await turnInWork(maya, work(klass.id, assignment.id, "My talk, polished", versionOf("My talk, finished")), at(hours(1)))).toMatchObject({
      attempt: 2,
      xp: 0,
      badges: [],
    });
    expect(await noticesFor(teacher)).toHaveLength(1);
    expect(await noticesFor(coTeacher)).toHaveLength(1);
    expect(await noticesFor(maya)).toHaveLength(0);
    const rewards = await t.db.select().from(ledger).where(and(eq(ledger.userId, maya.id), eq(ledger.reason, "assignment_submitted"), eq(ledger.currency, "xp")));
    expect(rewards).toMatchObject([{ refType: "assignment", refId: assignment.id, amount: 20 }]);
    expect(await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "first-assignment"))).toHaveLength(1);
    const actions = (await t.db.select({ action: auditLog.action }).from(auditLog)).map((row) => row.action);
    expect(actions).toEqual(["class.work_turned_in", "class.work_taken_back", "class.work_turned_in"]);
  });

  it("takes work in the due minute as on time", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id, { dueAt: NOW, allowLate: false });
    const lastSecond = new Date(NOW.getTime() + 59_000);
    expect(dueText(NOW, lastSecond)).toBe("Due today at 12:00 PM");
    expect(await turnInWork(maya, work(klass.id, assignment.id, "Just in time"), at(lastSecond))).toMatchObject({ late: false });
    const cutoff = new Date(NOW.getTime() + 60_000);
    expect(dueText(NOW, cutoff)).toBe("Was due today at 12:00 PM");
    await expect(turnInWork(leo, work(klass.id, assignment.id, "Too late"), at(cutoff))).rejects.toThrow("doesn't take late work");
  });

  it("marks late work, and stores what the filter noticed without blocking it", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id, { dueAt: hours(-1) });
    const result = await turnInWork(maya, work(klass.id, assignment.id, "Call me at 425-555-0123", "", "https://docs.example.org/talk"), at(NOW));
    expect(result).toMatchObject({ status: "turned_in", late: true });
    expect(await submissionOf(assignment.id, maya)).toMatchObject({ flags: ["phone"], late: true, linkUrl: "https://docs.example.org/talk" });
    expect((await noticesFor(teacher))[0].body).toBe("Speak Up Lab · Late");
    expect((await getClassAssignment(maya, klass.id, assignment.id, NOW))?.state).toBe("late");
  });

  it("stops when another device saved newer text, and tells the advisor when a class has no teacher", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const klass = await addClass({}, [maya], []);
    const assignment = await addAssignment(klass.id);
    const old = await saveDraft(maya, work(klass.id, assignment.id, "Old text"), at(NOW));
    const newer = await saveDraft(maya, work(klass.id, assignment.id, "Much longer text", old.version), at(hours(1)));
    const conflict = await turnInWork(maya, work(klass.id, assignment.id, "Old text", old.version), at(hours(2)));
    expect(conflict).toEqual({ status: "conflict", stored: { body: "Much longer text", linkUrl: null, version: newer.version, savedAt: hours(1).toISOString() } });
    expect(await submissionOf(assignment.id, maya)).toMatchObject({ status: "draft", body: "Much longer text" });
    await expect(turnInWork(maya, work(klass.id, assignment.id, "Old text", newer.version), at(hours(2)))).resolves.toMatchObject({ status: "turned_in" });
    expect(await noticesFor(admin)).toHaveLength(1);
  });
});

describe("taking back and revising", () => {
  it("keeps work turned in when it couldn't be turned in again", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id, { allowLate: false });
    const ref = { classId: klass.id, assignmentId: assignment.id };
    await turnInWork(maya, work(klass.id, assignment.id, "Done"), at(NOW));
    await expect(takeBackWork(maya, ref, at(days(3)))).rejects.toThrow("stays turned in");
    expect((await getClassAssignment(maya, klass.id, assignment.id, days(3)))?.work?.takeBack.ok).toBe(false);
    await t.db.update(classesAssignments).set({ status: "closed" }).where(eq(classesAssignments.id, assignment.id));
    await expect(takeBackWork(maya, ref, at(NOW))).rejects.toThrow("closed");
    await expect(takeBackWork(leo, ref, at(NOW))).rejects.toThrow("isn't turned in");
    expect(await submissionOf(assignment.id, leo)).toBeUndefined();
  });

  it("lets a revision be turned in again without losing the grade or marking on-time work late", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const ref = { classId: klass.id, assignmentId: assignment.id };
    await turnInWork(maya, work(klass.id, assignment.id, "Version one"), at(NOW));
    await grade(assignment.id, maya, days(1), { score: 7, feedback: "Add a second reason.", returned: true });
    await expect(takeBackWork(maya, ref, at(days(1)))).rejects.toThrow("already returned");

    // Three days later, after the due date: still "returned", with the grade next to the text in progress.
    const draft = await saveDraft(maya, work(klass.id, assignment.id, "Version two", versionOf("Version one")), at(days(3)));
    expect(await getClassAssignment(maya, klass.id, assignment.id, days(3))).toMatchObject({
      state: "returned",
      work: { body: "Version two", revising: true, keepsLate: false, edit: { ok: true }, returned: { score: 7 } },
    });
    expect(await turnInWork(maya, work(klass.id, assignment.id, "Version two", draft.version), at(days(3)))).toMatchObject({ late: false, attempt: 2, xp: 0 });
    expect((await getClassAssignment(maya, klass.id, assignment.id, days(3)))?.work?.returned).toBeNull();

    // Changing their mind brings the returned grade back…
    expect(await takeBackWork(maya, ref, at(days(3)))).toEqual({ status: "returned" });
    expect((await getClassAssignment(maya, klass.id, assignment.id, days(3)))?.work?.returned).toMatchObject({ score: 7, feedback: "Add a second reason." });

  });

  it("keeps a revision turned in once the teacher grades it, or when it couldn't be turned in again", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const ref = { classId: klass.id, assignmentId: assignment.id };
    await turnInWork(maya, work(klass.id, assignment.id, "Version one"), at(NOW));
    // The first version has no returned grade to lose.
    await grade(assignment.id, maya, hours(1), { score: 7, feedback: "", returned: false });
    expect(await takeBackWork(maya, ref, at(hours(2)))).toEqual({ status: "draft" });
    await turnInWork(maya, work(klass.id, assignment.id, "Version one", versionOf("Version one")), at(hours(3)));
    await grade(assignment.id, maya, days(1), { score: 7, feedback: "Add a second reason.", returned: true });
    await turnInWork(maya, work(klass.id, assignment.id, "Version two", versionOf("Version one")), at(days(3)));

    await t.db.update(classesAssignments).set({ allowResubmit: false }).where(eq(classesAssignments.id, assignment.id));
    await expect(takeBackWork(maya, ref, at(days(3)))).rejects.toThrow("doesn't take revisions anymore");
    await t.db.update(classesAssignments).set({ allowResubmit: true }).where(eq(classesAssignments.id, assignment.id));

    await grade(assignment.id, maya, days(4), { score: 9, feedback: "Not returned yet", returned: false });
    await expect(takeBackWork(maya, ref, at(days(4)))).rejects.toThrow("already grading this version");
    const page = await getClassAssignment(maya, klass.id, assignment.id, days(4));
    expect(page).toMatchObject({ state: "turned_in", work: { status: "submitted", attempt: 3, takeBack: { ok: false }, returned: null } });
    expect(JSON.stringify(page)).not.toContain("Not returned yet");
  });

  it("doesn't call a revision turned in when the assignment closed before it was", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id);
    const heading = async () => workHeading((await getClassAssignment(maya, klass.id, assignment.id, days(4)))!.work!);
    await turnInWork(maya, work(klass.id, assignment.id, "Version one"), at(NOW));
    expect(await heading()).toBe("Turned in Tue, Jan 12 at 12:00 PM");
    await grade(assignment.id, maya, days(1), { score: 7, feedback: "", returned: true });
    await saveDraft(maya, work(klass.id, assignment.id, "Version two", versionOf("Version one")), at(days(3)));
    await t.db.update(classesAssignments).set({ status: "closed" }).where(eq(classesAssignments.id, assignment.id));
    expect(await heading()).toBe("Unfinished revision (not turned in)");
  });
  it("follows the assignment when it doesn't take revisions", async () => {
    const klass = await addClass();
    const assignment = await addAssignment(klass.id, { allowResubmit: false });
    await turnInWork(maya, work(klass.id, assignment.id, "Only one"), at(NOW));
    await grade(assignment.id, maya, hours(1), { score: 10, feedback: "Done!", returned: true });
    await expect(saveDraft(maya, work(klass.id, assignment.id, "Another", ""), at(hours(2)))).rejects.toThrow("can't be turned in again");
    expect((await getClassAssignment(maya, klass.id, assignment.id, hours(2)))?.work?.edit.ok).toBe(false);
  });
});

describe("to-dos, calendar and search", () => {
  it("lists what a student can still do, missing work first", async () => {
    const klass = await addClass();
    const ended = await addClass({ title: "Old class", joinCode: "ZZZZZZ", status: "archived" });
    await addAssignment(ended.id, { title: "From last year" });
    await addAssignment(klass.id, { title: "No date", dueAt: null });
    await addAssignment(klass.id, { title: "Far away", dueAt: days(20) });
    await addAssignment(klass.id, { title: "Soon", dueAt: days(3) });
    await addAssignment(klass.id, { title: "Missing", dueAt: days(-3) });
    await addAssignment(klass.id, { title: "Too late", dueAt: days(-3), allowLate: false });
    const done = await addAssignment(klass.id, { title: "Done" });
    await turnInWork(maya, work(klass.id, done.id, "Here"), at(NOW));

    expect((await getClassTodos(maya, { now: NOW })).map((todo) => [todo.title, todo.state])).toEqual([
      ["Missing", "missing"],
      ["Soon", "todo"],
      ["Far away", "todo"],
      ["No date", "todo"],
    ]);
    expect((await getClassTodos(maya, { now: NOW, days: 7 })).map((todo) => todo.title)).toEqual(["Missing", "Soon"]);
    expect(await getClassTodos(teacher, { now: NOW })).toEqual([]);
    expect(await getClassTodos(outsider, { now: NOW })).toEqual([]);
    expect(await getClassNav(maya, klass.id, NOW)).toMatchObject({ todos: 4, missing: true });
    expect((await getClassesHome(maya, NOW)).enrolled).toMatchObject([{ todos: 4, missing: 1 }]);
  });

  it("puts sessions and due dates of a member's own classes on their calendar", async () => {
    const klass = await addClass();
    await addClass({ title: "Someone else's", joinCode: "ZZZZZZ" }, [leo]);
    const past = await addSession(klass.id, days(-1), { title: "Week 1" });
    await addSession(klass.id, days(1), { title: "Week 2", location: "", onlineUrl: ROOM });
    await addSession(klass.id, days(2), { title: "Week 3", status: "cancelled", cancelReason: "Snow" });
    await t.db.insert(classesAttendance).values({ sessionId: past.id, userId: maya.id, status: "present" });
    const done = await addAssignment(klass.id, { title: "Handed in", dueAt: days(1) });
    await addAssignment(klass.id, { title: "Later", dueAt: days(40) });
    await turnInWork(maya, work(klass.id, done.id, "Here"), at(NOW));

    const range = { from: days(-3), to: days(10) };
    const items = await calendarSource.list(maya, range);
    expect(items.map(({ title, kind, status, badge }) => [title, kind, status, badge])).toEqual(
      expect.arrayContaining([
        ["Week 1", "class", "scheduled", "Present"],
        ["Week 2", "class", "scheduled", null],
        ["Week 3", "class", "cancelled", null],
        ["Handed in", "deadline", "done", "Turned in"],
      ]),
    );
    expect(items).toHaveLength(4);
    expect(items.find((item) => item.title === "Week 1")?.detail).toBe("Speak Up Lab · Room 204");
    expect(JSON.stringify(items)).not.toContain(ROOM);
    expect((await calendarSource.list(teacher, range)).filter((item) => item.kind === "class").every((item) => item.badge === "You teach")).toBe(true);
    expect((await calendarSource.list(leo, range)).find((item) => item.title === "Week 1")?.badge).toBeNull();
    expect(await calendarSource.list(outsider, range)).toEqual([]);
  });

  it("keeps an archived class's past on the calendar, but not what was still ahead", async () => {
    const klass = await addClass({ status: "archived" });
    const fromNow = (h: number) => new Date(Date.now() + h * 3_600_000);
    await addSession(klass.id, fromNow(-26), { title: "Held" });
    await addSession(klass.id, fromNow(2), { title: "Never held" });
    await addAssignment(klass.id, { title: "Never due", dueAt: fromNow(3) });
    const items = await calendarSource.list(maya, { from: fromNow(-72), to: fromNow(72) });
    expect(items.map((item) => item.title)).toEqual(["Held"]);
  });

  it("searches inside a class only for the people in it", async () => {
    const klass = await addClass({ enrollment: "open", title: "Lighthouse Lab" });
    await addClass({ title: "Lighthouse drafts", joinCode: "ZZZZZZ", status: "draft" });
    await addSession(klass.id, days(1), { title: "Lighthouse opening" });
    await addAssignment(klass.id, { title: "Lighthouse outline" });
    await addAssignment(klass.id, { title: "Lighthouse secret", status: "draft" });
    await t.db.insert(classesMaterials).values({ classId: klass.id, kind: "page", title: "Lighthouse map", body: "Private notes" });
    await t.db.insert(classesUpdates).values({ classId: klass.id, authorId: teacher.id, body: "Lighthouse update" });
    const query = parseSearchQuery("lighthouse")!;
    const titles = async (viewer: SessionUser) =>
      (await Promise.all(searchSources.map((source) => source.search(viewer, query, 10)))).flat().map((result) => result.title);

    expect(await titles(outsider)).toEqual(["Lighthouse Lab"]);
    expect((await titles(maya)).sort()).toEqual(["Lighthouse Lab", "Lighthouse map", "Lighthouse opening", "Lighthouse outline"]);
    expect(await titles(teacher)).toContain("Lighthouse drafts");
    expect(await titles(await createTestUser(t.db, { role: "admin" }))).toContain("Lighthouse drafts");
  });

  it("only finds materials that still open", async () => {
    const klass = await addClass();
    const course = { summary: "Light", description: "Light", level: "beginner", pillar: "write", emoji: "books", tone: "teal" } as const;
    const courses = await t.db
      .insert(learnCourses)
      .values([
        { ...course, title: "Lantern drafts", slug: "lantern-drafts", status: "draft" },
        { ...course, title: "Lantern basics", slug: "lantern-basics", status: "published" },
      ])
      .returning();
    await t.db.insert(classesMaterials).values([
      ...courses.map(({ title, slug }, position) => ({ classId: klass.id, kind: "course" as const, title, href: `/learn/${slug}`, position })),
      { classId: klass.id, kind: "page", title: "Lantern handout", body: "Bring one.", position: 5 },
    ]);
    const materials = searchSources.find((source) => source.type === "class-material")!;
    const titles = async (limit: number) => (await materials.search(maya, parseSearchQuery("lantern")!, limit)).map((result) => result.title);
    expect(await titles(10)).toEqual(["Lantern basics", "Lantern handout"]);
    // A hidden one doesn't use up a place in a short list.
    expect(await titles(1)).toEqual(["Lantern basics"]);
  });
});
