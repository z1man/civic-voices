import { UserFacingError } from "@/lib/actions";
import type { CheckAnswer, CheckFeedback, KnowledgeCheck, PublicCheck } from "./types";

export function publicChecks(checks: KnowledgeCheck[]): PublicCheck[] {
  return checks.map(({ id, prompt, choices }) => ({ id, prompt, choices: [...choices] }));
}

export function gradeChecks(checks: KnowledgeCheck[], answers: CheckAnswer[]) {
  const byId = new Map(answers.map((answer) => [answer.checkId, answer.choiceIndex]));
  if (answers.length !== checks.length || byId.size !== checks.length) {
    throw new UserFacingError("Choose one answer for every check.");
  }
  const feedback: CheckFeedback[] = checks.map((check) => {
    const choiceIndex = byId.get(check.id);
    if (choiceIndex === undefined || !Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= check.choices.length) {
      throw new UserFacingError("Choose one of the listed answers for every check.");
    }
    return { ...check, choices: [...check.choices], choiceIndex, correct: choiceIndex === check.answerIndex };
  });
  return { correct: feedback.filter((item) => item.correct).length, total: feedback.length, feedback };
}
