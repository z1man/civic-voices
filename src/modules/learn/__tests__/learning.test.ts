import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { ledger, notifications, user, userBadges } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { award, getStats } from "@/lib/economy";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { getContinueLearning, getCourse, getLearningSummary, getLesson, listPublishedCourses } from "../queries";
import { learnCourseCompletions, learnCourses, learnLessons, learnProgress } from "../schema";
import { completeLesson, updateLesson } from "../service";
import { courseInput, lessonInput, publishedCourse, submission } from "./fixtures";

const t = setupTestDb();

describe("published, private learning", () => {
  it("hides drafts in the library, direct course URLs, and direct lesson URLs; staff can preview without receiving answer keys", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course, lessons } = await publishedCourse(t.db);
    await t.db.update(learnLessons).set({ status: "draft" }).where(eq(learnLessons.id, lessons[1].id));
    const [draft] = await t.db.insert(learnCourses).values(courseInput({ slug: "private-draft" })).returning();
    const [draftLesson] = await t.db.insert(learnLessons).values({ ...lessonInput(), courseId: draft.id, status: "published" }).returning();

    expect((await listPublishedCourses(member)).map((item) => item.id)).toEqual([course.id]);
    expect((await getCourse(member, course.slug))?.lessons.map((item) => item.id)).toEqual([lessons[0].id]);
    expect(await getCourse(member, draft.slug)).toBeNull();
    expect(await getLesson(member, draft.slug, draftLesson.slug)).toBeNull();
    expect(await getLesson(member, course.slug, lessons[1].slug)).toBeNull();
    expect((await getLesson(leader, draft.slug, draftLesson.slug))?.preview).toBe(true);
    const reader = await getLesson(member, course.slug, lessons[0].slug);
    expect(reader?.lesson.checks[0]).toEqual({ id: "q1", prompt: lessons[0].checks[0].prompt, choices: lessons[0].checks[0].choices });
    expect(JSON.stringify(reader)).not.toContain("answerIndex");
    expect(JSON.stringify(reader)).not.toContain("explanation");
    for (const viewer of [member, leader]) {
      await expect(completeLesson(viewer, submission(viewer, lessons[1]))).rejects.toThrow("not available");
      await expect(completeLesson(viewer, submission(viewer, draftLesson))).rejects.toThrow("not available");
    }
    expect(await t.db.select().from(learnProgress)).toHaveLength(0);
  });

  it("scopes progress and continuation to the authenticated learner, not classmates or managers", async () => {
    const member = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const manager = await createTestUser(t.db, { role: "admin" });
    const { course, lessons } = await publishedCourse(t.db);
    expect(await getContinueLearning(member.id)).toMatchObject({ mode: "start", lesson: { id: lessons[0].id, number: 1 } });
    await completeLesson(member, submission(member, lessons[0]));
    expect(await getContinueLearning(member.id)).toMatchObject({ mode: "continue", lesson: { id: lessons[1].id, number: 2 } });
    expect(await getContinueLearning(other.id)).toMatchObject({ mode: "start", lesson: { id: lessons[0].id } });
    expect(await getLearningSummary(member.id)).toEqual({
      totalCourses: 1, completedCourses: 0, inProgressCourses: 1, totalLessons: 2, completedLessons: 1,
    });
    expect((await getLearningSummary(other.id)).completedLessons).toBe(0);
    expect((await getLesson(member, course.slug, lessons[0].slug))?.completion?.correct).toBe(3);
    for (const viewer of [other, manager]) {
      expect((await getLesson(viewer, course.slug, lessons[0].slug))?.completion).toBeNull();
    }
    await completeLesson(member, submission(member, lessons[1]));
    expect(await getContinueLearning(member.id)).toBeNull();
    expect((await getLearningSummary(member.id)).completedCourses).toBe(1);
  });

  it("lets guests and consent-pending members learn, but grants guests no XP, coins, badges, or notifications", async () => {
    const guest = await createTestUser(t.db, { role: "guest" });
    const pending = await createTestUser(t.db, { ageBand: "under13" });
    const { lessons } = await publishedCourse(t.db, 1);
    expect(await listPublishedCourses(guest)).toHaveLength(1);
    const guestResult = await completeLesson(guest, submission(guest, lessons[0]));
    expect(guestResult).toMatchObject({ rewards: { xp: 0, coins: 0 }, badges: [], courseJustCompleted: true });
    expect((await getLearningSummary(guest.id)).completedCourses).toBe(1);
    expect(await t.db.select().from(ledger).where(eq(ledger.userId, guest.id))).toHaveLength(0);
    expect(await t.db.select().from(userBadges).where(eq(userBadges.userId, guest.id))).toHaveLength(0);
    expect(await t.db.select().from(notifications).where(eq(notifications.userId, guest.id))).toHaveLength(0);
    expect((await completeLesson(pending, submission(pending, lessons[0]))).rewards.xp).toBe(120);
  });

  it("denies paused accounts even with a stale session and cascades private progress on account deletion", async () => {
    const member = await createTestUser(t.db);
    const { course, lessons } = await publishedCourse(t.db, 1);
    await t.db.update(user).set({ banned: true }).where(eq(user.id, member.id));
    await expect(completeLesson(member, submission(member, lessons[0]))).rejects.toThrow(UserFacingError);
    expect(await getContinueLearning(member.id)).toBeNull();
    await t.db.update(user).set({ banned: false }).where(eq(user.id, member.id));
    await completeLesson(member, submission(member, lessons[0]));
    await t.db.delete(user).where(eq(user.id, member.id));
    expect(await t.db.select().from(learnProgress)).toHaveLength(0);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(0);
    expect(await t.db.select().from(learnCourses).where(eq(learnCourses.id, course.id))).toHaveLength(1);
  });
});

describe("canonical grading and durable rewards", () => {
  it("grades canonical answers on the server and encourages completion even when every answer needs a correction", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db);
    const result = await completeLesson(member, submission(member, lessons[0], false));
    expect(result.completion).toMatchObject({ correct: 0, total: 3 });
    expect(result.completion.feedback.every((item) => !item.correct)).toBe(true);
    expect(result.completion.feedback[0]).toMatchObject({ answerIndex: 1, explanation: lessons[0].checks[0].explanation });
    expect(result.rewards).toEqual({ xp: 20, coins: 10 });
    expect(result.badges).toEqual(["first-lesson"]);
  });

  it("rejects incomplete, duplicate, unknown, out-of-range, forged-score and stale submissions without persisting anything", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db);
    const input = submission(member, lessons[0]);
    const invalid = [
      { ...input, answers: input.answers.slice(1) },
      { ...input, answers: [input.answers[0], input.answers[0], input.answers[2]] },
      { ...input, answers: [{ checkId: "not-a-check", choiceIndex: 0 }, ...input.answers.slice(1)] },
      { ...input, answers: [{ checkId: "q1", choiceIndex: 3 }, ...input.answers.slice(1)] },
      { ...input, answers: [{ checkId: "q1", choiceIndex: -1 }, ...input.answers.slice(1)] },
      { ...input, correct: 3 },
      { ...input, revision: 99 },
    ];
    for (const bad of invalid) await expect(completeLesson(member, bad)).rejects.toThrow(UserFacingError);
    expect(await t.db.select().from(learnProgress)).toHaveLength(0);
    expect(await t.db.select().from(ledger)).toHaveLength(0);
  });

  it("refuses answers from a page that was opened with another account", async () => {
    const maya = await createTestUser(t.db);
    const leo = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 1);
    // Maya's tab is still open, but Leo has signed in on the same computer.
    await expect(completeLesson(leo, submission(maya, lessons[0]))).rejects.toThrow("opened with another account");
    expect(await t.db.select().from(learnProgress)).toHaveLength(0);
  });

  it("keeps the original score, feedback, timestamps and grants on replay, even after an editor changes the checks", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course, lessons } = await publishedCourse(t.db, 1);
    const first = await completeLesson(member, submission(member, lessons[0], false));
    const [saved] = await t.db.select().from(learnProgress);
    const [milestone] = await t.db.select().from(learnCourseCompletions);
    const initialLedger = await t.db.select().from(ledger);
    const initialNotifications = await t.db.select().from(notifications);
    await updateLesson(leader, course.id, lessons[0].id, lessonInput({
      checks: lessonInput().checks.map((check) => ({ ...check, explanation: "New explanation for a later edition." })),
    }));
    const replay = await completeLesson(member, submission(member, lessons[0]));
    expect(replay.completion).toEqual(first.completion);
    expect(replay).toMatchObject({ alreadyCompleted: true, rewards: { xp: 0, coins: 0 }, badges: [], courseJustCompleted: false });
    expect(await t.db.select().from(learnProgress)).toEqual([saved]);
    expect(await t.db.select().from(learnCourseCompletions)).toEqual([milestone]);
    expect(await t.db.select().from(ledger)).toEqual(initialLedger);
    expect(await t.db.select().from(notifications)).toEqual(initialNotifications);
  });

  it("does not turn a capped first completion into a new reward after the daily cap clears", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 2);
    await award(member.id, { xp: 200, coins: 100 }, "lesson_complete", { refType: "test", refId: "cap" });
    const completed = await completeLesson(member, submission(member, lessons[0]));
    expect(completed.rewards).toEqual({ xp: 0, coins: 0 });
    await t.db.update(ledger).set({ createdAt: new Date(Date.now() - 2 * 86400000) }).where(eq(ledger.reason, "lesson_complete"));
    const replay = await completeLesson(member, submission(member, lessons[0]));
    expect(replay.rewards).toEqual({ xp: 0, coins: 0 });
    expect(replay.completion).toEqual(completed.completion);
    expect(await t.db.select().from(ledger).where(eq(ledger.refId, lessons[0].id))).toHaveLength(0);
  });

  it("grants a final lesson, course and badges exactly once under concurrent retries", async () => {
    const member = await createTestUser(t.db);
    const { course, lessons } = await publishedCourse(t.db, 1);
    const results = await Promise.all(Array.from({ length: 4 }, () => completeLesson(member, submission(member, lessons[0]))));
    expect(results.filter((result) => !result.alreadyCompleted)).toHaveLength(1);
    expect(results.filter((result) => result.courseJustCompleted)).toHaveLength(1);
    expect(new Set(results.map((result) => result.completion.completedAt)).size).toBe(1);
    expect(await t.db.select().from(learnProgress)).toHaveLength(1);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(1);
    expect(await t.db.select().from(ledger).where(and(eq(ledger.reason, "lesson_complete"), eq(ledger.refId, lessons[0].id)))).toHaveLength(2);
    expect(await t.db.select().from(ledger).where(and(eq(ledger.reason, "course_complete"), eq(ledger.refId, course.id)))).toHaveLength(2);
    expect((await getStats(member.id)).xp).toBe(120);
    expect((await getStats(member.id)).coins).toBe(95);
  });

  it("does not miss a course completion when different final lessons finish together", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 2);
    const results = await Promise.all(lessons.map((lesson) => completeLesson(member, submission(member, lesson))));
    expect(results.filter((result) => result.courseJustCompleted)).toHaveLength(1);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(1);
    expect((await getStats(member.id)).xp).toBe(140);
  });

  it("awards the three-course milestone once across concurrent course finishes and preserves it when curricula expand", async () => {
    const member = await createTestUser(t.db);
    const courses = [];
    for (let i = 0; i < 3; i++) courses.push(await publishedCourse(t.db, 1, { position: i + 1 }));
    await Promise.all(courses.map(({ lessons }) => completeLesson(member, submission(member, lessons[0]))));
    expect(await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "three-courses"))).toHaveLength(1);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(3);
    expect(await getContinueLearning(member.id)).toBeNull();
    const [newLesson] = await t.db.insert(learnLessons).values({
      ...lessonInput({ slug: "one-more-idea", position: 2 }), courseId: courses[0].course.id, status: "published",
    }).returning();
    expect((await getContinueLearning(member.id))?.lesson.id).toBe(newLesson.id);
    const added = await completeLesson(member, submission(member, newLesson));
    expect(added.courseJustCompleted).toBe(false);
    expect(added.rewards.xp).toBe(20);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(3);
    expect(await t.db.select().from(ledger).where(eq(ledger.reason, "course_complete"))).toHaveLength(6);
  });
});
