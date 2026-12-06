/** Zod schemas for Q&A input. Client-safe. */
import { z } from "zod";
import { QA_LIMITS, QA_TAGS } from "./constants";

export const qaIdSchema = z.uuid({ error: "That question or answer could not be found." });

/** Switches and checkboxes post "on"; services may also pass booleans. */
const flag = z.preprocess((value) => value === true || value === "on" || value === "true", z.boolean());

const uniqueList = (value: unknown) => (Array.isArray(value) ? [...new Set(value)] : value);

const questionFields = {
  title: z
    .string({ error: "Write your question first." })
    .trim()
    .min(QA_LIMITS.titleMin, { error: `Write your question in at least ${QA_LIMITS.titleMin} characters.` })
    .max(QA_LIMITS.titleMax, { error: `Keep the question under ${QA_LIMITS.titleMax} characters — add more in the details.` }),
  body: z
    .string()
    .trim()
    .max(QA_LIMITS.bodyMax, { error: "Keep the details under 5,000 characters." })
    .default(""),
  tags: z.preprocess(
    uniqueList,
    z
      .array(z.enum(QA_TAGS, { error: "Choose topics from the list." }), { error: "Pick at least one topic." })
      .min(1, { error: "Pick at least one topic so the right people find your question." })
      .max(QA_LIMITS.maxTags, { error: `Pick up to ${QA_LIMITS.maxTags} topics.` }),
  ),
  askAdvisor: flag,
};

/** New question. `id` is an optional client-generated UUID that makes retries idempotent. */
export const questionInputSchema = z.object({ id: qaIdSchema.optional(), ...questionFields }).strict();
export const questionUpdateSchema = z.object({ id: qaIdSchema, ...questionFields }).strict();

const answerBody = z
  .string({ error: "Write your answer first." })
  .trim()
  .min(QA_LIMITS.answerMin, { error: `Add a little more detail (at least ${QA_LIMITS.answerMin} characters).` })
  .max(QA_LIMITS.answerMax, { error: "Keep your answer under 5,000 characters." });

export const answerInputSchema = z.object({ id: qaIdSchema.optional(), questionId: qaIdSchema, body: answerBody }).strict();
export const answerUpdateSchema = z.object({ id: qaIdSchema, body: answerBody }).strict();

export const helpfulInputSchema = z.object({ answerId: qaIdSchema, helpful: z.boolean() }).strict();
export const acceptInputSchema = z.object({ questionId: qaIdSchema, answerId: qaIdSchema.nullable() }).strict();

export type QuestionInput = z.infer<typeof questionInputSchema>;
export type QuestionUpdate = z.infer<typeof questionUpdateSchema>;
export type AnswerInput = z.infer<typeof answerInputSchema>;
export type AnswerUpdate = z.infer<typeof answerUpdateSchema>;
