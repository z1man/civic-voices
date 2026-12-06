import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import type { SeedContext } from "@/lib/seed/types";
import { qaAnswers, qaQuestions } from "./schema";

// Fixed ids keep the development demo idempotent (valid v4 UUIDs, so /qa/<id> resolves).
const DEMO_QUESTION_ID = "6f1d7c2a-3b4e-4f5a-8c6d-9e0f1a2b3c4d";
const DEMO_ANSWER_ID = "2a9b8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d";

const DEMO_QUESTION = {
  title: "How do I keep my voice steady when I'm nervous during a speech?",
  body: "I practice my speech a lot at home, but when I stand up in front of everyone my voice gets shaky and I start talking too fast. Does anyone have tips that actually work?",
};

const DEMO_ANSWER = [
  "Totally normal — almost everyone feels this! A few things that help me:",
  "",
  "1. **Breathe out slowly before you start.** A long exhale (count to four) calms your body more than a big breath in.",
  "2. **Plant your feet.** Standing steady helps your voice feel steadier too.",
  "3. **Mark pauses in your notes.** A small slash (/) where you want to pause stops you from rushing.",
  "4. **Rehearse out loud with the timer** in Speech Studio, so the real thing feels familiar.",
  "",
  "And remember: the audience is on your side. They want you to do well.",
].join("\n");

/**
 * Re-count published answers for every question whose cached `answer_count` drifted (deleting an
 * account removes its answers without touching other members' questions). Returns how many changed.
 */
export async function healAnswerCounts(database: Database): Promise<number> {
  const result = (await database.execute(sql`
    update qa_questions q
    set answer_count = c.n
    from (
      select q2.id, (count(a.id) filter (where a.status = 'published'))::int as n
      from qa_questions q2
      left join qa_answers a on a.question_id = q2.id
      group by q2.id
    ) c
    where c.id = q.id and q.answer_count <> c.n
    returning q.id
  `)) as unknown as { rows?: unknown[] };
  return result.rows?.length ?? 0;
}

/** Real content: none (questions come from members). Development: one answered, accepted question. */
export async function seed({ db, env, demo, log }: SeedContext): Promise<void> {
  const healed = await healAnswerCounts(db);
  if (healed) log(`Re-counted answers on ${healed} question(s).`);
  if (env !== "development" || !demo.memberId || !demo.leaderId) {
    log("Q&A ready (no demo content outside development).");
    return;
  }
  const memberId = demo.memberId;
  const leaderId = demo.leaderId;
  const day = 24 * 60 * 60 * 1000;
  const asked = new Date(Date.now() - 3 * day);
  const answered = new Date(Date.now() - 2 * day);
  const accepted = new Date(Date.now() - day);
  const created = await db.transaction(async (tx) => {
    const [question] = await tx.insert(qaQuestions).values({
      id: DEMO_QUESTION_ID, authorId: memberId, ...DEMO_QUESTION, tags: ["speaking"], status: "published",
      firstPublishedAt: asked, lastActivityAt: answered, createdAt: asked, updatedAt: asked,
    }).onConflictDoNothing({ target: qaQuestions.id }).returning({ id: qaQuestions.id });
    if (!question) return false;
    await tx.insert(qaAnswers).values({
      id: DEMO_ANSWER_ID, questionId: DEMO_QUESTION_ID, authorId: leaderId, body: DEMO_ANSWER, status: "published",
      firstPublishedAt: answered, firstAcceptedAt: accepted, createdAt: answered, updatedAt: answered,
    }).onConflictDoNothing({ target: qaAnswers.id });
    await tx.update(qaQuestions).set({ acceptedAnswerId: DEMO_ANSWER_ID, answerCount: 1 }).where(eq(qaQuestions.id, DEMO_QUESTION_ID));
    return true;
  });
  log(created ? "Added a demo question from member_demo with leader_demo's accepted answer." : "Demo question already present.");
}
