import "server-only";
import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { awardBadge } from "@/lib/badges";
import type { BadgeId } from "@/lib/badges/catalog";
import { award, REWARDS } from "@/lib/economy";
import { newCertificateCode } from "./certificate-code";
import { learnCourseCompletions, learnCourses, learnLessons, learnProgress } from "./schema";

const CODE_ATTEMPTS = 5;

/**
 * Give a completion its certificate code and printed title, once: whoever comes second (a double click, two
 * devices) gets what the first one stored. A code that already belongs to someone else is replaced by a new one.
 */
export async function issueCertificate(db: Database, completionId: string, courseTitle: string) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      // A nested transaction (savepoint), so a duplicate code doesn't abort the caller's work.
      return await db.transaction(async (tx) => {
        const [row] = await tx.update(learnCourseCompletions).set({
          certificateCode: sql`coalesce(${learnCourseCompletions.certificateCode}, ${newCertificateCode()})`,
          certificateTitle: sql`coalesce(${learnCourseCompletions.certificateTitle}, ${courseTitle})`,
        }).where(eq(learnCourseCompletions.id, completionId))
          .returning({ code: learnCourseCompletions.certificateCode, title: learnCourseCompletions.certificateTitle });
        return row?.code && row.title ? { code: row.code, title: row.title } : null;
      });
    } catch (error) {
      if (attempt >= CODE_ATTEMPTS || !isUniqueViolation(error, "learn_course_completions_certificate_code_unique")) throw error;
    }
  }
}

export type CourseFinish = { justCompleted: boolean; rewards: { xp: number; coins: number }; badges: BadgeId[] };

/**
 * Record the course as completed, with its certificate, reward and badges, once every published lesson is done.
 * Does nothing when lessons are left or the course was completed before. Call it in a transaction that holds
 * the learner's lock (`lockLearner`).
 */
export async function finishCourseIfDone(
  tx: Database, userId: string, course: Pick<typeof learnCourses.$inferSelect, "id" | "title">,
): Promise<CourseFinish> {
  const nothing: CourseFinish = { justCompleted: false, rewards: { xp: 0, coins: 0 }, badges: [] };
  const lessons = await tx.select({ id: learnLessons.id, progressId: learnProgress.id })
    .from(learnLessons).leftJoin(learnProgress,
      and(eq(learnProgress.lessonId, learnLessons.id), eq(learnProgress.userId, userId)))
    .where(and(eq(learnLessons.courseId, course.id), eq(learnLessons.status, "published")))
    .orderBy(asc(learnLessons.position), asc(learnLessons.slug));
  if (!lessons.length || lessons.some((lesson) => lesson.progressId === null)) return nothing;

  const [completion] = await tx.insert(learnCourseCompletions)
    .values({ userId, courseId: course.id, lessonIds: lessons.map((lesson) => lesson.id) })
    .onConflictDoNothing({ target: [learnCourseCompletions.userId, learnCourseCompletions.courseId] })
    .returning({ id: learnCourseCompletions.id });
  if (!completion) return nothing;

  await issueCertificate(tx, completion.id, course.title);
  const reward = await award(userId, REWARDS.course_complete, "course_complete",
    { db: tx, once: true, refType: "course", refId: course.id });
  const badges: BadgeId[] = [];
  if (await awardBadge(userId, "course-complete", { db: tx })) badges.push("course-complete");
  const [finished] = await tx.select({ total: count() }).from(learnCourseCompletions)
    .where(eq(learnCourseCompletions.userId, userId));
  if (finished.total >= 3 && await awardBadge(userId, "three-courses", { db: tx })) badges.push("three-courses");
  return { justCompleted: true, rewards: { xp: reward.xp, coins: reward.coins }, badges };
}
