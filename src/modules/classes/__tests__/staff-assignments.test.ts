import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { classesAssignments, classesClasses, classesMembers, classesSubmissions } from "../schema";
import {
  createAssignment,
  createClass,
  deleteAssignment,
  exportGradebook,
  gradeWork,
  removePerson,
  setAssignmentStatus,
  setClassStatus,
  StaleWorkError,
  updateAssignment,
} from "../staff/mutations";
import { getAssignment, getAssignments, getGradebook, getGrading, getOverview, getPeople } from "../staff/queries";
import { takeBackWork, turnInWork } from "../student/mutations";
import { getClassAssignment } from "../student/queries";
import { addAssignment, addWork, auditActions, hours, inbox, NOW, setupClass, submissionOf } from "../staff/__tests__/fixtures";

const t = setupTestDb();
const at = { now: NOW };
const SECRET = "Half-finished thoughts nobody should read yet";

type Setup = Awaited<ReturnType<typeof setupClass>>;

const gradeInput = (s: Setup, assignmentId: string, extra: Record<string, unknown> = {}) => ({
  classId: s.klass.id,
  assignmentId,
  userId: s.student.id,
  attempt: 1,
  returned: false,
  gradedAt: "",
  score: "8.5",
  feedback: "Strong opening. Slow down at the end.",
  intent: "return",
  ...extra,
});

describe("assignments", () => {
  it("announces an assignment when it's published, not while it's a draft", async () => {
    const s = await setupClass(t.db);
    const base = { classId: s.klass.id, title: "Persuasive talk", points: "10", dueDate: "2027-01-15", dueTime: "17:00", allowLate: "on" };
    const { id } = await createAssignment(s.teacher, base, at);
    expect(await inbox(t.db, s.student.id)).toHaveLength(0);
    expect((await getAssignments(s.teacher, s.klass.id, at)).assignments[0]).toMatchObject({ status: "draft", points: 10, counts: { missing: 0 } });

    expect(await setAssignmentStatus(s.teacher, { classId: s.klass.id, assignmentId: id, to: "published" }, at)).toEqual({ action: "published", notified: 2 });
    expect((await inbox(t.db, s.student.id))[0]).toMatchObject({
      type: "class_assignment",
      title: "New assignment: Persuasive talk",
      body: "Speech lab · Due Fri, Jan 15 at 5:00 PM · 10 points",
      href: `/classes/${s.klass.id}/assignments/${id}`,
    });
    await setAssignmentStatus(s.teacher, { classId: s.klass.id, assignmentId: id, to: "closed" }, at);
    await setAssignmentStatus(s.teacher, { classId: s.klass.id, assignmentId: id, to: "published" }, at);
    expect(await inbox(t.db, s.student.id)).toHaveLength(1);

    await expect(createAssignment(s.teacher, { ...base, dueDate: "2027-01-11", publish: "on" }, at)).rejects.toThrow("already passed");
    await expect(createAssignment(s.teacher, { ...base, points: "0" }, at)).rejects.toThrow("whole number");
  });

  it("reopens after the due date when late work or revisions are on", async () => {
    const s = await setupClass(t.db);
    const past = { dueAt: hours(-24), status: "closed" as const, allowLate: false };
    const reopen = (id: string) => setAssignmentStatus(s.teacher, { classId: s.klass.id, assignmentId: id, to: "published" }, at);
    const final = await addAssignment(t.db, s.klass.id, { ...past, allowResubmit: false });
    await expect(reopen(final.id)).rejects.toThrow("still couldn't turn anything in");
    const revisable = await addAssignment(t.db, s.klass.id, { ...past, allowResubmit: true });
    expect(await reopen(revisable.id)).toEqual({ action: "reopened", notified: 0 });
  });

  it("clears late marks when the due date moves back, never adds them, and tells the class", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id, { dueAt: hours(-24) });
    const late = await addWork(t.db, assignment.id, s.student.id, { submittedAt: hours(-2), late: true });
    const form = { classId: s.klass.id, assignmentId: assignment.id, title: assignment.title, points: 10, allowLate: true, allowResubmit: true };
    await expect(updateAssignment(s.teacher, { ...form, dueDate: "2027-01-10" }, at)).rejects.toThrow("still ahead");
    expect(await updateAssignment(s.teacher, { ...form, dueDate: "2027-01-14" }, at)).toMatchObject({ changed: ["dueAt"], notified: 2 });
    expect(await submissionOf(t.db, late.id)).toMatchObject({ late: false, updatedAt: late.updatedAt });
    expect((await inbox(t.db, s.student.id))[0]).toMatchObject({ type: "class_assignment_due", body: "Speech lab · Due Thu, Jan 14 at 11:59 PM" });
    expect(await updateAssignment(s.teacher, { ...form, title: "New title", dueDate: "2027-01-14" }, at)).toMatchObject({ changed: ["title"], notified: 0 });
  });

  it("clears a late mark when the due date moves past the last moment that counts", async () => {
    const s = await setupClass(t.db);
    // Only a closed assignment can get a due date that is over already.
    const assignment = await addAssignment(t.db, s.klass.id, { dueAt: hours(-72), status: "closed" });
    const newDue = hours(-24);
    const late = (userId: string, values: { submittedAt: Date; returnedAt?: Date; attempt?: number }) => addWork(t.db, assignment.id, userId, { late: true, ...values });
    const works = {
      "in the due minute": await late(s.student.id, { submittedAt: new Date(newDue.getTime() + 59_999) }),
      "a minute later": await late(s.classmate.id, { submittedAt: new Date(newDue.getTime() + 60_000) }),
      // The time of a first version isn't stored, but it was in before the teacher returned it.
      "revision of work returned before": await late(s.outsider.id, { attempt: 2, submittedAt: hours(-10), returnedAt: hours(-48) }),
      "revision of work returned after": await late(s.otherLeader.id, { attempt: 2, submittedAt: hours(-10), returnedAt: hours(-20) }),
    };
    const form = { classId: s.klass.id, assignmentId: assignment.id, title: assignment.title, points: 10, allowLate: true, allowResubmit: true };
    await updateAssignment(s.teacher, { ...form, dueDate: "2027-01-11", dueTime: "12:00" }, at);
    const marks = await Promise.all(Object.entries(works).map(async ([name, work]) => [name, (await submissionOf(t.db, work.id)).late]));
    expect(Object.fromEntries(marks)).toEqual({
      "in the due minute": false,
      "a minute later": true,
      "revision of work returned before": false,
      "revision of work returned after": true,
    });
  });

  it("keeps points in line with the scores already given", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id, { dueAt: null });
    await addWork(t.db, assignment.id, s.student.id, { score: 8.5 });
    const form = { classId: s.klass.id, assignmentId: assignment.id, title: assignment.title, allowLate: true, allowResubmit: true };
    await expect(updateAssignment(s.teacher, { ...form, points: 8 }, at)).rejects.toThrow("at least 9");
    await expect(updateAssignment(s.teacher, { ...form, points: "" }, at)).rejects.toThrow("needs points");
    await expect(updateAssignment(s.teacher, { ...form, points: 20 }, at)).resolves.toMatchObject({ changed: ["points"] });
  });

  it("never deletes work a student turned in, even after they left", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id);
    const ref = { classId: s.klass.id, assignmentId: assignment.id };
    await addWork(t.db, assignment.id, s.student.id);
    await addWork(t.db, assignment.id, s.classmate.id, { status: "draft", attempt: 0, submittedAt: null });
    await removePerson(s.teacher, { classId: s.klass.id, userId: s.student.id });
    await expect(deleteAssignment(s.teacher, ref)).rejects.toThrow("Close it instead");
    await t.db.delete(classesSubmissions).where(eq(classesSubmissions.userId, s.student.id));
    expect(await getAssignment(s.teacher, s.klass.id, assignment.id, at)).toMatchObject({ hasTurnedInWork: false, started: 1 });
    await deleteAssignment(s.teacher, ref);
    expect(await t.db.select().from(classesSubmissions)).toHaveLength(0);
  });
});

describe("grading", () => {
  it("keeps a saved grade private and shows it to the student only when it's returned", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id);
    const work = await addWork(t.db, assignment.id, s.student.id);
    const first = await gradeWork(s.teacher, gradeInput(s, assignment.id, { intent: "save" }), at);
    expect(first).toEqual({ status: "saved", displayName: "Maya R.", notified: false });
    expect(await submissionOf(t.db, work.id)).toMatchObject({ status: "submitted", score: 8.5, returnedAt: null, updatedAt: work.updatedAt });
    expect(await inbox(t.db, s.student.id)).toHaveLength(0);
    expect((await getOverview(s.teacher, s.klass.id, at)).waiting[0]).toMatchObject({ graded: true });
    expect((await getGradebook(s.teacher, s.klass.id, at)).rows[0]).toMatchObject({ average: null, cells: [{ state: "graded", score: 8.5 }] });

    const gradedAt = NOW.toISOString();
    const returned = await gradeWork(s.coTeacher, gradeInput(s, assignment.id, { gradedAt }), { now: hours(1) });
    expect(returned).toMatchObject({ status: "returned", notified: true });
    expect(await submissionOf(t.db, work.id)).toMatchObject({ status: "returned", returnedAt: hours(1), gradedBy: s.coTeacher.id });
    const [notice] = await inbox(t.db, s.student.id);
    expect(notice).toMatchObject({ type: "class_work_returned", href: `/classes/${s.klass.id}/assignments/${assignment.id}` });
    expect(`${notice.title} ${notice.body}`).not.toContain("8.5");
    expect(JSON.stringify(await t.db.select().from(auditLog))).not.toContain("Strong opening");
    expect((await getPeople(s.teacher, s.klass.id, at)).students[0].average).toBe(85);
  });

  it("refuses to grade a version the teacher hasn't seen", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id);
    const work = await addWork(t.db, assignment.id, s.student.id, { attempt: 2 });
    await expect(gradeWork(s.teacher, gradeInput(s, assignment.id), at)).rejects.toThrow("newer version");
    await gradeWork(s.coTeacher, gradeInput(s, assignment.id, { attempt: 2, intent: "save", score: "6" }), at);
    await expect(gradeWork(s.teacher, gradeInput(s, assignment.id, { attempt: 2 }), at)).rejects.toThrow("Another teacher graded this");
    await t.db.update(classesSubmissions).set({ status: "draft" }).where(eq(classesSubmissions.id, work.id));
    await expect(gradeWork(s.teacher, gradeInput(s, assignment.id, { attempt: 2, gradedAt: NOW.toISOString() }), at)).rejects.toThrow("took this back");
    await expect(gradeWork(s.teacher, gradeInput(s, assignment.id, { userId: s.classmate.id }), at)).rejects.toThrow("hasn't turned anything in");
    expect(await submissionOf(t.db, work.id)).toMatchObject({ score: 6, status: "draft" });
  });

  describe("when something happened after the teacher opened the page", () => {
    type Start = "first version" | "revision" | "returned work";

    /** Work turned in and graded by the real functions, one minute after the other. */
    async function work(s: Setup, start: Start) {
      let minutes = 0;
      const tick = () => ({ now: hours(++minutes / 60) });
      const assignment = await addAssignment(t.db, s.klass.id);
      const ref = { classId: s.klass.id, assignmentId: assignment.id };
      const mine = { ...ref, account: s.student.id };
      /** Turns in the text that is stored by now. */
      const turnIn = async () => {
        const [stored] = await t.db.select().from(classesSubmissions).where(eq(classesSubmissions.assignmentId, assignment.id));
        const result = await turnInWork(s.student, { ...mine, body: stored?.body ?? "My talk is about bike lanes.", linkUrl: "" }, tick());
        expect(result.status).toBe("turned_in");
      };
      /** What the grading page knows, and sends along with every save. */
      const page = async () => {
        const shown = (await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at))!.work!;
        return {
          ...ref,
          userId: s.student.id,
          attempt: shown.attempt,
          returned: shown.status === "returned",
          gradedAt: shown.gradedAt?.toISOString() ?? null,
          shown: { score: shown.score, feedback: shown.feedback },
        };
      };
      const grade = async (by: { id: string }, intent: "save" | "return", score: string, feedback: string, seen?: Awaited<ReturnType<typeof page>>) =>
        gradeWork(by, { ...(seen ?? (await page())), intent, score, feedback }, tick());
      await turnIn();
      if (start !== "first version") await grade(s.teacher, "return", "7", "Good start.");
      if (start === "revision") await turnIn();
      return {
        ref,
        page,
        grade,
        turnIn,
        takeBack: () => takeBackWork(s.student, mine, tick()),
        /** The student types: the text of returned work is their unfinished revision now. */
        revise: () => t.db.update(classesSubmissions).set({ body: SECRET, updatedAt: tick().now }).where(eq(classesSubmissions.assignmentId, assignment.id)),
        /** What the student can see of a grade, and how often they were told about one. */
        studentSees: async () => {
          const view = await getClassAssignment(s.student, s.klass.id, assignment.id, NOW);
          const notices = (await inbox(t.db, s.student.id)).filter((n) => n.type === "class_work_returned");
          return { returned: view?.work?.returned ?? null, score: view?.score ?? null, notices: notices.length };
        },
      };
    }
    type Work = Awaited<ReturnType<typeof work>>;

    it("neither saves nor returns a grade for a revision the student took back", async () => {
      const s = await setupClass(t.db);
      const w = await work(s, "revision");
      const seen = await w.page();
      expect(await w.studentSees()).toMatchObject({ score: null, returned: null, notices: 1 });
      await w.takeBack();
      await expect(w.grade(s.teacher, "save", "3", "Half-written", seen)).rejects.toThrow("Maya R. took this back");
      await expect(w.grade(s.teacher, "return", "3", "Half-written", seen)).rejects.toThrow("Maya R. took this back");
      // Also with the grade the student already has: this version wasn't returned.
      await expect(w.grade(s.teacher, "return", "7", "Good start.", seen)).rejects.toThrow("Maya R. took this back");
      expect(await w.studentSees()).toMatchObject({ score: 7, returned: { score: 7, feedback: "Good start." }, notices: 1 });
    });

    it("takes the same grade from the same teacher again when the answer got lost, without telling anyone twice", async () => {
      const s = await setupClass(t.db);
      const w = await work(s, "first version");
      const trail = async () => [await t.db.select().from(classesSubmissions), await inbox(t.db, s.student.id), await t.db.select().from(auditLog)];
      const steps = [
        { intent: "save", other: "return", score: "8", status: "saved" },
        { intent: "return", other: "save", score: "8", status: "returned" },
        { intent: "return", other: "save", score: "9", status: "updated" },
      ] as const;
      for (const { intent, other, score, status } of steps) {
        const seen = await w.page();
        await expect(w.grade(s.teacher, intent, score, "Clear.", seen)).resolves.toMatchObject({ status });
        const once = await trail();
        await expect(w.grade(s.teacher, intent, score, "Clear.", seen)).resolves.toMatchObject({ status, notified: false });
        for (const [how, points, text] of [[intent, score, "Clearer."], [intent, "5", "Clear."], [other, score, "Clear."]] as const) {
          await expect(w.grade(s.teacher, how, points, text, seen)).rejects.toThrow("You already saved a grade for this");
        }
        await expect(w.grade(s.coTeacher, intent, score, "Clear.", seen)).rejects.toThrow("Another teacher graded this");
        expect(await trail()).toEqual(once);
      }
      expect(await auditActions(t.db)).toEqual(["class.work_turned_in", "class.work_graded", "class.work_returned", "class.work_updated"]);
      expect((await w.studentSees()).notices).toBe(1);
    });

    it.each<Start>(["first version", "revision"])("never lets a private save change what the student sees: %s", async (start) => {
      const s = await setupClass(t.db);
      const save = async (change: (w: Work) => Promise<unknown>) => {
        const w = await work(s, start);
        const seen = await w.page();
        await change(w);
        const before = await w.studentSees();
        // Saved by a server whose clock is behind the one that returned the work.
        const result = await gradeWork(s.teacher, { ...seen, intent: "save", score: "3", feedback: "Half-written" }, { now: hours(-1) }).then(
          () => "saved",
          (error: Error) => (error instanceof StaleWorkError ? "stale" : "refused"),
        );
        expect(await w.studentSees()).toEqual(before);
        // Taking it back afterwards doesn't bring the private grade out either.
        if (result === "saved") await w.takeBack().catch(() => null);
        expect(JSON.stringify(await w.studentSees())).not.toContain("Half-written");
        return result;
      };
      expect(await save(async () => {})).toBe("saved");
      expect(await save((w) => w.takeBack())).toBe("stale");
      expect(await save((w) => w.takeBack().then(w.revise))).toBe("stale");
      expect(await save((w) => w.takeBack().then(w.turnIn))).toBe("stale");
      expect(await save((w) => w.grade(s.coTeacher, "save", "6", "From the co-teacher"))).toBe("stale");
      expect(await save((w) => w.grade(s.coTeacher, "return", "6", "From the co-teacher"))).toBe("stale");
      expect(await save((w) => setAssignmentStatus(s.teacher, { ...w.ref, to: "closed" }, at))).toBe("saved");
      expect(await save((w) => setClassStatus(s.teacher, { ...w.ref, to: "archived" }))).toBe("saved");
      await setClassStatus(s.teacher, { classId: s.klass.id, to: "active" });
      expect(await save((w) => removePerson(s.teacher, { ...w.ref, userId: s.student.id }))).toBe("refused");
    });

    it("only changes returned work with an explicit update", async () => {
      const s = await setupClass(t.db);
      const w = await work(s, "returned work");
      const seen = await w.page();
      await w.revise();
      const before = await w.studentSees();
      await expect(w.grade(s.teacher, "save", "3", "Half-written", seen)).rejects.toThrow("can't stay private");
      expect(await w.studentSees()).toEqual(before);
      // A correction leaves the times alone while the student revises, so the grade itself has to be compared.
      await w.grade(s.coTeacher, "return", "8", "Even better.", seen);
      await expect(w.grade(s.teacher, "return", "3", "Half-written", seen)).rejects.toThrow("Another teacher graded this");
      await w.turnIn();
      await expect(w.grade(s.teacher, "return", "3", "Half-written", seen)).rejects.toThrow("newer version");
      await w.takeBack();
      await expect(w.grade(s.teacher, "return", "3", "Half-written", seen)).rejects.toThrow("newer version");
      expect(await w.studentSees()).toMatchObject({ score: 8, returned: { feedback: "Even better." } });
    });
  });

  it("checks the score and the words", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id);
    const feedbackOnly = await addAssignment(t.db, s.klass.id, { title: "Reflection", points: null });
    await addWork(t.db, assignment.id, s.student.id);
    await addWork(t.db, feedbackOnly.id, s.student.id);
    const grade = (extra: Record<string, unknown>, id = assignment.id) => gradeWork(s.teacher, gradeInput(s, id, extra), at);
    await expect(grade({ score: "11" })).rejects.toThrow("most points");
    await expect(grade({ score: "-1" })).rejects.toThrow("below 0");
    await expect(grade({ score: "8.123" })).rejects.toThrow("two decimals");
    await expect(grade({ score: "", feedback: " " })).rejects.toThrow("score or some feedback");
    await expect(grade({ feedback: "Call me at 425-555-0123" })).rejects.toThrow("personal contact details");
    await expect(grade({}, feedbackOnly.id)).rejects.toThrow("feedback only");
    await expect(grade({ score: "", feedback: "" }, feedbackOnly.id)).rejects.toThrow("Write some feedback");
    await expect(grade({ score: "", feedback: "Please add an example." })).resolves.toMatchObject({ status: "returned" });
  });

  it("only grades students and assignments of this class, also when it's archived", async () => {
    const s = await setupClass(t.db);
    const other = await createClass(s.otherLeader, { title: "Other class", summary: "Another one." });
    const assignment = await addAssignment(t.db, s.klass.id);
    const foreign = await addAssignment(t.db, other.id);
    await addWork(t.db, assignment.id, s.student.id);
    await addWork(t.db, foreign.id, s.student.id);
    await t.db.update(classesClasses).set({ status: "archived" }).where(eq(classesClasses.id, s.klass.id));
    await expect(gradeWork(s.teacher, gradeInput(s, foreign.id), at)).rejects.toThrow("isn't in this class");
    await expect(gradeWork(s.otherLeader, gradeInput(s, assignment.id), at)).rejects.toThrow("isn't available");
    await expect(gradeWork(s.student, gradeInput(s, assignment.id), at)).rejects.toThrow("Only this class's teachers");
    expect(await getGrading(s.teacher, s.klass.id, foreign.id, s.student.id, at)).toBeNull();
    expect(await getGrading(s.teacher, s.klass.id, assignment.id, s.outsider.id, at)).toBeNull();
    await expect(gradeWork(s.teacher, gradeInput(s, assignment.id), at)).resolves.toMatchObject({ status: "returned", notified: true });
  });

  it("walks through the people who turned something in", async () => {
    const s = await setupClass(t.db);
    const third = await createTestUser(t.db, { displayName: "Ana C." });
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: third.id, role: "student" });
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: s.outsider.id, role: "student" });
    const assignment = await addAssignment(t.db, s.klass.id);
    await addWork(t.db, assignment.id, third.id);
    await addWork(t.db, assignment.id, s.outsider.id, { status: "returned", score: 7, gradedAt: NOW, returnedAt: NOW, updatedAt: NOW });
    await addWork(t.db, assignment.id, s.student.id);
    const view = (await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at))!;
    // Theo has nothing to look at, so the arrows skip him.
    expect(view.queue.map((entry) => entry.displayName)).toEqual(["Ana C.", "Maya R.", "Theo B.", "Zoe L."]);
    expect([view.previous?.displayName, view.next?.displayName, view.nextWaiting?.displayName, view.waitingLeft]).toEqual(["Ana C.", "Zoe L.", "Ana C.", 2]);
  });
});

describe("what a student hasn't turned in", () => {
  it("is called taken back after the due date too, and still counts as missing", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id, { dueAt: hours(-1) });
    await addWork(t.db, assignment.id, s.student.id, { status: "draft" });
    const takenBack = { state: "taken_back", missing: true };
    expect(await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at)).toMatchObject({ ...takenBack, work: null });
    expect(await getAssignment(s.teacher, s.klass.id, assignment.id, at)).toMatchObject({ counts: { missing: 2 }, students: [takenBack, { state: "missing" }] });
    expect((await getGradebook(s.teacher, s.klass.id, at)).rows[0]).toMatchObject({ missing: 1, cells: [takenBack] });
    expect((await getPeople(s.teacher, s.klass.id, at)).students[0].missing).toBe(1);
    await t.db.update(classesAssignments).set({ status: "closed" });
    expect(await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at)).toMatchObject({ state: "taken_back", missing: false });
  });

  it("never reaches a teacher: drafts, taken-back work and unfinished revisions", async () => {
    const s = await setupClass(t.db);
    const assignment = await addAssignment(t.db, s.klass.id);
    const work = await addWork(t.db, assignment.id, s.student.id, { status: "draft", attempt: 0, submittedAt: null, body: SECRET });
    const everything = async () =>
      JSON.stringify([
        await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at),
        await getAssignment(s.teacher, s.klass.id, assignment.id, at),
        await getAssignments(s.teacher, s.klass.id, at),
        await getOverview(s.teacher, s.klass.id, at),
        await getPeople(s.teacher, s.klass.id, at),
        await getGradebook(s.teacher, s.klass.id, at),
        await exportGradebook(s.teacher, s.klass.id, at),
      ]);
    expect(await everything()).not.toContain(SECRET);

    await t.db.update(classesSubmissions).set({ attempt: 1, submittedAt: hours(-3) }).where(eq(classesSubmissions.id, work.id));
    expect(await everything()).not.toContain(SECRET);
    expect(await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at)).toMatchObject({ work: null, state: "taken_back" });

    // Returned, then edited by the student: the stored text is their revision now.
    await t.db
      .update(classesSubmissions)
      .set({ status: "returned", score: 7, feedback: "Good start.", gradedAt: hours(-2), returnedAt: hours(-2), updatedAt: hours(-1) })
      .where(eq(classesSubmissions.id, work.id));
    expect(await everything()).not.toContain(SECRET);
    const revising = (await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at))!;
    expect(revising.work).toMatchObject({ content: null, score: 7, feedback: "Good start." });

    // Correcting the returned grade tells the student, and still doesn't reveal the revision.
    const gradedAt = hours(-2).toISOString();
    expect(await gradeWork(s.teacher, gradeInput(s, assignment.id, { returned: true, gradedAt, score: "8" }), at)).toMatchObject({ status: "updated", notified: true });
    expect(await everything()).not.toContain(SECRET);

    await t.db.update(classesSubmissions).set({ status: "submitted", attempt: 2, submittedAt: NOW, updatedAt: NOW }).where(eq(classesSubmissions.id, work.id));
    expect((await getGrading(s.teacher, s.klass.id, assignment.id, s.student.id, at))?.work?.content?.body).toBe(SECRET);
  });
});

describe("gradebook", () => {
  it("averages returned scores by points and exports them without emails or formulas", async () => {
    const s = await setupClass(t.db);
    const formula = await createTestUser(t.db, { displayName: "=HYPERLINK(1)", username: "tricky" });
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: formula.id, role: "student" });
    const first = await addAssignment(t.db, s.klass.id, { title: "First", dueAt: hours(-48) });
    const second = await addAssignment(t.db, s.klass.id, { title: "Second", points: 50, dueAt: hours(-24) });
    await addAssignment(t.db, s.klass.id, { title: "Hidden draft", status: "draft" });
    const returned = { status: "returned" as const, gradedAt: NOW, returnedAt: NOW, updatedAt: NOW };
    await addWork(t.db, first.id, s.student.id, { ...returned, score: 10 });
    await addWork(t.db, second.id, s.student.id, { ...returned, score: 25 });
    await addWork(t.db, second.id, s.classmate.id, { score: 50 });

    const book = await getGradebook(s.teacher, s.klass.id, at);
    expect(book.assignments.map((column) => [column.title, column.average])).toEqual([["First", 100], ["Second", 50]]);
    expect(book.rows.map((row) => [row.displayName, row.average, row.missing])).toEqual([
      ["=HYPERLINK(1)", null, 2],
      ["Maya R.", 58, 0],
      ["Theo B.", null, 1],
    ]);

    const { csv, filename } = await exportGradebook(s.teacher, s.klass.id, at);
    const lines = csv.trim().split("\r\n");
    expect(filename).toBe("gradebook-speech-lab-2027-01-12.csv");
    expect(lines[0]).toBe("Name,Username,First (10 points),Second (50 points),Average (%),Missing,Present,Late,Excused,Absent");
    expect(lines[1]).toBe("'=HYPERLINK(1),tricky,,,,2,0,0,0,0");
    expect(lines[2]).toBe(`Maya R.,${s.student.username},10,25,58,0,0,0,0,0`);
    // Theo's score is saved but not returned, so it isn't final and stays out.
    expect(lines[3]).toBe(`Theo B.,${s.classmate.username},,,,1,0,0,0,0`);
    expect(csv).not.toContain("@");
    await t.db.delete(classesAssignments);
  });
});
