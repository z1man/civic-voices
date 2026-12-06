import { UserFacingError } from "@/lib/actions";
import type { PublicQuestion, QuizAnswer, QuizQuestion } from "./types";

export function normalizeShortAnswer(answer: string): string {
  return answer.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
}

export function validateAnswer(question: QuizQuestion, answer: QuizAnswer): QuizAnswer {
  if (question.type === "truefalse") {
    if (typeof answer !== "boolean") throw new UserFacingError("Choose True or False.");
    return answer;
  }
  if (question.type === "short") {
    if (typeof answer !== "string" || !answer.trim() || answer.length > 300) {
      throw new UserFacingError("Write a short answer of up to 300 characters.");
    }
    return answer.trim();
  }
  const choices = new Set(question.choices.map((choice) => choice.id));
  if (question.type === "single") {
    if (typeof answer !== "string" || !choices.has(answer)) throw new UserFacingError("Choose one of the available answers.");
    return answer;
  }
  if (!Array.isArray(answer) || answer.length === 0 || new Set(answer).size !== answer.length || answer.some((id) => !choices.has(id))) {
    throw new UserFacingError("Choose one or more different answers from the available choices.");
  }
  return [...answer].sort();
}

export function gradeQuestion(question: QuizQuestion, answer: QuizAnswer): boolean {
  const submitted = validateAnswer(question, answer);
  if (question.type === "multi") {
    return Array.isArray(submitted) &&
      submitted.length === question.answer.length &&
      question.answer.every((choice) => submitted.includes(choice));
  }
  if (question.type === "short") {
    return typeof submitted === "string" &&
      [question.answer, ...question.acceptable].some((expected) => normalizeShortAnswer(expected) === normalizeShortAnswer(submitted));
  }
  return submitted === question.answer;
}

export function toPublicQuestion(question: QuizQuestion): PublicQuestion {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    choices: question.choices.map(({ id, text }) => ({ id, text })),
  };
}

export function dailyQuizIndex(dayKey: string, count: number): number {
  if (!Number.isInteger(count) || count < 1) throw new Error("A daily challenge needs at least one quiz.");
  let hash = 2166136261;
  for (const character of dayKey) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0) % count;
}
