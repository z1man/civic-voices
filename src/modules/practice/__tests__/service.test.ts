import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { ledger, user, userBadges } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { deleteUser } from "@/lib/auth/admin";
import { getStats } from "@/lib/economy";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { getAttempt, getAttemptHistory, getDailyChallengeStatus, getPracticeSummary, getQuizForEditor, getQuizForHost, listQuizzes } from "../queries";
import { practiceAttempts, practiceDailyCompletions, practiceQuestions, practiceQuizzes } from "../schema";
import { seed } from "../seed";
import { answerQuestion, saveQuiz, startAttempt } from "../service";
import { quizDefinitionSchema, type QuizDefinition } from "../validation";

const t = setupTestDb();
const now = new Date("2026-12-05T18:00:00.000Z");

function definition(overrides: Partial<QuizDefinition> = {}): QuizDefinition {
  return quizDefinitionSchema.parse({
    slug: "clear-claims",
    title: "Clear Claims",
    description: "Practice choosing a clear idea for your message.",
    category: "writing",
    difficulty: "easy",
    emoji: "memo",
    published: true,
    questions: [{
      type: "single",
      prompt: "What helps a reader follow a message?",
      choices: [{ id: "a", text: "One clear idea" }, { id: "b", text: "Unrelated details" }],
      answer: "a",
      explanation: "One clear idea gives readers a focus.",
    }],
    ...overrides,
  });
}

async function fixture() {
  const editor = await createTestUser(t.db, { role: "admin" });
  const member = await createTestUser(t.db, { role: "member" });
  const quiz = await saveQuiz(editor, definition());
  return { editor, member, quiz };
}

async function firstQuestion(member: Awaited<ReturnType<typeof createTestUser>>, quizId: string, mode: "practice" | "daily" = "practice", at = now) {
  const started = await startAttempt(member, { quizId, mode }, { now: at });
  const view = await getAttempt(member, started.attemptId);
  if (!view) throw new Error("The fixture attempt was not created.");
  return { attemptId: started.attemptId, questionId: view.questions[0].id, view };
}

describe("a quiz whose author leaves", () => {
  it("stays when the account is deleted", async () => {
    const { editor, member, quiz } = await fixture();
    const author = await createTestUser(t.db, { role: "leader" });
    const other = await saveQuiz(author, definition({ slug: "strong-openings", title: "Strong Openings" }));
    await deleteUser(editor, author.id);
    expect((await listQuizzes(member)).map((row) => row.id).sort()).toEqual([quiz.id, other.id].sort());
    expect((await startAttempt(member, { quizId: other.id, mode: "practice" }, { now })).attemptId).toBeTruthy();
  });
});

describe("practice runs", () => {
  it("keeps private runs and answer keys out of another member's reach", async () => {
    const { editor, member, quiz } = await fixture();
    const other = await createTestUser(t.db);
    const advisor = await createTestUser(t.db, { role: "admin" });
    const { attemptId, questionId, view } = await firstQuestion(member, quiz.id);
    expect(view.questions[0]).not.toHaveProperty("answer");
    expect(view.questions[0]).not.toHaveProperty("explanation");
    expect(view.feedback).toEqual([]);
    expect(await getAttempt(other, attemptId)).toBeNull();
    expect(await getAttempt(advisor, attemptId)).toBeNull();
    await expect(answerQuestion(other, { attemptId, questionId, answer: "a" })).rejects.toThrow(UserFacingError);
    await expect(getQuizForHost(member, quiz.id)).rejects.toThrow(UserFacingError);
    expect((await getQuizForHost(editor, quiz.id))?.questions[0].answer).toBe("a");
    expect((await getAttemptHistory(other)).attempts).toEqual([]);
  });

  it("grades canonically and makes repeated submissions reward-idempotent", async () => {
    const { member, quiz } = await fixture();
    const { attemptId, questionId } = await firstQuestion(member, quiz.id);
    const forged = { attemptId, questionId, answer: "b", correct: true, score: 99999 };
    const first = await answerQuestion(member, forged, { now });
    expect(first.correct).toBe(0);
    expect(first.rewardXp).toBe(5);
    expect(first.feedback[0]).toMatchObject({ correct: false, expected: "a" });
    const before = await getStats(member.id);
    const ledgerBefore = await t.db.select().from(ledger).where(eq(ledger.userId, member.id));
    const again = await answerQuestion(member, forged, { now: new Date(now.getTime() + 1000) });
    expect(again.completedAt).toBe(first.completedAt);
    expect(await getStats(member.id)).toEqual(before);
    expect(await t.db.select().from(ledger).where(eq(ledger.userId, member.id))).toHaveLength(ledgerBefore.length);
    await expect(answerQuestion(member, { attemptId, questionId, answer: "a" }, { now })).rejects.toThrow(/already saved/);
    expect((await getPracticeSummary(member.id)).attemptsCompleted).toBe(1);
  });

  it("keeps started runs stable when an editor changes the question bank", async () => {
    const { editor, member, quiz } = await fixture();
    const { attemptId, questionId } = await firstQuestion(member, quiz.id);
    const edited = definition({ id: quiz.id });
    edited.questions = edited.questions.map((question) => ({
      ...questionSchemaSingle(question.prompt),
      answer: "b",
    }));
    await saveQuiz(editor, edited);
    const result = await answerQuestion(member, { attemptId, questionId, answer: "a" }, { now });
    expect(result.correct).toBe(1);
    expect(result.feedback[0].expected).toBe("a");
    expect((await getQuizForHost(editor, quiz.id))?.questions[0].answer).toBe("b");
  });

  it("does not permit draft starts or continuing a withdrawn quiz", async () => {
    const { editor, member, quiz } = await fixture();
    const { attemptId, questionId } = await firstQuestion(member, quiz.id);
    await saveQuiz(editor, definition({ id: quiz.id, published: false }));
    expect(await listQuizzes(member)).toEqual([]);
    expect(await getAttempt(member, attemptId)).toBeNull();
    await expect(startAttempt(member, { quizId: quiz.id })).rejects.toThrow(/not available/);
    await expect(answerQuestion(member, { attemptId, questionId, answer: "a" })).rejects.toThrow(/no longer available/);
    expect((await getStats(member.id)).xp).toBe(0);
    expect((await getQuizForEditor(editor, quiz.id))?.published).toBe(false);
  });

  it("allows guests and consent-pending members to learn, without giving guests rewards", async () => {
    const { quiz } = await fixture();
    const guest = await createTestUser(t.db, { role: "guest" });
    const pending = await createTestUser(t.db, { ageBand: "under13", consentStatus: "pending" });
    for (const learner of [guest, pending]) {
      const run = await firstQuestion(learner, quiz.id);
      const result = await answerQuestion(learner, { ...run, answer: "a" }, { now });
      expect(result.correct).toBe(1);
    }
    expect((await getStats(guest.id)).xp).toBe(0);
    expect(await t.db.select().from(userBadges).where(eq(userBadges.userId, guest.id))).toEqual([]);
    expect((await getStats(pending.id)).xp).toBeGreaterThan(0);
  });

  it("rejects stale accounts after a ban or password reset", async () => {
    const { member, quiz } = await fixture();
    const run = await firstQuestion(member, quiz.id);
    await t.db.update(user).set({ banned: true }).where(eq(user.id, member.id));
    await expect(answerQuestion(member, { ...run, answer: "a" })).rejects.toThrow(UserFacingError);
    await t.db.update(user).set({ banned: false, mustChangePassword: true }).where(eq(user.id, member.id));
    await expect(startAttempt(member, { quizId: quiz.id })).rejects.toThrow(/temporary password/);
  });
});

function questionSchemaSingle(prompt: string) {
  return {
    type: "single" as const,
    prompt,
    choices: [{ id: "a", text: "One clear idea" }, { id: "b", text: "Useful supporting detail" }],
    answer: "a",
    explanation: "Use clear ideas and supporting detail.",
    acceptable: [],
    source: null,
  };
}

describe("daily challenge", () => {
  it("freezes the daily selection and credits completion only once", async () => {
    const { editor, member } = await fixture();
    const first = await getDailyChallengeStatus(member.id, now);
    if (!first.quiz) throw new Error("Missing daily quiz.");
    await saveQuiz(editor, definition({ slug: "another-topic", title: "Another Topic" }));
    expect((await getDailyChallengeStatus(member.id, now)).quiz?.id).toBe(first.quiz.id);
    const run = await firstQuestion(member, first.quiz.id, "daily");
    const result = await answerQuestion(member, { ...run, answer: "a" }, { now });
    expect(result.dailyCompleted).toBe(true);
    expect((await startAttempt(member, { mode: "daily" }, { now })).attemptId).toBe(run.attemptId);
    expect(await t.db.select().from(practiceDailyCompletions)).toHaveLength(1);
    expect(await t.db.select().from(ledger).where(and(eq(ledger.userId, member.id), eq(ledger.reason, "daily_challenge"), eq(ledger.currency, "xp")))).toHaveLength(1);
    expect((await getDailyChallengeStatus(member.id, now)).completed).toBe(true);
  });

  it("finishes an older challenge as practice without backdating a daily bonus", async () => {
    const { member, quiz } = await fixture();
    const started = new Date("2026-12-06T07:59:00Z");
    const finished = new Date("2026-12-06T08:01:00Z");
    const run = await firstQuestion(member, quiz.id, "daily", started);
    const result = await answerQuestion(member, { ...run, answer: "a" }, { now: finished });
    expect(result.completedAt).not.toBeNull();
    expect(result.dailyCompleted).toBe(false);
    expect(await t.db.select().from(practiceDailyCompletions)).toEqual([]);
    expect((await getDailyChallengeStatus(member.id, finished)).completed).toBe(false);
  });
});

describe("quiz management and content", () => {
  it("denies ordinary members, stale consent, and flagged staff content", async () => {
    const { editor, member } = await fixture();
    await expect(saveQuiz(member, definition({ slug: "member-quiz" }))).rejects.toThrow(UserFacingError);
    const leader = await createTestUser(t.db, { role: "leader", consentStatus: "granted" });
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, leader.id));
    await expect(saveQuiz(leader, definition({ slug: "leader-quiz" }))).rejects.toThrow(/parent/);
    await expect(saveQuiz(editor, definition({
      slug: "contact-quiz",
      description: "Contact someone at student@example.com to learn more.",
    }))).rejects.toThrow(/contact details/);
  });

  it("seeds all prepared question types idempotently without undoing editor changes", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const context = { db: t.db, adminId: admin.id, env: "test" as const, demo: {}, log: () => {} };
    await seed(context);
    const quizzes = await t.db.select().from(practiceQuizzes);
    expect(quizzes).toHaveLength(10);
    expect(await t.db.select().from(practiceQuestions)).toHaveLength(120);
    await t.db.update(practiceQuizzes).set({ title: "An editor's revised title" }).where(eq(practiceQuizzes.id, quizzes[0].id));
    await seed(context);
    expect(await t.db.select().from(practiceQuizzes)).toHaveLength(10);
    expect(await t.db.select().from(practiceQuestions)).toHaveLength(120);
    const [edited] = await t.db.select().from(practiceQuizzes).where(eq(practiceQuizzes.id, quizzes[0].id));
    expect(edited.title).toBe("An editor's revised title");
    expect(await t.db.select().from(practiceAttempts)).toEqual([]);
  });
});
