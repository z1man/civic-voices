import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { ledger, notifications, user, userBadges } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import * as codes from "../certificate-code";
import { certificateLabel, parseCertificateCode } from "../certificate-code";
import { checkCertificate, getCertificate } from "../certificates";
import { issueCertificate } from "../completion";
import { getLearningProgress } from "../queries";
import { learnCourseCompletions, learnCourses, learnLessons } from "../schema";
import { completeLesson, setCourseListed, setLessonPublication, updateCourse } from "../service";
import { courseInput, publishedCourse, submission } from "./fixtures";

const t = setupTestDb();

async function earned(viewer: Parameters<typeof getCertificate>[0], slug: string) {
  const result = await getCertificate(viewer, slug);
  if (result?.status !== "earned") throw new Error(`Expected a certificate, got ${result?.status ?? "nothing"}.`);
  return result.certificate;
}

describe("certificate codes", () => {
  it("reads codes the way people type them and rejects everything else", () => {
    expect(certificateLabel("7KQ2M9XP")).toBe("CV-7KQ2-M9XP");
    for (const typed of ["CV-7KQ2-M9XP", "cv 7kq2 m9xp", "7KQ2-M9XP", " 7kq2m9xp "]) expect(parseCertificateCode(typed)).toBe("7KQ2M9XP");
    // A code may itself begin with the letters of the prefix.
    expect(parseCertificateCode("CVAB2345")).toBe("CVAB2345");
    expect(parseCertificateCode("CV-CVAB-2345")).toBe("CVAB2345");
    for (const bad of ["", "CV-7KQ2", "CV-7KQ2-M9X0", "XX-7KQ2-M9XP", "CV-7KQ2-M9XPP", null, undefined]) expect(parseCertificateCode(bad)).toBeNull();
  });
});

describe("earning a certificate", () => {
  it("comes with the completion, belongs to one learner, and doesn't exist before the course is done", async () => {
    const member = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const { course, lessons } = await publishedCourse(t.db, 2);
    await completeLesson(member, submission(member, lessons[0]));
    expect(await getCertificate(member, course.slug)).toMatchObject({ status: "unfinished", course: { completedLessons: 1, totalLessons: 2 } });
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(0);

    await completeLesson(member, submission(member, lessons[1]));
    const [completion] = await t.db.select().from(learnCourseCompletions);
    expect(completion.certificateCode).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    expect(await earned(member, course.slug)).toEqual({
      code: completion.certificateCode, courseTitle: course.title, completedAt: completion.completedAt, lessonCount: 2,
      courseHref: `/learn/${course.slug}`,
    });
    // Classmates and even the advisor see their own progress there, never someone else's certificate.
    for (const viewer of [other, admin]) {
      expect(await getCertificate(viewer, course.slug)).toMatchObject({ status: "unfinished", course: { completedLessons: 0 } });
    }
    expect(await getCertificate(member, "no-such-course")).toBeNull();
    await expect(getCertificate({ ...member, banned: true }, course.slug)).rejects.toThrow(UserFacingError);
  });

  it("gives older completions one code, no matter how many requests ask for it at once", async () => {
    const member = await createTestUser(t.db);
    const { course, lessons } = await publishedCourse(t.db, 1);
    await completeLesson(member, submission(member, lessons[0]));
    await t.db.update(learnCourseCompletions).set({ certificateCode: null, certificateTitle: null });
    const results = await Promise.all(Array.from({ length: 5 }, () => earned(member, course.slug)));
    const [row] = await t.db.select().from(learnCourseCompletions);
    expect(row.certificateCode).not.toBeNull();
    expect(new Set(results.map((certificate) => certificate.code))).toEqual(new Set([row.certificateCode]));
  });

  it("tries another code when one is already taken, without undoing the completion", async () => {
    const [first, second] = [await createTestUser(t.db), await createTestUser(t.db)];
    const { course, lessons } = await publishedCourse(t.db, 1);
    const newCode = vi.spyOn(codes, "newCertificateCode").mockReturnValueOnce("AAAA2222").mockReturnValueOnce("AAAA2222").mockReturnValueOnce("BBBB3333");
    await completeLesson(first, submission(first, lessons[0]));
    const result = await completeLesson(second, submission(second, lessons[0]));
    expect(result.courseJustCompleted).toBe(true);
    expect((await earned(first, course.slug)).code).toBe("AAAA2222");
    expect((await earned(second, course.slug)).code).toBe("BBBB3333");
    expect(newCode).toHaveBeenCalledTimes(3);
    newCode.mockRestore();
  });

  it("keeps the printed title and stays valid when the course is renamed or hidden", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course, lessons } = await publishedCourse(t.db, 1, { title: "Speaking with confidence" });
    await completeLesson(member, submission(member, lessons[0]));
    const { code } = await earned(member, course.slug);
    await updateCourse(leader, course.id, courseInput({ slug: course.slug, title: "An unfinished rewrite" }));
    await t.db.update(learnCourses).set({ status: "draft" }).where(eq(learnCourses.id, course.id));
    expect(await earned(member, course.slug)).toMatchObject({ code, courseTitle: "Speaking with confidence", courseHref: null });
    expect(await checkCertificate(code)).toMatchObject({ courseTitle: "Speaking with confidence", courseHref: null });
    // Without a printed title yet, the draft's new name must not get out.
    await t.db.update(learnCourseCompletions).set({ certificateCode: null, certificateTitle: null });
    expect(await getCertificate(member, course.slug)).toBeNull();
    expect((await getLearningProgress(member.id)).certificates).toEqual([]);
  });

  it("completes the course, once, when the only lesson left was hidden by staff", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const { course, lessons } = await publishedCourse(t.db, 2);
    await completeLesson(member, submission(member, lessons[0]));
    await setLessonPublication(leader, course.id, lessons[1].id, "draft");
    const codesSeen = (await Promise.all([earned(member, course.slug), earned(member, course.slug)])).map((certificate) => certificate.code);
    expect(new Set(codesSeen).size).toBe(1);
    expect(await t.db.select().from(learnCourseCompletions)).toHaveLength(1);
    expect(await t.db.select().from(ledger).where(eq(ledger.reason, "course_complete"))).toHaveLength(2);
    expect((await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "course-complete")))).toHaveLength(1);
  });

  it("works for guests, without rewards or notifications", async () => {
    const guest = await createTestUser(t.db, { role: "guest" });
    const { course, lessons } = await publishedCourse(t.db, 1);
    await completeLesson(guest, submission(guest, lessons[0]));
    expect((await earned(guest, course.slug)).courseTitle).toBe(course.title);
    expect(await t.db.select().from(ledger)).toHaveLength(0);
    expect(await t.db.select().from(notifications)).toHaveLength(0);
  });

  it("issues nothing for a completion that no longer exists", async () => {
    expect(await issueCertificate(t.db, crypto.randomUUID(), "A course")).toBeNull();
  });
});

describe("public certificate check", () => {
  it("confirms the course and date and never says who earned it", async () => {
    const member = await createTestUser(t.db, { displayName: "Maya Rivera", username: "maya_river" });
    const { course, lessons } = await publishedCourse(t.db, 1, { publicListed: true });
    await completeLesson(member, submission(member, lessons[0]));
    const { code, completedAt } = await earned(member, course.slug);
    const check = await checkCertificate(certificateLabel(code).toLowerCase());
    expect(check).toEqual({ label: certificateLabel(code), courseTitle: course.title, completedAt, courseHref: `/courses/${course.slug}` });
    const shown = JSON.stringify(check);
    for (const secret of [member.id, "Maya", "maya_river", course.id]) expect(shown).not.toContain(secret);
    expect(await checkCertificate("CV-2222-2222")).toBeNull();
    expect(await checkCertificate("' or 1=1 --")).toBeNull();
    // Off the public website, the course page is no longer linked. The certificate stays valid.
    await setCourseListed(await createTestUser(t.db, { role: "admin" }), course.id, false);
    expect(await checkCertificate(code)).toEqual({ ...check, courseHref: null });
    // Deleting the account deletes the certificate with it.
    await t.db.delete(user).where(eq(user.id, member.id));
    expect(await checkCertificate(code)).toBeNull();
    expect(await t.db.select().from(learnLessons)).toHaveLength(1);
  });
});
