import { z } from "zod";
import { QUIZ_CATEGORIES, QUIZ_DIFFICULTIES } from "./types";

export const quizAnswerSchema = z.union([
  z.string().trim().min(1, "Write or choose an answer.").max(300),
  z.array(z.string().trim().min(1).max(64)).min(1, "Choose at least one answer.").max(8),
  z.boolean(),
]);

const choiceSchema = z.object({
  id: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/, "Use a simple choice ID."),
  text: z.string().trim().min(1, "Every choice needs some text.").max(500),
});

const questionBase = {
  prompt: z.string().trim().min(3, "Write a question.").max(1200),
  choices: z.array(choiceSchema).max(8).default([]),
  explanation: z.string().trim().min(1, "Explain the answer.").max(2000),
  acceptable: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  source: z.url({ protocol: /^https$/ }).max(2000).nullable().default(null),
};

export const questionSchema = z.discriminatedUnion("type", [
  z.object({ ...questionBase, type: z.literal("single"), answer: z.string().trim().min(1, "Choose the correct answer.").max(64) }),
  z.object({ ...questionBase, type: z.literal("multi"), answer: z.array(z.string().trim().min(1).max(64)).min(1, "Choose at least one correct answer.").max(8) }),
  z.object({ ...questionBase, type: z.literal("truefalse"), answer: z.boolean() }),
  z.object({ ...questionBase, type: z.literal("short"), answer: z.string().trim().min(1).max(300) }),
]).superRefine((question, context) => {
  const ids = question.choices.map((choice) => choice.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["choices"], message: "Choice IDs must be different." });
  }
  if (question.type === "single" || question.type === "multi") {
    if (ids.length < 2) {
      context.addIssue({ code: "custom", path: ["choices"], message: "Add at least two choices." });
    }
    const answers = question.type === "multi" ? question.answer : [question.answer];
    if (new Set(answers).size !== answers.length || answers.some((answer) => !ids.includes(answer))) {
      context.addIssue({ code: "custom", path: ["answer"], message: "The answer must match the available choices." });
    }
  } else if (ids.length > 0) {
    context.addIssue({ code: "custom", path: ["choices"], message: "This question type does not use custom choices." });
  }
});

export const quizDefinitionSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  slug: z.string().trim().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words separated by hyphens."),
  title: z.string().trim().min(3, "Give the quiz a title.").max(150),
  description: z.string().trim().min(10, "Add a short description.").max(1000),
  category: z.enum(QUIZ_CATEGORIES),
  difficulty: z.enum(QUIZ_DIFFICULTIES),
  emoji: z.string().regex(/^[a-z0-9-]{1,64}$/).default("clipboard"),
  published: z.boolean().default(false),
  questions: z.array(questionSchema).min(1, "Add at least one question.").max(30, "Keep a quiz to 30 questions or fewer."),
});

export type QuizDefinition = z.output<typeof quizDefinitionSchema>;
