import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { can } from "@/lib/auth/permissions";
import { matchesAll, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { practiceQuizzes } from "./schema";

const quizzes: SearchSource = {
  type: "quiz",
  label: "Practice quizzes",
  tone: "sky",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const rows = await db
      .select()
      .from(practiceQuizzes)
      .where(and(eq(practiceQuizzes.published, true), matchesAll(query, [practiceQuizzes.title, practiceQuizzes.description, practiceQuizzes.category])))
      .orderBy(titleRank(practiceQuizzes.title, query), asc(practiceQuizzes.title))
      .limit(limit);
    return rows.map((quiz) => ({
      id: quiz.id,
      title: quiz.title,
      excerpt: quiz.description,
      href: `/practice/${quiz.slug}`,
      meta: `${quiz.category} · ${quiz.difficulty}`,
      emoji: quiz.emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [quizzes];
