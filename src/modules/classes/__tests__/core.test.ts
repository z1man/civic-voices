import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { user } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { activeStudentIds, activeTeacherIds, getClassAccess, requireClassManager, requireClassStudent } from "../access";
import { classesClasses, classesMembers } from "../schema";
import {
  averagePercent,
  dueCutoff,
  formatScore,
  isRoomOpen,
  joinGate,
  needsWork,
  onlineRoom,
  sessionPhase,
  submissionGate,
  toJoinCode,
  workState,
} from "../service";
import { staffRefreshAt } from "../staff/logic";

const at = (iso: string) => new Date(iso);
const session = { status: "scheduled" as const, startsAt: at("2027-01-06T00:30:00Z"), endsAt: at("2027-01-06T01:30:00Z") };

it("tells an open page of the teacher when attendance opens, and when the session starts and ends", () => {
  expect(staffRefreshAt(session, at("2027-01-05T12:00:00Z"))).toEqual(at("2027-01-06T00:00:00Z"));
  expect(staffRefreshAt(session, at("2027-01-06T00:00:00Z"))).toEqual(session.startsAt);
  expect(staffRefreshAt(session, session.startsAt)).toEqual(session.endsAt);
  expect(staffRefreshAt(session, session.endsAt)).toBeNull();
  expect(staffRefreshAt({ ...session, status: "cancelled" }, at("2027-01-05T12:00:00Z"))).toBeNull();
});

describe("session room", () => {
  it("opens the online room 15 minutes before the start and closes it at the end", () => {
    expect(sessionPhase(session, at("2027-01-06T00:14:59Z"))).toBe("upcoming");
    expect(sessionPhase(session, at("2027-01-06T00:15:00Z"))).toBe("soon");
    expect(isRoomOpen(session, at("2027-01-06T00:45:00Z"))).toBe(true);
    expect(isRoomOpen(session, at("2027-01-06T01:30:00Z"))).toBe(false);
    expect(isRoomOpen({ ...session, status: "cancelled" }, at("2027-01-06T00:45:00Z"))).toBe(false);
  });

  it("prefers the session's own room over the class's usual one", () => {
    expect(onlineRoom({ onlineUrl: "https://a.example.org/x" }, { onlineUrl: "https://b.example.org/y" })).toBe("https://a.example.org/x");
    expect(onlineRoom({ onlineUrl: null }, { onlineUrl: "https://b.example.org/y" })).toBe("https://b.example.org/y");
    expect(onlineRoom({ onlineUrl: null }, { onlineUrl: null })).toBeNull();
  });
});

describe("assignment states", () => {
  const due = at("2027-01-10T00:00:00Z");
  const before = at("2027-01-09T00:00:00Z");
  const after = at("2027-01-11T00:00:00Z");
  const open = { status: "published" as const, dueAt: due, allowLate: true, allowResubmit: true };
  const turnedIn = { status: "submitted" as const, late: false, attempt: 1, returnedAt: null };

  it("tells to-do, missing, late and closed work apart", () => {
    expect(workState(open, null, before)).toBe("todo");
    expect(workState(open, { status: "draft", late: false, attempt: 0 }, before)).toBe("draft");
    expect(workState(open, { status: "draft", late: false, attempt: 0 }, after)).toBe("missing");
    expect(workState(open, turnedIn, after)).toBe("turned_in");
    expect(workState(open, { ...turnedIn, late: true }, after)).toBe("late");
    expect(workState({ ...open, status: "closed" }, null, before)).toBe("closed");
    expect(needsWork("missing")).toBe(true);
    expect(needsWork("closed")).toBe(false);
  });

  it("counts the whole due minute as on time", () => {
    const strict = { ...open, allowLate: false };
    const lastSecond = new Date(due.getTime() + 59_999);
    expect(workState(strict, null, lastSecond)).toBe("todo");
    expect(submissionGate(strict, null, lastSecond)).toEqual({ ok: true });
    expect(workState(strict, null, dueCutoff(due))).toBe("missing");
    expect(submissionGate(strict, null, dueCutoff(due))).toMatchObject({ ok: false });
  });

  it("only takes work the rules allow", () => {
    expect(submissionGate(open, null, after)).toEqual({ ok: true });
    expect(submissionGate({ ...open, allowLate: false }, null, after)).toMatchObject({ ok: false });
    expect(submissionGate(open, turnedIn, before)).toMatchObject({ ok: false });
    expect(submissionGate(open, { ...turnedIn, status: "returned" }, before)).toEqual({ ok: true });
    expect(submissionGate({ ...open, allowResubmit: false }, { ...turnedIn, status: "returned" }, before)).toMatchObject({ ok: false });
    // Teachers usually return work after the due date, so revisions don't depend on it.
    const strict = { ...open, allowLate: false };
    expect(submissionGate(strict, { ...turnedIn, status: "returned", returnedAt: after }, after)).toEqual({ ok: true });
    expect(submissionGate(strict, { ...turnedIn, status: "draft" }, after)).toMatchObject({ ok: false });
    expect(submissionGate({ ...open, status: "closed" }, null, before)).toMatchObject({ ok: false });
  });
});

it("averages returned scores by points and skips feedback-only work", () => {
  expect(averagePercent([{ score: 8.5, points: 10 }, { score: 45, points: 50 }, { score: null, points: 10 }, { score: null, points: null }])).toBe(89);
  expect(averagePercent([{ score: null, points: 10 }])).toBeNull();
  expect(formatScore(8.5, 10)).toBe("8.5 / 10");
  expect(formatScore(null, 10)).toBe("Not scored yet");
});

it("reads typed class codes and enforces class size", () => {
  expect(toJoinCode(" k7q-2m9 ")).toBe("K7Q2M9");
  expect(toJoinCode("K7Q2M")).toBeNull();
  expect(toJoinCode("O0I1L5")).toBeNull();
  expect(joinGate({ status: "active", capacity: 2 }, 1)).toEqual({ ok: true });
  expect(joinGate({ status: "active", capacity: 2 }, 2)).toMatchObject({ ok: false });
  expect(joinGate({ status: "archived", capacity: null }, 0)).toMatchObject({ ok: false });
});

describe("class access", () => {
  const t = setupTestDb();

  async function setup(status: "draft" | "active" | "archived" = "active") {
    const [admin, teacher, otherLeader, student, outsider] = await Promise.all([
      createTestUser(t.db, { role: "admin" }),
      createTestUser(t.db, { role: "leader" }),
      createTestUser(t.db, { role: "leader" }),
      createTestUser(t.db),
      createTestUser(t.db),
    ]);
    const [klass] = await t.db
      .insert(classesClasses)
      .values({ title: "Speech lab", summary: "Practice short talks.", status, joinCode: "K7Q2M9", createdBy: teacher.id })
      .returning();
    await t.db.insert(classesMembers).values([
      { classId: klass.id, userId: teacher.id, role: "teacher" },
      { classId: klass.id, userId: student.id, role: "student" },
      // A leader who studies in someone else's class is an ordinary student there.
      { classId: klass.id, userId: otherLeader.id, role: "student" },
    ]);
    return { klass, admin, teacher, otherLeader, student, outsider };
  }

  it("lets only the advisor and the class's own teachers run it", async () => {
    const s = await setup();
    expect((await getClassAccess(s.admin, s.klass.id))?.role).toBe("admin");
    expect((await getClassAccess(s.teacher, s.klass.id))?.canManage).toBe(true);
    expect(await getClassAccess(s.otherLeader, s.klass.id)).toMatchObject({ role: "student", canManage: false });
    expect(await getClassAccess(s.outsider, s.klass.id)).toMatchObject({ role: null, canManage: false });
    await expect(requireClassManager(s.otherLeader, s.klass.id)).rejects.toThrow("Only this class's teachers");
    await expect(requireClassManager(s.outsider, s.klass.id)).rejects.toThrow("isn't available");
  });

  it("drops a teacher's access when they lose the leader role", async () => {
    const s = await setup();
    await t.db.update(user).set({ role: "member" }).where(eq(user.id, s.teacher.id));
    expect(await getClassAccess(s.teacher, s.klass.id)).toMatchObject({ role: null, canManage: false });
    expect(await activeTeacherIds(s.klass.id)).toEqual([]);
  });

  it("closes the class to a student whose account became a guest, until the role is changed back", async () => {
    const s = await setup();
    await t.db.update(user).set({ role: "guest" }).where(eq(user.id, s.student.id));
    expect(await getClassAccess(s.student, s.klass.id)).toMatchObject({ role: null, canManage: false });
    await expect(requireClassStudent(s.student, s.klass.id)).rejects.toThrow("isn't available");
    await t.db.update(user).set({ role: "member" }).where(eq(user.id, s.student.id));
    await expect(requireClassStudent(s.student, s.klass.id)).resolves.toMatchObject({ role: "student" });
  });

  it("hides draft classes from students and stops new work once archived", async () => {
    const draft = await setup("draft");
    await expect(requireClassStudent(draft.student, draft.klass.id)).rejects.toThrow("isn't available");
    await t.db.update(classesClasses).set({ status: "archived" }).where(eq(classesClasses.id, draft.klass.id));
    await expect(requireClassStudent(draft.student, draft.klass.id)).resolves.toMatchObject({ role: "student" });
    await expect(requireClassStudent(draft.student, draft.klass.id, undefined, { working: true })).rejects.toThrow("has ended");
  });

  it("keeps paused accounts and members waiting for consent from turning in work", async () => {
    const s = await setup();
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, s.student.id));
    await expect(requireClassStudent(s.student, s.klass.id)).resolves.toMatchObject({ role: "student" });
    await expect(requireClassStudent(s.student, s.klass.id, undefined, { working: true })).rejects.toThrow("parent");
    await t.db.update(user).set({ banned: true }).where(eq(user.id, s.student.id));
    await expect(getClassAccess(s.student, s.klass.id)).rejects.toThrow("sign in again");
    expect(await activeStudentIds(s.klass.id)).toEqual([s.otherLeader.id]);
  });
});
