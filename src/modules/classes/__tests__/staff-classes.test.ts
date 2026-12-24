import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, learnCourses, learnLessons, practiceQuizzes, resourcesItems, user } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { classesClasses, classesMaterials, classesMembers, classesSubmissions, classesUpdates } from "../schema";
import {
  addPerson,
  changeJoinCode,
  createAssignment,
  createClass,
  createMaterial,
  createSessions,
  deleteClass,
  deleteMaterial,
  deleteUpdate,
  editUpdate,
  exportGradebook,
  markEveryonePresent,
  moveMaterial,
  pinUpdate,
  postUpdate,
  removePerson,
  setClassStatus,
  updateClass,
} from "../staff/mutations";
import {
  getAssignments,
  getClassHeader,
  getGradebook,
  getMaterialForm,
  getMaterials,
  getOverview,
  getPeople,
  getSessions,
  getSettingsPage,
  listStaffClasses,
  searchPeople,
} from "../staff/queries";
import { listClassMaterials } from "../student/queries";
import { addAssignment, addSession, addWork, auditActions, hours, inbox, NOW, setupClass } from "../staff/__tests__/fixtures";

const t = setupTestDb();

const details = { title: "Debate basics", summary: "Learn to argue both sides kindly." };

async function addCourse(status: "draft" | "published" = "published") {
  const [course] = await t.db
    .insert(learnCourses)
    .values({ slug: "speaking", title: "Speaking 101", summary: "Speak with confidence.", description: "A course.", level: "beginner", pillar: "speak", emoji: "microphone", tone: "coral", status })
    .returning();
  const lesson = (slug: string, position: number, lessonStatus: "draft" | "published") => ({
    courseId: course.id,
    slug,
    title: `Lesson ${slug}`,
    summary: `About ${slug}.`,
    body: "Text.",
    minutes: 5,
    position,
    status: lessonStatus,
    checks: [],
  });
  const lessons = await t.db
    .insert(learnLessons)
    .values([lesson("closings", 3, "published"), lesson("openings", 1, "published"), lesson("secret", 2, "draft")])
    .returning();
  return { course, lessons };
}

const materialsOf = (classId: string) =>
  t.db.select().from(classesMaterials).where(eq(classesMaterials.classId, classId)).orderBy(asc(classesMaterials.position));

describe("creating a class", () => {
  it("starts as a draft taught by its creator, with the course and its published lessons in order", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course } = await addCourse();
    const { id } = await createClass(leader, { ...details, courseId: course.id });

    const [klass] = await t.db.select().from(classesClasses).where(eq(classesClasses.id, id));
    expect(klass).toMatchObject({ status: "draft", enrollment: "code", courseId: course.id });
    expect(klass.joinCode).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect((await materialsOf(id)).map((row) => [row.kind, row.href])).toEqual([
      ["course", "/learn/speaking"],
      ["lesson", "/learn/speaking/openings"],
      ["lesson", "/learn/speaking/closings"],
    ]);
    expect((await getPeople(leader, id)).teachers.map((row) => row.userId)).toEqual([leader.id]);
  });

  it("is for leaders and the advisor who may post", async () => {
    const { course } = await addCourse("draft");
    const [member, guest, leader, waiting, paused] = await Promise.all([
      createTestUser(t.db),
      createTestUser(t.db, { role: "guest" }),
      createTestUser(t.db, { role: "leader" }),
      createTestUser(t.db, { role: "leader", consentStatus: "pending" }),
      createTestUser(t.db, { role: "leader", banned: true }),
    ]);
    await expect(createClass(member, details)).rejects.toThrow("Only club leaders");
    await expect(createClass(guest, details)).rejects.toThrow("Only club leaders");
    await expect(createClass(waiting, details)).rejects.toThrow("parent");
    await expect(createClass(paused, details)).rejects.toThrow("sign in again");
    await expect(createClass(leader, { ...details, courseId: course.id })).rejects.toThrow("isn't published");
    await expect(createClass(leader, { ...details, onlineUrl: "javascript:alert(1)" })).rejects.toThrow("https://");
    await expect(createClass(leader, { ...details, summary: "Text me at 425-555-0123." })).rejects.toThrow("personal contact details");
    expect(await t.db.select().from(classesClasses)).toHaveLength(0);
  });
});

describe("who can run a class", () => {
  it("keeps every read and write away from leaders who don't teach it", async () => {
    const s = await setupClass(t.db);
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: s.otherLeader.id, role: "student" });
    const stranger = await createTestUser(t.db, { role: "leader" });
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-2) });
    const ref = { classId: s.klass.id };
    const attempts = [
      (viewer: { id: string }) => getClassHeader(viewer, s.klass.id),
      (viewer: { id: string }) => getOverview(viewer, s.klass.id),
      (viewer: { id: string }) => getPeople(viewer, s.klass.id),
      (viewer: { id: string }) => getSessions(viewer, s.klass.id),
      (viewer: { id: string }) => getAssignments(viewer, s.klass.id),
      (viewer: { id: string }) => getGradebook(viewer, s.klass.id),
      (viewer: { id: string }) => getMaterials(viewer, s.klass.id),
      (viewer: { id: string }) => getSettingsPage(viewer, s.klass.id),
      (viewer: { id: string }) => searchPeople(viewer, { ...ref, role: "student", query: "zoe" }),
      (viewer: { id: string }) => exportGradebook(viewer, s.klass.id),
      (viewer: { id: string }) => postUpdate(viewer, { ...ref, body: "Hello" }),
      (viewer: { id: string }) => addPerson(viewer, { ...ref, userId: s.outsider.id, role: "student" }),
      (viewer: { id: string }) => removePerson(viewer, { ...ref, userId: s.student.id }),
      (viewer: { id: string }) => markEveryonePresent(viewer, { ...ref, sessionId: session.id }, { now: NOW }),
      (viewer: { id: string }) => setClassStatus(viewer, { ...ref, to: "archived" }),
      (viewer: { id: string }) => changeJoinCode(viewer, ref),
    ];
    for (const attempt of attempts) {
      await expect(attempt(stranger)).rejects.toThrow("isn't available");
      await expect(attempt(s.otherLeader)).rejects.toThrow("Only this class's teachers");
      await expect(attempt(s.student)).rejects.toThrow("Only this class's teachers");
    }
    await expect(getOverview(s.admin, s.klass.id)).resolves.toBeTruthy();
    await expect(getOverview(s.coTeacher, s.klass.id)).resolves.toBeTruthy();
  });

  it("lists only the classes a leader teaches, and every class for the advisor", async () => {
    const s = await setupClass(t.db);
    await t.db.insert(classesMembers).values({ classId: s.klass.id, userId: s.otherLeader.id, role: "student" });
    const own = await createClass(s.otherLeader, details);
    await addSession(t.db, s.klass.id, { title: "Later", startsAt: hours(50) });
    await addSession(t.db, s.klass.id, { title: "Tonight", startsAt: hours(5) });
    await addWork(t.db, (await addAssignment(t.db, s.klass.id)).id, s.student.id);

    expect((await listStaffClasses(s.otherLeader, { now: NOW })).classes.map((card) => card.id)).toEqual([own.id]);
    const { classes, today } = await listStaffClasses(s.admin, { now: NOW });
    expect(classes.map((card) => card.id)).toEqual([s.klass.id, own.id]);
    expect(classes[0]).toMatchObject({ students: 3, waiting: 1, teaching: false, teachers: ["Leo K.", "Nia P."], nextSession: { title: "Tonight" } });
    expect(today.map((session) => session.title)).toEqual(["Tonight"]);
    await expect(listStaffClasses(s.student)).rejects.toThrow("Only club leaders");
  });
});

describe("class status", () => {
  it("tells students added to a draft once it's published, and nobody before that", async () => {
    const s = await setupClass(t.db, { status: "draft" });
    await postUpdate(s.teacher, { classId: s.klass.id, body: "Welcome!" });
    await addPerson(s.teacher, { classId: s.klass.id, userId: s.outsider.id, role: "student" });
    await createAssignment(s.teacher, { classId: s.klass.id, title: "Warm-up", publish: true }, { now: NOW });
    expect(await inbox(t.db, s.student.id)).toHaveLength(0);
    expect(await inbox(t.db, s.outsider.id)).toHaveLength(0);

    await expect(setClassStatus(s.teacher, { classId: s.klass.id, to: "archived" })).rejects.toThrow("Publish this class before");
    expect(await setClassStatus(s.teacher, { classId: s.klass.id, to: "active" })).toMatchObject({ from: "draft", to: "active", notified: 3 });
    expect((await inbox(t.db, s.outsider.id)).map((n) => [n.type, n.href])).toEqual([["class_opened", `/classes/${s.klass.id}`]]);
    expect(await inbox(t.db, s.teacher.id)).toHaveLength(0);
  });

  it("makes an archived class read-only until it's reopened", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    const session = await addSession(t.db, s.klass.id, { startsAt: hours(-2) });
    await setClassStatus(s.teacher, { ...ref, to: "archived" });
    const changes = [
      updateClass(s.teacher, { ...ref, ...details }),
      postUpdate(s.teacher, { ...ref, body: "Hello" }),
      addPerson(s.admin, { ...ref, userId: s.outsider.id, role: "student" }),
      removePerson(s.teacher, { ...ref, userId: s.student.id }),
      changeJoinCode(s.teacher, ref),
      createSessions(s.teacher, { ...ref, title: "Extra", date: "2027-01-20", startTime: "16:30", endTime: "17:30" }, { now: NOW }),
      markEveryonePresent(s.teacher, { ...ref, sessionId: session.id }, { now: NOW }),
      createAssignment(s.teacher, { ...ref, title: "Extra work" }, { now: NOW }),
      createMaterial(s.teacher, { ...ref, kind: "page", title: "Notes", body: "Read this." }),
      deleteClass(s.teacher, { ...ref, confirmTitle: "Speech lab" }),
    ];
    for (const result of await Promise.allSettled(changes)) {
      expect(result.status === "rejected" && result.reason.message).toContain("archived");
    }
    await setClassStatus(s.teacher, { ...ref, to: "active" });
    await expect(postUpdate(s.teacher, { ...ref, body: "We're back." })).resolves.toMatchObject({ notified: 2 });
    expect(await auditActions(t.db)).toEqual(["class.archived", "class.reopened", "class.update_posted"]);
  });
});

describe("settings", () => {
  it("won't shrink a class below its enrollment, or add students beyond the limit", async () => {
    const s = await setupClass(t.db, { capacity: 2 });
    const ref = { classId: s.klass.id };
    await expect(addPerson(s.teacher, { ...ref, userId: s.outsider.id, role: "student" })).rejects.toThrow("class is full (2 of 2)");
    await expect(updateClass(s.teacher, { ...ref, ...details, capacity: 1 })).rejects.toThrow("at least 2");
    await updateClass(s.teacher, { ...ref, ...details, capacity: "3" });
    await addPerson(s.teacher, { ...ref, userId: s.outsider.id, role: "student" });
    expect((await getPeople(s.teacher, s.klass.id)).students).toHaveLength(3);
  });

  it("replaces the join code without writing it to the audit log", async () => {
    const s = await setupClass(t.db);
    const { joinCode } = await changeJoinCode(s.teacher, { classId: s.klass.id });
    expect(joinCode).not.toBe("K7Q2M9");
    expect(JSON.stringify(await t.db.select().from(auditLog))).not.toContain(joinCode);
  });

  it("deletes a class only with its title typed and while nothing was ever turned in", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    const assignment = await addAssignment(t.db, s.klass.id);
    // Turned in, then taken back, by someone who left since: it still counts as student work.
    const work = await addWork(t.db, assignment.id, s.student.id, { status: "draft", attempt: 1 });
    await removePerson(s.teacher, { ...ref, userId: s.student.id });
    await expect(deleteClass(s.teacher, { ...ref, confirmTitle: "Speech" })).rejects.toThrow("exactly");
    await expect(deleteClass(s.teacher, { ...ref, confirmTitle: "speech  lab" })).rejects.toThrow("Archive it instead");
    expect((await getSettingsPage(s.teacher, s.klass.id)).hasTurnedInWork).toBe(true);

    await t.db.update(classesSubmissions).set({ attempt: 0, submittedAt: null }).where(eq(classesSubmissions.id, work.id));
    await deleteClass(s.teacher, { ...ref, confirmTitle: "Speech lab" });
    expect(await t.db.select().from(classesClasses)).toHaveLength(0);
  });
});

describe("people", () => {
  it("only lets leaders co-teach and never removes the last working teacher", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    await expect(addPerson(s.teacher, { ...ref, userId: s.outsider.id, role: "teacher" })).rejects.toThrow("isn't a club leader");
    await expect(addPerson(s.teacher, { ...ref, userId: s.admin.id, role: "student" })).rejects.toThrow("runs every class");
    await expect(addPerson(s.teacher, { ...ref, userId: s.student.id, role: "student" })).rejects.toThrow("already a student");
    await addPerson(s.teacher, { ...ref, userId: s.otherLeader.id, role: "teacher" });
    expect((await inbox(t.db, s.otherLeader.id)).map((n) => n.href)).toEqual([`/admin/classes/${s.klass.id}`]);

    // Two of the three teachers lose the role: the one left can't go, not even when the advisor asks.
    await t.db.update(user).set({ role: "member" }).where(eq(user.id, s.coTeacher.id));
    await t.db.update(user).set({ banned: true }).where(eq(user.id, s.otherLeader.id));
    await expect(removePerson(s.teacher, { ...ref, userId: s.teacher.id })).rejects.toThrow("always needs a teacher");
    await expect(removePerson(s.admin, { ...ref, userId: s.teacher.id })).rejects.toThrow("always needs a teacher");
    await expect(getOverview(s.coTeacher, s.klass.id)).rejects.toThrow("isn't available");
    // A former leader can come back as a student.
    await addPerson(s.teacher, { ...ref, userId: s.coTeacher.id, role: "student" });
    expect((await getPeople(s.teacher, s.klass.id)).students.map((row) => row.displayName)).toContain("Nia P.");
  });

  it("keeps a removed student's work and gives it back when they rejoin", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    await addWork(t.db, (await addAssignment(t.db, s.klass.id)).id, s.student.id, { status: "returned", score: 9, returnedAt: NOW, gradedAt: NOW });
    await removePerson(s.teacher, { ...ref, userId: s.student.id });
    expect((await getPeople(s.teacher, s.klass.id)).students.map((row) => row.userId)).toEqual([s.classmate.id]);
    await addPerson(s.teacher, { ...ref, userId: s.student.id, role: "student" });
    expect((await getPeople(s.teacher, s.klass.id)).students.find((row) => row.userId === s.student.id)?.average).toBe(90);
  });

  it("finds people by name or username, without paused accounts, guests or the advisor", async () => {
    const s = await setupClass(t.db);
    await createTestUser(t.db, { displayName: "Zoe Guest", role: "guest" });
    await createTestUser(t.db, { displayName: "Zoe Paused", banned: true });
    await createTestUser(t.db, { displayName: "Zoe 100%", username: "zoe_two", consentStatus: "pending" });
    const names = async (role: string, query: string) => (await searchPeople(s.teacher, { classId: s.klass.id, role, query })).map((row) => row.displayName);
    expect(await names("student", "zoe")).toEqual(["Zoe 100%", "Zoe L."]);
    expect(await names("student", "@zoe_two")).toEqual(["Zoe 100%"]);
    expect(await names("student", "0%")).toEqual(["Zoe 100%"]);
    expect(await names("student", "z")).toEqual([]);
    expect(await names("student", "advisor")).toEqual([]);
    expect(await names("teacher", "zoe")).toEqual([]);
    expect(await names("teacher", "omar")).toEqual(["Omar S."]);
  });

  it("shows who is waiting for parent consent to the advisor only", async () => {
    const s = await setupClass(t.db);
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, s.student.id));
    const flagged = async (viewer: { id: string }) => (await getPeople(viewer, s.klass.id)).students.filter((row) => row.consentPending).length;
    expect(await flagged(s.admin)).toBe(1);
    expect(await flagged(s.teacher)).toBe(0);
  });
});

describe("class updates", () => {
  it("notifies the active students and keeps the author's words theirs", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    await t.db.update(user).set({ banned: true }).where(eq(user.id, s.classmate.id));
    const { id, notified } = await postUpdate(s.teacher, { ...ref, body: "Bring **two** index cards.", pinned: "on" });
    expect(notified).toBe(1);
    expect((await inbox(t.db, s.student.id))[0]).toMatchObject({ type: "class_update", body: "Bring two index cards.", href: `/classes/${s.klass.id}` });

    await expect(editUpdate(s.coTeacher, { ...ref, updateId: id, body: "No cards." })).rejects.toThrow("Only the person who wrote");
    await editUpdate(s.teacher, { ...ref, updateId: id, body: "Bring three index cards." });
    await pinUpdate(s.coTeacher, { ...ref, updateId: id, pinned: false });
    const { updates } = await getOverview(s.coTeacher, s.klass.id, { now: NOW });
    expect(updates[0]).toMatchObject({ body: "Bring three index cards.", pinned: false, canEdit: false });
    expect(updates[0].editedAt).not.toBeNull();
    expect(await inbox(t.db, s.student.id)).toHaveLength(1);
    await expect(postUpdate(s.teacher, { ...ref, body: "My insta is @leo_k" })).rejects.toThrow("personal contact details");
  });

  it("only touches updates of its own class", async () => {
    const s = await setupClass(t.db);
    const other = await createClass(s.teacher, details);
    const { id } = await postUpdate(s.teacher, { classId: s.klass.id, body: "Hello" });
    await expect(deleteUpdate(s.teacher, { classId: other.id, updateId: id })).rejects.toThrow("isn't there");
    expect(await t.db.select().from(classesUpdates)).toHaveLength(1);
  });
});

describe("materials", () => {
  it("only adds what is published, once, with an address from the site itself", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    const { course, lessons } = await addCourse();
    const [draftQuiz, quiz] = await t.db
      .insert(practiceQuizzes)
      .values([
        { slug: "hidden", title: "Hidden quiz", description: "Not yet.", category: "speaking", difficulty: "easy", published: false, createdBy: s.admin.id },
        { slug: "hooks", title: "Hooks quiz", description: "Openings.", category: "speaking", difficulty: "easy", published: true, createdBy: s.admin.id },
      ] as (typeof practiceQuizzes.$inferInsert)[])
      .returning();
    const [waiting, resource] = await t.db
      .insert(resourcesItems)
      .values([
        { kind: "guide", topic: "speaking", title: "Waiting guide", description: "Not approved.", body: "Text", status: "pending", source: "staff" },
        { kind: "guide", topic: "speaking", title: "Outline guide", description: "How to outline.", body: "Text", status: "published", source: "staff" },
      ])
      .returning();
    const add = (kind: string, itemId: string, extra = {}) => createMaterial(s.teacher, { ...ref, kind, itemId, href: "https://evil.example", ...extra });

    await expect(add("quiz", draftQuiz.id)).rejects.toThrow("isn't published");
    await expect(add("resource", waiting.id)).rejects.toThrow("isn't published");
    await expect(add("lesson", lessons.find((lesson) => lesson.slug === "secret")!.id)).rejects.toThrow("isn't published");
    await add("quiz", quiz.id, { title: "Warm-up quiz" });
    await add("resource", resource.id);
    await add("lesson", lessons.find((lesson) => lesson.slug === "openings")!.id);
    await expect(add("quiz", quiz.id)).rejects.toThrow("already in this class");
    // The course brings the lesson that isn't there yet.
    await add("course", course.id, { withLessons: "on" });
    expect((await materialsOf(s.klass.id)).map((row) => [row.title, row.href])).toEqual([
      ["Warm-up quiz", "/practice/hooks"],
      ["Outline guide", `/resources/${resource.id}`],
      ["Lesson openings", "/learn/speaking/openings"],
      ["Speaking 101", "/learn/speaking"],
      ["Lesson closings", "/learn/speaking/closings"],
    ]);
    const { library, klass } = await getMaterialForm(s.teacher, s.klass.id);
    expect(klass.courseId).toBe(course.id);
    expect(library.quiz.map((item) => [item.title, item.added])).toEqual([["Hooks quiz", true]]);
    expect(library.resource.map((item) => item.title)).toEqual(["Outline guide"]);
  });

  it("says when something it links to is no longer published, to teachers and students", async () => {
    const s = await setupClass(t.db);
    const { lessons } = await addCourse();
    const [resource] = await t.db
      .insert(resourcesItems)
      .values({ kind: "guide", topic: "speaking", title: "Outline guide", description: "How to outline.", body: "Text", status: "published", source: "staff" })
      .returning();
    const openings = lessons.find((lesson) => lesson.slug === "openings")!;
    const add = (kind: string, extra: object) => createMaterial(s.teacher, { classId: s.klass.id, kind, ...extra });
    await add("resource", { itemId: resource.id });
    await add("lesson", { itemId: openings.id });
    await add("page", { title: "Handout", body: "Read this." });
    const forTeacher = async () => (await getMaterials(s.teacher, s.klass.id)).groups[0].items.map((item) => item.available);
    const forStudent = async () => (await listClassMaterials(s.student, s.klass.id))!.map((item) => item.href !== null);
    expect([await forTeacher(), await forStudent()]).toEqual([[true, true, true], [true, true, true]]);

    await t.db.update(resourcesItems).set({ status: "hidden" }).where(eq(resourcesItems.id, resource.id));
    await t.db.update(learnLessons).set({ status: "draft" }).where(eq(learnLessons.id, openings.id));
    expect([await forTeacher(), await forStudent()]).toEqual([[false, false, true], [false, false, true]]);
  });

  it("moves a material within its group and refuses ids from other classes", async () => {
    const s = await setupClass(t.db);
    const ref = { classId: s.klass.id };
    const session = await addSession(t.db, s.klass.id);
    const page = (title: string, sessionId?: string) => createMaterial(s.teacher, { ...ref, kind: "page", title, body: "Read this.", sessionId }).then((row) => row.ids[0]);
    const first = await page("First");
    await page("In session", session.id);
    const last = await page("Last");
    const groups = async () => (await getMaterials(s.teacher, s.klass.id)).groups.map((group) => group.items.map((item) => item.title));

    expect(await moveMaterial(s.teacher, { ...ref, materialId: last, direction: "up" })).toMatchObject({ moved: true });
    expect(await groups()).toEqual([["Last", "First"], ["In session"]]);
    expect(await moveMaterial(s.teacher, { ...ref, materialId: first, direction: "down" })).toMatchObject({ moved: false });

    const other = await createClass(s.teacher, details);
    const foreign = await addSession(t.db, other.id);
    await expect(moveMaterial(s.teacher, { classId: other.id, materialId: first, direction: "up" })).rejects.toThrow("isn't in this class");
    await expect(deleteMaterial(s.teacher, { classId: other.id, materialId: first })).rejects.toThrow("isn't in this class");
    await expect(page("Wrong session", foreign.id)).rejects.toThrow("session isn't in this class");
    await expect(createMaterial(s.teacher, { ...ref, kind: "link", title: "Old site", url: "http://example.org" })).rejects.toThrow("https://");
    const link = await createMaterial(s.teacher, { ...ref, kind: "link", title: "Speech archive", url: "example.org/talks" });
    expect((await t.db.select().from(classesMaterials).where(eq(classesMaterials.id, link.ids[0])))[0].url).toBe("https://example.org/talks");
  });
});
