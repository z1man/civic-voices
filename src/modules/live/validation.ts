import { z } from "zod";
import { TIME_LIMITS } from "./types";

export const createSessionSchema = z.object({
  quizId: z.uuid({ error: "Choose a published quiz." }),
  timeLimitSeconds: z.coerce.number().int().refine(
    (value) => TIME_LIMITS.some((limit) => limit === value),
    { error: "Choose one of the available time limits." },
  ),
});

export const joinSessionSchema = z.object({
  pin: z.string().trim().regex(/^\d{6}$/, { error: "Enter the six-digit PIN from your host." }),
});

export const sessionIdSchema = z.uuid();

export const hostCommandSchema = z.strictObject({
  sessionId: sessionIdSchema,
  command: z.enum(["start", "reveal", "next", "finish", "cancel"]),
  expectedVersion: z.number().int().min(0),
  expectedQuestionIndex: z.number().int().min(-1),
  expectedQuestionId: z.string().min(1).max(100).nullable(),
});

export const submitAnswerSchema = z.strictObject({
  sessionId: sessionIdSchema,
  questionIndex: z.number().int().min(0),
  questionId: z.string().min(1).max(100),
  answer: z.union([
    z.string().max(300),
    z.array(z.string().min(1).max(100)).min(1).max(30),
    z.boolean(),
  ]),
});
