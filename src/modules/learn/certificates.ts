import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import type { SessionUser } from "@/lib/auth/types";
import { assertLearner, lockLearner } from "./access";
import { certificateLabel, parseCertificateCode } from "./certificate-code";
import { finishCourseIfDone, issueCertificate } from "./completion";
import { isPublicCourse } from "./public";
import { getCourse, type CourseOverview } from "./queries";
import { learnCourseCompletions, learnCourses } from "./schema";

export type Certificate = {
  /** The stored eight characters; show `certificateLabel(code)`. */
  code: string;
  courseTitle: string;
  completedAt: Date;
  /** Lessons in the course when the member finished it. */
  lessonCount: number;
  /** Null while the course is hidden. */
  courseHref: string | null;
};

export type CourseCertificate =
  | { status: "earned"; certificate: Certificate }
  /** A course the member can open but hasn't finished. */
  | { status: "unfinished"; course: CourseOverview };

async function findCompletion(userId: string, courseSlug: string) {
  const [row] = await db.select({
    completion: learnCourseCompletions, courseTitle: learnCourses.title, courseStatus: learnCourses.status,
  }).from(learnCourseCompletions)
    .innerJoin(learnCourses, eq(learnCourses.id, learnCourseCompletions.courseId))
    .where(and(eq(learnCourseCompletions.userId, userId), eq(learnCourses.slug, courseSlug))).limit(1);
  return row ?? null;
}

/**
 * The viewer's own certificate for a course. It exists only when the course was completed, and keeps working if
 * the course is hidden later. Completions from before certificates get their code here, on the first visit.
 * Null when there is no such course for this member.
 */
export async function getCertificate(viewer: SessionUser, courseSlug: string): Promise<CourseCertificate | null> {
  assertLearner(viewer);
  let found = await findCompletion(viewer.id, courseSlug);
  if (!found) {
    const course = await getCourse(viewer, courseSlug);
    if (!course || course.status !== "published") return null;
    if (!course.totalLessons || course.completedLessons < course.totalLessons) return { status: "unfinished", course };
    // Every published lesson is done but none of them was the last: staff hid the one that was left.
    await db.transaction(async (tx) => {
      await lockLearner(tx, viewer.id);
      await tx.select({ id: learnCourses.id }).from(learnCourses).where(eq(learnCourses.id, course.id)).for("share");
      await finishCourseIfDone(tx, viewer.id, course);
    });
    found = await findCompletion(viewer.id, courseSlug);
    if (!found) return { status: "unfinished", course };
  }

  const { completion, courseTitle, courseStatus } = found;
  let printed = completion.certificateCode && completion.certificateTitle
    ? { code: completion.certificateCode, title: completion.certificateTitle } : null;
  // The title of a hidden course may be an unpublished edit, so an older completion waits until it's back.
  if (!printed && courseStatus === "published") printed = await issueCertificate(db, completion.id, courseTitle);
  if (!printed) return null;
  return {
    status: "earned",
    certificate: {
      code: printed.code, courseTitle: printed.title, completedAt: completion.completedAt, lessonCount: completion.lessonIds.length,
      courseHref: courseStatus === "published" ? `/learn/${courseSlug}` : null,
    },
  };
}

export type CertificateCheck = {
  label: string;
  courseTitle: string;
  completedAt: Date;
  /** Null unless the course is on the public website. */
  courseHref: string | null;
};

/** Public check of a certificate code: the course and the date, never who earned it. Null for unknown codes. */
export async function checkCertificate(input: unknown): Promise<CertificateCheck | null> {
  const code = parseCertificateCode(input);
  if (!code) return null;
  const [row] = await db.select({
    title: learnCourseCompletions.certificateTitle, completedAt: learnCourseCompletions.completedAt,
    courseSlug: learnCourses.slug, isPublic: isPublicCourse,
  }).from(learnCourseCompletions)
    .innerJoin(learnCourses, eq(learnCourses.id, learnCourseCompletions.courseId))
    .where(eq(learnCourseCompletions.certificateCode, code)).limit(1);
  if (!row?.title) return null;
  return {
    label: certificateLabel(code), courseTitle: row.title, completedAt: row.completedAt,
    courseHref: row.isPublic ? `/courses/${row.courseSlug}` : null,
  };
}
