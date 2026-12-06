import "server-only";
import type { SeedContext } from "@/lib/seed/types";
import { loadQuizContent } from "./content";
import { practiceQuestions, practiceQuizzes } from "./schema";

export async function seed({ db, adminId, log }: SeedContext): Promise<void> {
  const quizzes = loadQuizContent();
  let added = 0;
  for (const quiz of quizzes) {
    const created = await db.transaction(async (tx) => {
      const [row] = await tx.insert(practiceQuizzes).values({
        slug: quiz.slug,
        title: quiz.title,
        description: quiz.description,
        category: quiz.category,
        difficulty: quiz.difficulty,
        emoji: quiz.emoji,
        published: true,
        createdBy: adminId,
      }).onConflictDoNothing({ target: practiceQuizzes.slug }).returning({ id: practiceQuizzes.id });
      if (!row) return false;
      await tx.insert(practiceQuestions).values(quiz.questions.map((content, position) => ({
        quizId: row.id,
        position,
        content,
      })));
      return true;
    });
    if (created) added++;
  }
  log(`${quizzes.length} practice quizzes checked; ${added} added. Existing editor changes preserved.`);
}
