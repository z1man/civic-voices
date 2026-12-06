import type { PublicQuestion, QuizAnswer } from "@/modules/practice/types";

/** Correct answers earn 500–1,000 points; speed never replaces accuracy. */
export function scoreAnswer(correct: boolean, elapsedMs: number, durationMs: number): number {
  if (!correct) return 0;
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error("Scoring needs a finite elapsed time and a positive duration.");
  }
  const fraction = Math.min(1, Math.max(0, elapsedMs / durationMs));
  return 500 + Math.round(500 * (1 - fraction));
}

export function answerLabel(question: PublicQuestion, answer: QuizAnswer): string {
  if (typeof answer === "boolean") return answer ? "True" : "False";
  if (Array.isArray(answer)) {
    return answer.map((id) => question.choices.find((choice) => choice.id === id)?.text ?? id).join(" · ");
  }
  if (question.type === "short") return answer;
  return question.choices.find((choice) => choice.id === answer)?.text ?? answer;
}
