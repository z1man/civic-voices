import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { loadCourseContent } from "../content";
import { learnCourses, learnLessons } from "../schema";
import { seed } from "../seed";
import { courseSeedSchema } from "../validation";

const t = setupTestDb();

it("imports all ten validated courses and fifty Markdown lessons, preserving editor changes and renamed slugs on reseed", async () => {
  const admin = await createTestUser(t.db, { role: "admin" });
  const ctx = { db: t.db, env: "test" as const, adminId: admin.id, demo: {}, log: () => {} };
  await seed(ctx);
  const courses = await t.db.select().from(learnCourses);
  const lessons = await t.db.select().from(learnLessons);
  expect(courses).toHaveLength(10);
  expect(courses.every((course) => course.status === "published")).toBe(true);
  // Only the first six are on the public website; the advisor decides about the others.
  expect(courses.filter((course) => !course.publicListed).map((course) => course.slug).sort()).toEqual([
    "ai-and-society", "debate-and-critical-thinking", "interviewing-and-connecting", "negotiation-and-diplomacy",
  ]);
  expect(lessons).toHaveLength(50);
  expect(lessons.every((lesson) => lesson.checks.length === 3 && lesson.body.includes("## Try it"))).toBe(true);
  const editedCourse = courses[0];
  const editedLesson = lessons.find((lesson) => lesson.courseId === editedCourse.id)!;
  await t.db.update(learnCourses).set({ slug: "editor-renamed-course", title: "Editor-managed curriculum", status: "draft", publicListed: false })
    .where(eq(learnCourses.id, editedCourse.id));
  await t.db.update(learnLessons).set({ body: "An editor's carefully reviewed replacement lesson.", status: "draft" })
    .where(eq(learnLessons.id, editedLesson.id));
  await seed(ctx);
  expect(await t.db.select().from(learnCourses)).toHaveLength(10);
  expect(await t.db.select().from(learnLessons)).toHaveLength(50);
  expect((await t.db.select().from(learnCourses).where(eq(learnCourses.id, editedCourse.id)))[0])
    .toMatchObject({ slug: "editor-renamed-course", title: "Editor-managed curriculum", status: "draft", publicListed: false });
  expect((await t.db.select().from(learnLessons).where(eq(learnLessons.id, editedLesson.id)))[0])
    .toMatchObject({ body: "An editor's carefully reviewed replacement lesson.", status: "draft" });
});

it("validates seed JSON, canonical answer bounds, unique questions, safe filenames and HTTPS sources before importing", async () => {
  const [loaded] = await loadCourseContent();
  const raw = {
    ...loaded,
    lessons: loaded.lessons.map((lesson, index) => ({
      ...lesson, file: `${String(index + 1).padStart(2, "0")}-${lesson.slug}.md`,
    })),
  };
  expect(courseSeedSchema.safeParse(raw).success).toBe(true);
  for (const file of ["../../outside.md", "..\\outside.md", "C:\\private.md", "/outside.md", "01-wrong-slug.md"]) {
    expect(courseSeedSchema.safeParse({ ...raw, lessons: [{ ...raw.lessons[0], file }, ...raw.lessons.slice(1)] }).success).toBe(false);
  }
  const badAnswer = structuredClone(raw);
  badAnswer.lessons[0].checks[0].answerIndex = 9;
  expect(courseSeedSchema.safeParse(badAnswer).success).toBe(false);
  const duplicates = structuredClone(raw);
  duplicates.lessons[0].checks[1].id = duplicates.lessons[0].checks[0].id;
  expect(courseSeedSchema.safeParse(duplicates).success).toBe(false);
  for (const url of ["javascript:alert(1)", "not-a-url", "https://name:password@example.org"]) {
    expect(courseSeedSchema.safeParse({ ...raw, sources: [{ title: "Unsafe", url }] }).success).toBe(false);
  }
});
