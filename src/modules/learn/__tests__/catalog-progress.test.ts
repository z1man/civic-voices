import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { UserFacingError } from "@/lib/actions";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { weeklyActivity } from "../activity";
import { practiceQuizSlug, questionTag } from "../constants";
import { saveNote } from "../notes";
import { getLearningProgress, getPublicCourse, getPublicPreview, listPublicCourses } from "../queries";
import { learnCourses, learnLessons, learnProgress } from "../schema";
import { searchSources } from "../search";
import { courseJsonLd, courseListJsonLd } from "../seo";
import { completeLesson, createCourse, createLesson } from "../service";
import { courseInput, lessonInput, publishedCourse, submission } from "./fixtures";

const t = setupTestDb();

describe("public catalog", () => {
  it("shows public courses with published lessons only, and no checks, answers, ids or member data anywhere", async () => {
    const leader = await createTestUser(t.db, { role: "leader", displayName: "Leader Name" });
    const { course, lessons } = await publishedCourse(t.db, 3, {
      title: "An open course", publicListed: true, sources: [{ title: "A public source", url: "https://example.org/a" }],
    });
    await t.db.update(learnCourses).set({ createdBy: leader.id }).where(eq(learnCourses.id, course.id));
    // The first lesson in order is a draft, so the sample is the next one.
    await t.db.update(learnLessons).set({ status: "draft", title: "Secret draft lesson", body: "Secret draft body that nobody may read yet." })
      .where(eq(learnLessons.id, lessons[0].id));
    await t.db.update(learnLessons).set({ title: "The open first lesson", minutes: 12 }).where(eq(learnLessons.id, lessons[1].id));
    const [draft] = await t.db.insert(learnCourses).values({ ...courseInput({ slug: "secret-course", title: "Secret course" }), publicListed: true }).returning();
    await t.db.insert(learnLessons).values({ ...lessonInput(), courseId: draft.id, status: "published" });
    // Published for members only.
    const membersOnly = await publishedCourse(t.db, 1, { title: "Secret members' course" });
    // Published by hand without any lesson: nothing to show.
    await t.db.insert(learnCourses).values({ ...courseInput({ slug: "empty-course", title: "Empty course" }), status: "published", publicListed: true });
    await completeLesson(leader, submission(leader, lessons[1]));

    const list = await listPublicCourses();
    const detail = await getPublicCourse(course.slug);
    const preview = await getPublicPreview(course.slug);
    expect(list).toMatchObject([{ slug: course.slug, lessonCount: 2, minutes: 20 }]);
    expect(list[0].updatedAt).toBeInstanceOf(Date);
    expect(detail?.lessons).toEqual([
      { number: 1, title: "The open first lesson", summary: lessons[1].summary, minutes: 12 },
      { number: 2, title: lessons[2].title, summary: lessons[2].summary, minutes: 8 },
    ]);
    expect(preview?.lesson).toEqual({ number: 1, title: "The open first lesson", summary: lessons[1].summary, minutes: 12, body: lessons[1].body });
    const everything = JSON.stringify([list, detail, preview, courseJsonLd(detail!), courseListJsonLd(list)]);
    const check = lessons[1].checks[0];
    for (const secret of [
      "Secret", "Empty", '"checks"', "answerIndex", check.prompt, check.explanation, check.choices[0], '"completed',
      course.id, lessons[1].id, leader.id, "Leader Name", leader.username,
    ]) expect(everything).not.toContain(secret);

    for (const slug of [draft.slug, membersOnly.course.slug, "empty-course", "no-such-course", "../etc/passwd", ""]) {
      expect(await getPublicCourse(slug)).toBeNull();
      expect(await getPublicPreview(slug)).toBeNull();
    }
  });

  it("describes a course to search engines with its real length and lessons", async () => {
    const { course } = await publishedCourse(t.db, 2, { title: "Speak & be heard", publicListed: true });
    const data = courseJsonLd((await getPublicCourse(course.slug))!);
    expect(data).toMatchObject({
      "@type": "Course", name: "Speak & be heard", timeRequired: "PT16M",
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: "PT16M" },
    });
    expect(data.url).toMatch(new RegExp(`/courses/${course.slug}$`));
    expect(data.hasPart).toHaveLength(2);
  });
});

describe("my learning", () => {
  it("counts club weeks from Monday to Sunday in club time, across the clock change", () => {
    // Wednesday, March 17, 2027. Daylight saving time started on Sunday, March 14.
    const now = new Date("2027-03-17T19:00:00Z");
    const weeks = weeklyActivity([
      { completedAt: new Date("2027-03-15T06:59:00Z"), minutes: 10 }, // Sunday 11:59 PM
      { completedAt: new Date("2027-03-15T07:01:00Z"), minutes: 12 }, // Monday 12:01 AM
      { completedAt: new Date("2027-03-17T18:00:00Z"), minutes: 5 },
      { completedAt: new Date("2027-01-25T08:01:00Z"), minutes: 7 }, // Monday 12:01 AM, the oldest week shown
      { completedAt: new Date("2027-01-25T07:59:00Z"), minutes: 99 }, // a minute too early
    ], now);
    expect(weeks.map((week) => week.start)).toEqual([
      "2027-01-25", "2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22", "2027-03-01", "2027-03-08", "2027-03-15",
    ]);
    expect(weeks.map((week) => week.lessons)).toEqual([1, 0, 0, 0, 0, 0, 1, 2]);
    expect(weeks.at(-1)).toEqual({ start: "2027-03-15", lessons: 2, minutes: 17 });
  });

  it("adds up only the member's own lessons and keeps what they finished when staff hide it", async () => {
    const member = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const finished = await publishedCourse(t.db, 1, { position: 1, title: "A finished course" });
    const started = await publishedCourse(t.db, 2, { position: 2, title: "A started course" });
    await publishedCourse(t.db, 1, { position: 3 });
    await completeLesson(member, submission(member, finished.lessons[0]));
    await completeLesson(member, submission(member, started.lessons[0]));
    await completeLesson(other, submission(other, started.lessons[1]));
    await t.db.update(learnProgress).set({ completedAt: new Date(Date.now() - 60 * 86_400_000) }).where(eq(learnProgress.lessonId, finished.lessons[0].id));
    await saveNote(member, { lessonId: started.lessons[0].id, account: member.id, body: "Remember to pause.", basedOn: null });

    const progress = await getLearningProgress(member.id);
    expect(progress.totals).toEqual({ lessons: 2, minutes: 16, courses: 1, certificates: 1 });
    expect(progress.courses.map((course) => [course.title, course.completedLessons, course.next?.title ?? null])).toEqual([
      ["A started course", 1, started.lessons[1].title], ["A finished course", 1, null],
    ]);
    expect(progress.coursesLeft).toBe(1);
    expect(progress.weeks).toHaveLength(8);
    expect(progress.weeks.reduce((sum, week) => sum + week.lessons, 0)).toBe(1);
    expect(progress.certificates).toMatchObject([{ title: "A finished course", href: `/learn/${finished.course.slug}/certificate` }]);
    expect(progress.recentNotes).toMatchObject([{ body: "Remember to pause." }]);

    await t.db.update(learnCourses).set({ status: "draft" }).where(eq(learnCourses.id, finished.course.id));
    const later = await getLearningProgress(member.id);
    expect(later.totals).toEqual(progress.totals);
    expect(later.courses.map((course) => course.title)).toEqual(["A started course"]);
    expect((await getLearningProgress(crypto.randomUUID())).totals).toEqual({ lessons: 0, minutes: 0, courses: 0, certificates: 0 });
  });
});

describe("course links", () => {
  it("doesn't let a course or lesson URL hide a page of the learning area", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course } = await publishedCourse(t.db, 1);
    for (const slug of ["notes", "progress"]) await expect(createCourse(leader, courseInput({ slug }))).rejects.toThrow(UserFacingError);
    await expect(createLesson(leader, course.id, lessonInput({ slug: "certificate" }))).rejects.toThrow("already used by another page");
  });

  it("describes a course in search results with the library's labels", async () => {
    const member = await createTestUser(t.db);
    await publishedCourse(t.db, 1, { title: "Speak with ease", level: "intermediate" });
    const courses = searchSources.find((source) => source.type === "course")!;
    expect(await courses.search(member, parseSearchQuery("ease")!, 5)).toMatchObject([{ title: "Speak with ease", meta: "Speak · Intermediate" }]);
  });

  it("matches seeded courses to a practice quiz and a question topic", () => {
    expect(practiceQuizSlug({ seedKey: "public-speaking-101" })).toBe("public-speaking-skills");
    expect(practiceQuizSlug({ seedKey: null })).toBeNull();
    expect(practiceQuizSlug({ seedKey: "constructor" })).toBeNull();
    expect(questionTag({ seedKey: "community-engagement", pillar: "engage" })).toBe("volunteering");
    expect(questionTag({ seedKey: null, pillar: "engage" })).toBe("civics");
  });
});
