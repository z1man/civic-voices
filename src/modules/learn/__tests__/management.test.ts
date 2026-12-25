import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { auditLog, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { getManagedCourse, getManagedLesson, getPublicCourse, getPublicPreview, listManagedCourses, listPublicCourses, listPublishedCourses } from "../queries";
import { learnCourses, learnLessons } from "../schema";
import {
  courseVersion, createCourse, createLesson, lessonVersion, setCourseListed, setCoursePublication, setLessonPublication, updateCourse,
  updateLesson,
} from "../service";
import { courseInput, lessonInput, publishedCourse } from "./fixtures";

const t = setupTestDb();

it("authorizes every management read and mutation, including direct IDs and stale manager sessions", async () => {
  const member = await createTestUser(t.db);
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course, lessons } = await publishedCourse(t.db, 1);
  const forbidden = [
    () => createCourse(member, courseInput()),
    () => updateCourse(member, course.id, courseInput()),
    () => setCoursePublication(member, course.id, "draft"),
    () => setCourseListed(member, course.id, true),
    () => createLesson(member, course.id, lessonInput()),
    () => updateLesson(member, course.id, lessons[0].id, lessonInput()),
    () => setLessonPublication(member, course.id, lessons[0].id, "draft"),
    () => listManagedCourses(member),
    () => getManagedCourse(member, course.id),
    () => getManagedLesson(member, course.id, lessons[0].id),
  ];
  for (const run of forbidden) await expect(run()).rejects.toThrow(UserFacingError);
  await t.db.update(user).set({ role: "member" }).where(eq(user.id, leader.id));
  await expect(updateCourse(leader, course.id, courseInput())).rejects.toThrow("Only course managers");
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
});

it("requires parent consent for every curriculum write even when the actor has course-management permission", async () => {
  const pending = await createTestUser(t.db, { role: "leader", ageBand: "under13" });
  const approved = await createTestUser(t.db, { role: "leader", consentStatus: "granted" });
  const { course, lessons } = await publishedCourse(t.db, 2);
  const forbidden = [
    () => createCourse(pending, courseInput()),
    () => updateCourse(pending, course.id, courseInput()),
    () => createLesson(pending, course.id, lessonInput()),
    () => updateLesson(pending, course.id, lessons[0].id, lessonInput()),
    ...(["draft", "published"] as const).flatMap((status) => [
      () => setCoursePublication(pending, course.id, status),
      () => setLessonPublication(pending, course.id, lessons[0].id, status),
    ]),
  ];
  for (const run of forbidden) await expect(run()).rejects.toThrow("parent's permission");
  await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, approved.id));
  await expect(updateCourse(approved, course.id, courseInput())).rejects.toThrow("parent's permission");
  await expect(setLessonPublication(approved, course.id, lessons[0].id, "draft")).rejects.toThrow("parent's permission");
  expect(await t.db.select().from(learnCourses)).toEqual([course]);
  expect(await t.db.select().from(learnLessons)).toEqual(lessons);
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
  expect((await getManagedCourse(pending, course.id))?.course.id).toBe(course.id);
});

it("rejects flagged course text in every editable field instead of saving drafts or altering published content", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const { course } = await publishedCourse(t.db, 1);
  const unsafe = [
    courseInput({ title: "Contact student@example.com" }),
    courseInput({ summary: "Call 425-555-0123 to get started." }),
    courseInput({ description: "This bullshit explanation is not suitable for the curriculum." }),
    courseInput({ slug: "contact-425-555-0123" }),
    courseInput({ sources: [{ title: "Contact student@example.com", url: "https://example.org" }] }),
    courseInput({ sources: [{ title: "Personal contact", url: "https://instagram.com/example" }] }),
  ];
  for (const input of unsafe) {
    await expect(createCourse(admin, input)).rejects.toThrow("course contains flagged text");
    await expect(updateCourse(admin, course.id, input)).rejects.toThrow("course contains flagged text");
  }
  expect(await t.db.select().from(learnCourses)).toEqual([course]);
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
});

it("screens lesson prose and every knowledge-check field, rejecting flags for both creation and live edits", async () => {
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course, lessons } = await publishedCourse(t.db, 1);
  const unsafe = [
    lessonInput({ title: "Contact student@example.com" }),
    lessonInput({ summary: "Call 425-555-0123 to practice this lesson." }),
    lessonInput({ body: "This bullshit explanation should not appear in a lesson." }),
    lessonInput({ slug: "contact-425-555-0123" }),
    ...[
      { id: "stfu" },
      { prompt: "Can you contact student@example.com?" },
      { choices: ["Call 425-555-0123", "A clear opening", "No pauses"] },
      { explanation: "The meeting is at 123 Main Street." },
    ].map((patch) => lessonInput({
      checks: lessonInput().checks.map((check, index) => index === 0 ? { ...check, ...patch } : check),
    })),
  ];
  for (const input of unsafe) {
    await expect(createLesson(leader, course.id, input)).rejects.toThrow("lesson contains flagged text");
    await expect(updateLesson(leader, course.id, lessons[0].id, input)).rejects.toThrow("lesson contains flagged text");
  }
  expect(await t.db.select().from(learnLessons)).toEqual(lessons);
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
});

it("re-screens stored course and lesson text before publication, including already-published children and repeated publish requests", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const { course, lessons } = await publishedCourse(t.db, 1);
  await t.db.update(learnCourses).set({ status: "draft", description: "Contact student@example.com to join this course." })
    .where(eq(learnCourses.id, course.id));
  await expect(setCoursePublication(admin, course.id, "published")).rejects.toThrow("course contains flagged text");
  await t.db.update(learnCourses).set({ description: course.description }).where(eq(learnCourses.id, course.id));
  const unsafeChecks = lessons[0].checks.map((check, index) =>
    index === 0 ? { ...check, explanation: "Call 425-555-0123 for the explanation." } : check);
  await t.db.update(learnLessons).set({ checks: unsafeChecks }).where(eq(learnLessons.id, lessons[0].id));
  await expect(setCoursePublication(admin, course.id, "published")).rejects.toThrow("lesson contains flagged text");
  await expect(setLessonPublication(admin, course.id, lessons[0].id, "published")).rejects.toThrow("lesson contains flagged text");
  await setLessonPublication(admin, course.id, lessons[0].id, "draft");
  await expect(setLessonPublication(admin, course.id, lessons[0].id, "published")).rejects.toThrow("lesson contains flagged text");
  expect((await t.db.select().from(learnCourses))[0].status).toBe("draft");
  expect((await t.db.select().from(learnLessons))[0].status).toBe("draft");
  expect((await t.db.select().from(auditLog)).map((entry) => entry.action)).toEqual(["learn.lesson_unpublished"]);
});

it("provides audited course/lesson drafts, edits, ordering and publication with no empty published courses", async () => {
  const leader = await createTestUser(t.db, { role: "leader" });
  const course = await createCourse(leader, courseInput());
  expect(course.status).toBe("draft");
  await expect(setCoursePublication(leader, course.id, "published")).rejects.toThrow("at least one lesson");
  const lesson = await createLesson(leader, course.id, lessonInput());
  expect(lesson.status).toBe("draft");
  await updateCourse(leader, course.id, courseInput({ slug: course.slug, title: "A carefully edited course" }));
  await updateLesson(leader, course.id, lesson.id, lessonInput({ position: 3, title: "A revised opening" }));
  await setLessonPublication(leader, course.id, lesson.id, "published");
  await setCoursePublication(leader, course.id, "published");
  await expect(setLessonPublication(leader, course.id, lesson.id, "draft")).rejects.toThrow("only published lesson");
  expect((await getManagedCourse(leader, course.id))?.lessons[0]).toMatchObject({ position: 3, title: "A revised opening" });
  await setCoursePublication(leader, course.id, "draft");
  await setLessonPublication(leader, course.id, lesson.id, "draft");
  const audits = await t.db.select().from(auditLog);
  expect(audits.map((item) => item.action)).toEqual([
    "learn.course_created", "learn.lesson_created", "learn.course_updated", "learn.lesson_updated",
    "learn.lesson_published", "learn.course_published", "learn.course_unpublished", "learn.lesson_unpublished",
  ]);
  expect(audits.every((item) => item.actorId === leader.id)).toBe(true);
});

it("lets only the advisor decide what is on the public website, apart from publishing for members", async () => {
  const advisorOnly = `Only ${CLUB.advisor.name} can change`;
  const admin = await createTestUser(t.db, { role: "admin" });
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course } = await publishedCourse(t.db, 1);
  const publicReads = async () => [
    (await listPublicCourses()).map((item) => item.slug), !!await getPublicCourse(course.slug), !!await getPublicPreview(course.slug),
  ];
  const hidden = [[], false, false];
  const shown = [[course.slug], true, true];

  // A leader's published course is for members. Neither the switch nor an edit with an extra field changes that.
  await expect(setCourseListed(leader, course.id, true)).rejects.toThrow(advisorOnly);
  await updateCourse(leader, course.id, { ...courseInput({ slug: course.slug }), publicListed: true });
  expect((await createCourse(leader, { ...courseInput(), publicListed: true })).publicListed).toBe(false);
  expect(await publicReads()).toEqual(hidden);

  await setCourseListed(admin, course.id, true);
  await setCourseListed(admin, course.id, true);
  expect(await publicReads()).toEqual(shown);
  await expect(setCourseListed(leader, course.id, false)).rejects.toThrow(advisorOnly);
  await setCourseListed(admin, course.id, false);
  expect(await publicReads()).toEqual(hidden);
  expect((await listPublishedCourses(leader)).map((item) => item.slug)).toContain(course.slug);

  // On a draft the switch takes effect with publishing. That puts the course on the internet, so a leader can't do it.
  await setCoursePublication(leader, course.id, "draft");
  await setCourseListed(admin, course.id, true);
  await updateCourse(leader, course.id, courseInput({ slug: course.slug, summary: "An edit while the course is down." }));
  await expect(setCoursePublication(leader, course.id, "published")).rejects.toThrow(`only ${CLUB.advisor.name} can publish it`);
  expect(await publicReads()).toEqual(hidden);
  await setCoursePublication(admin, course.id, "published");
  expect(await publicReads()).toEqual(shown);

  // An open admin page of someone who isn't the advisor anymore can't change it either.
  await t.db.update(user).set({ role: "leader" }).where(eq(user.id, admin.id));
  await expect(setCourseListed(admin, course.id, false)).rejects.toThrow(advisorOnly);
  const audits = (await t.db.select().from(auditLog)).filter((entry) => entry.action.endsWith("listed"));
  expect(audits.map((entry) => [entry.action, entry.actorId, entry.targetId])).toEqual(
    ["learn.course_listed", "learn.course_unlisted", "learn.course_listed"].map((action) => [action, admin.id, course.id]));
});

it("needs the advisor for every change to what visitors read about a public course, but not for drafts in it", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course, lessons } = await publishedCourse(t.db, 2, { publicListed: true });
  const publicText = async () => JSON.stringify([await getPublicCourse(course.slug), await getPublicPreview(course.slug)]);
  const before = await publicText();
  const details = courseInput({ slug: course.slug, description: "Anything a leader would like the internet to read." });
  const draft = await createLesson(leader, course.id, lessonInput({ slug: "a-new-start", position: 1, title: "A draft that would come first" }));
  for (const change of [
    () => updateCourse(leader, course.id, details),
    () => updateLesson(leader, course.id, lessons[0].id, lessonInput({ slug: "lesson-1", body: "Another text for the lesson everyone can read." })),
    () => updateLesson(leader, course.id, lessons[1].id, lessonInput({ slug: "lesson-2", position: 1 })),
    () => setLessonPublication(leader, course.id, draft.id, "published"),
  ]) await expect(change()).rejects.toThrow(`only ${CLUB.advisor.name} can change what visitors read`);
  await updateLesson(leader, course.id, draft.id, lessonInput({ slug: "a-new-start", position: 1, title: "A better draft" }));
  expect(await publicText()).toBe(before);

  await updateCourse(admin, course.id, details);
  await setLessonPublication(admin, course.id, draft.id, "published");
  expect(await getPublicPreview(course.slug)).toMatchObject({ course: { description: details.description }, lesson: { title: "A better draft" } });
  // Off the public website, the course is the leaders' to edit again.
  await setCourseListed(admin, course.id, false);
  await updateCourse(leader, course.id, courseInput({ slug: course.slug }));
  await updateLesson(leader, course.id, lessons[0].id, lessonInput({ slug: "lesson-1", position: 4 }));
});

it("lets leaders take public text down, without showing visitors a lesson nobody agreed to", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course, lessons } = await publishedCourse(t.db, 3, { publicListed: true });
  const lessonsShown = async () => (await getPublicPreview(course.slug))?.course.lessonCount ?? 0;
  expect((await setLessonPublication(leader, course.id, lessons[2].id, "draft")).leftWebsite).toBe(false);
  expect(await lessonsShown()).toBe(2);
  // Without the first lesson, visitors could read all of the second one. For members nothing else changes.
  expect((await setLessonPublication(leader, course.id, lessons[0].id, "draft")).leftWebsite).toBe(true);
  expect(await lessonsShown()).toBe(0);
  expect((await listPublishedCourses(leader))[0]).toMatchObject({ id: course.id, totalLessons: 1 });

  await setLessonPublication(leader, course.id, lessons[0].id, "published");
  await setCourseListed(admin, course.id, true);
  expect((await setLessonPublication(admin, course.id, lessons[0].id, "draft")).leftWebsite).toBe(false);
  expect(await lessonsShown()).toBe(1);
  await setCoursePublication(leader, course.id, "draft");
  expect(await lessonsShown()).toBe(0);
});

it("puts on the public website what the advisor had on screen, never an edit that came in between", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const leader = await createTestUser(t.db, { role: "leader" });
  const { course, lessons } = await publishedCourse(t.db, 1);
  const onScreen = async () => {
    const page = (await getManagedCourse(admin, course.id))!;
    return { version: courseVersion(page.course, page.lessons) };
  };
  const changed = "changed this after you opened it";
  let page = await onScreen();
  await updateLesson(leader, course.id, lessons[0].id, lessonInput({ slug: "lesson-1", body: "Swapped in just before the switch was turned on." }));
  await expect(setCourseListed(admin, course.id, true, page)).rejects.toThrow(changed);
  await setCourseListed(admin, course.id, true, await onScreen());

  const draft = await createLesson(leader, course.id, lessonInput({ slug: "a-draft" }));
  await updateLesson(leader, course.id, draft.id, lessonInput({ slug: "a-draft", body: "Swapped in just before the lesson was published." }));
  await expect(setLessonPublication(admin, course.id, draft.id, "published", { version: lessonVersion(draft) })).rejects.toThrow(changed);

  await setCoursePublication(leader, course.id, "draft");
  page = await onScreen();
  await updateCourse(leader, course.id, courseInput({ slug: course.slug, summary: "Swapped in just before the course was published." }));
  await expect(setCoursePublication(admin, course.id, "published", page)).rejects.toThrow(changed);
  // The switch is checked on a draft too. It isn't an edit itself, so the same page can publish right after it.
  await setCourseListed(admin, course.id, false);
  await expect(setCourseListed(admin, course.id, true, page)).rejects.toThrow(changed);
  page = await onScreen();
  await setCourseListed(admin, course.id, true, page);
  await setCoursePublication(admin, course.id, "published", page);
  expect(await getPublicCourse(course.slug)).toMatchObject({ summary: "Swapped in just before the course was published." });
});

it("rejects duplicate slugs, malformed check keys, and cross-course lesson mutations without partial edits", async () => {
  const leader = await createTestUser(t.db, { role: "leader" });
  const first = await publishedCourse(t.db, 1);
  const second = await publishedCourse(t.db, 1);
  await expect(createCourse(leader, courseInput({ slug: first.course.slug }))).rejects.toThrow("address is already in use");
  await expect(createLesson(leader, first.course.id, lessonInput({ slug: first.lessons[0].slug }))).rejects.toThrow("address is already in use");
  await expect(updateLesson(leader, second.course.id, first.lessons[0].id, lessonInput())).rejects.toThrow("in this course");
  await expect(updateLesson(leader, first.course.id, first.lessons[0].id, lessonInput({
    checks: lessonInput().checks.map((check) => ({ ...check, answerIndex: 3 })),
  }))).rejects.toThrow(UserFacingError);
  expect((await t.db.select().from(learnLessons).where(eq(learnLessons.id, first.lessons[0].id)))[0].revision).toBe(1);
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
});

it("rolls back the audit and management change together", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  await expect(t.db.transaction(async (tx) => {
    await createCourse(admin, courseInput(), { db: tx });
    throw new Error("Roll back this transaction");
  })).rejects.toThrow("Roll back");
  expect(await t.db.select().from(learnCourses)).toHaveLength(0);
  expect(await t.db.select().from(auditLog)).toHaveLength(0);
});
