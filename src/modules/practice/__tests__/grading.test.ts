import { describe, expect, it } from "vitest";
import { UserFacingError } from "@/lib/actions";
import { dailyQuizIndex, gradeQuestion, toPublicQuestion, validateAnswer } from "../grading";
import type { QuizQuestion } from "../types";
import { questionSchema, quizAnswerSchema } from "../validation";

const base = {
  id: "question-1",
  prompt: "Choose a clear approach.",
  explanation: "A clear message starts with a focused idea.",
  source: null,
  acceptable: [],
  choices: [
    { id: "a", text: "One clear idea" },
    { id: "b", text: "Unrelated details" },
    { id: "c", text: "Useful evidence" },
  ],
};

describe("server grading", () => {
  it("grades single choices and rejects forged choices", () => {
    const question: QuizQuestion = { ...base, type: "single", answer: "a" };
    expect(gradeQuestion(question, "a")).toBe(true);
    expect(gradeQuestion(question, "b")).toBe(false);
    expect(() => gradeQuestion(question, "unknown")).toThrow(UserFacingError);
    expect(() => gradeQuestion(question, true)).toThrow(UserFacingError);
  });

  it("requires an exact multi-answer set, independent of choice order", () => {
    const question: QuizQuestion = { ...base, type: "multi", answer: ["a", "c"] };
    expect(gradeQuestion(question, ["c", "a"])).toBe(true);
    expect(gradeQuestion(question, ["a"])).toBe(false);
    expect(gradeQuestion(question, ["a", "b", "c"])).toBe(false);
    expect(() => gradeQuestion(question, ["a", "a"])).toThrow(UserFacingError);
    expect(() => gradeQuestion(question, ["a", "unknown"])).toThrow(UserFacingError);
  });

  it("treats false as a real answer, not an unanswered question", () => {
    const question: QuizQuestion = { ...base, type: "truefalse", choices: [], answer: false };
    expect(validateAnswer(question, false)).toBe(false);
    expect(gradeQuestion(question, false)).toBe(true);
    expect(gradeQuestion(question, true)).toBe(false);
    expect(() => gradeQuestion(question, "false")).toThrow(UserFacingError);
  });

  it("normalizes short answers and recognizes curated alternatives", () => {
    const question: QuizQuestion = {
      ...base, type: "short", choices: [], answer: "elevator pitch", acceptable: ["elevator speech"],
    };
    expect(gradeQuestion(question, "  Elevator   Pitch! ")).toBe(true);
    expect(gradeQuestion(question, "ELEVATOR SPEECH")).toBe(true);
    expect(gradeQuestion(question, "long presentation")).toBe(false);
    expect(() => gradeQuestion(question, "   ")).toThrow(UserFacingError);
    expect(quizAnswerSchema.safeParse(100).success).toBe(false);
  });

  it("omits keys and explanations from unanswered public questions", () => {
    const question: QuizQuestion = { ...base, type: "single", answer: "a" };
    const publicQuestion = toPublicQuestion(question);
    expect(publicQuestion).not.toHaveProperty("answer");
    expect(publicQuestion).not.toHaveProperty("acceptable");
    expect(publicQuestion).not.toHaveProperty("explanation");
    expect(publicQuestion.choices).toEqual(base.choices);
  });

  it("rejects invalid editorial answer keys and unsafe source URLs", () => {
    expect(questionSchema.safeParse({ ...base, type: "single", answer: "missing" }).success).toBe(false);
    expect(questionSchema.safeParse({ ...base, type: "multi", answer: ["a", "a"] }).success).toBe(false);
    expect(questionSchema.safeParse({ ...base, type: "single", answer: "a", source: "javascript:alert(1)" }).success).toBe(false);
  });

  it("selects a deterministic valid daily position without requiring a fixed catalog size", () => {
    const first = dailyQuizIndex("2026-12-05", 10);
    expect(dailyQuizIndex("2026-12-05", 10)).toBe(first);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(10);
    expect(() => dailyQuizIndex("2026-12-05", 0)).toThrow();
  });
});
