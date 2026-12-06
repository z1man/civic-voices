import type { Database } from "@/db";
import type { SessionUser } from "@/lib/auth/types";
import { practiceQuestions, practiceQuizzes } from "@/modules/practice/schema";
import type { QuestionContent } from "@/modules/practice/types";
import { controlSession } from "../mutations";
import { getLiveSession } from "../queries";
import type { HostCommand, LiveSessionView } from "../types";

export const questions: QuestionContent[] = [
  {
    type: "single",
    prompt: "Which response invites a conversation?",
    choices: [{ id: "a", text: "Ask an open question" }, { id: "b", text: "Interrupt" }],
    answer: "a",
    acceptable: [],
    explanation: "An open question gives someone room to explain their thinking.",
    source: "Civic Voices original practice",
  },
  {
    type: "multi",
    prompt: "Which TWO habits help a discussion?",
    choices: [{ id: "a", text: "Listen" }, { id: "b", text: "Ask" }, { id: "c", text: "Interrupt" }],
    answer: ["a", "b"],
    acceptable: [],
    explanation: "Listening and asking questions support a thoughtful discussion.",
    source: null,
  },
  {
    type: "truefalse",
    prompt: "You can disagree respectfully.",
    choices: [],
    answer: true,
    acceptable: [],
    explanation: "Focus on the idea, not the person.",
    source: null,
  },
  {
    type: "short",
    prompt: "What is a group of elected city representatives called?",
    choices: [],
    answer: "council",
    acceptable: ["city council"],
    explanation: "A city council discusses and votes on local policies.",
    source: null,
  },
];

export async function createQuiz(
  database: Database,
  host: SessionUser,
  content: QuestionContent[] = questions,
  published = true,
) {
  const [quiz] = await database.insert(practiceQuizzes).values({
    slug: `live-test-${crypto.randomUUID()}`,
    title: "A conversation together",
    description: "Original discussion practice.",
    category: "speaking",
    difficulty: "easy",
    emoji: "high-voltage",
    published,
    createdBy: host.id,
  }).returning();
  if (content.length) {
    await database.insert(practiceQuestions).values(content.map((item, position) => ({
      quizId: quiz.id, position, content: item,
    })));
  }
  return quiz;
}

export function commandFor(view: LiveSessionView, command: HostCommand) {
  return {
    sessionId: view.id,
    command,
    expectedVersion: view.version,
    expectedQuestionIndex: view.questionIndex,
    expectedQuestionId: view.questionId,
  };
}

export async function move(host: SessionUser, sessionId: string, command: HostCommand) {
  const view = await getLiveSession(host, sessionId);
  await controlSession(host, commandFor(view, command));
  return getLiveSession(host, sessionId);
}

export async function playerView(player: SessionUser, sessionId: string) {
  const view = await getLiveSession(player, sessionId);
  if (view.role !== "player") throw new Error("Expected a player view.");
  return view;
}

export function answerFor(view: LiveSessionView, answer: string | string[] | boolean) {
  if (!view.questionId) throw new Error("Expected an active question.");
  return { sessionId: view.id, questionIndex: view.questionIndex, questionId: view.questionId, answer };
}
