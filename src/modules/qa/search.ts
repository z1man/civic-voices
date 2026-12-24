import "server-only";
import { and, desc, eq, exists, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { qaAnswers, qaQuestions } from "./schema";
import { plural } from "./service";

/** Published questions, matched on the question or one of its published answers. */
const questions: SearchSource = {
  type: "question",
  label: "Questions & answers",
  tone: "sky",
  async search(_viewer, query, limit) {
    const answerMatch = exists(
      db
        .select({ one: sql`1` })
        .from(qaAnswers)
        .where(and(eq(qaAnswers.questionId, qaQuestions.id), eq(qaAnswers.status, "published"), matchesAll(query, [qaAnswers.body]))),
    );
    const rows = await db
      .select({ id: qaQuestions.id, title: qaQuestions.title, body: qaQuestions.body, answerCount: qaQuestions.answerCount })
      .from(qaQuestions)
      .where(
        and(
          eq(qaQuestions.status, "published"),
          isNull(qaQuestions.deletedAt),
          or(matchesAll(query, [qaQuestions.title, qaQuestions.body]), answerMatch),
        ),
      )
      .orderBy(titleRank(qaQuestions.title, query), desc(qaQuestions.lastActivityAt))
      .limit(limit);
    return rows.map((question) => ({
      id: question.id,
      title: question.title,
      excerpt: matchExcerpt(question.body, query),
      href: `/qa/${question.id}`,
      meta: question.answerCount === 0 ? "No answers yet" : plural(question.answerCount, "answer"),
      emoji: "red-question-mark",
    }));
  },
};

export const searchSources: SearchSource[] = [questions];
