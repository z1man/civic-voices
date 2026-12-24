import "server-only";
import type { SeedContext } from "@/lib/seed/types";
import { loadCourseContent } from "./content";
import { learnCourses, learnLessons } from "./schema";

/** Initial curriculum import only: editors, not routine reseeds, own existing courses. */
export async function seed({ db, adminId, log }: SeedContext): Promise<void> {
  const courses = await loadCourseContent();
  let imported = 0;
  for (const { lessons, ...course } of courses) {
    const added = await db.transaction(async (tx) => {
      const [inserted] = await tx.insert(learnCourses)
        .values({ ...course, seedKey: course.slug, createdBy: adminId, status: "published", publicListed: true })
        .onConflictDoNothing().returning({ id: learnCourses.id });
      if (!inserted) return false;
      await tx.insert(learnLessons).values(lessons.map((lesson) => ({
        ...lesson, courseId: inserted.id, status: "published" as const,
      })));
      return true;
    });
    if (added) imported += 1;
  }
  log(`Learn: ${courses.length} courses validated; ${imported} imported, ${courses.length - imported} existing courses preserved.`);
}
