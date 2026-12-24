/** The 50 original prompts in `content/writing/prompts.json`, checked at load time. Seeded into `writing_prompts`. */
import { z } from "zod";
import promptsJson from "../../../content/writing/prompts.json";
import { WRITING_GENRES, WRITING_LIMITS } from "./constants";

const promptSchema = z
  .object({
    id: z.string().regex(/^wp-\d{3}$/),
    title: z.string().min(3).max(WRITING_LIMITS.title),
    genre: z.enum(WRITING_GENRES),
    prompt: z.string().min(20).max(1000),
    wordTarget: z.number().int().min(WRITING_LIMITS.targetMin).max(WRITING_LIMITS.targetMax),
    tips: z.array(z.string().min(5).max(300)).min(1).max(8),
  })
  .strict();

export type PromptContent = z.infer<typeof promptSchema>;

export const PROMPTS: readonly PromptContent[] = z
  .array(promptSchema)
  .min(1)
  .refine((prompts) => new Set(prompts.map((prompt) => prompt.id)).size === prompts.length, { error: "Prompt ids must be unique." })
  .parse(promptsJson);
