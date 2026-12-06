import { z } from "zod";
import speechTypes from "../../../content/speech/speech-types.json";
import tableTopics from "../../../content/speech/table-topics.json";
import evaluationRubric from "../../../content/speech/evaluation-rubric.json";

export const timingSchema = z.object({
  greenSec: z.number().int().min(1).max(7200),
  yellowSec: z.number().int().min(2).max(7200),
  redSec: z.number().int().min(3).max(7200),
  graceSec: z.number().int().min(0).max(300),
}).refine((value) => value.greenSec < value.yellowSec && value.yellowSec < value.redSec, {
  error: "Use increasing green, yellow, and red times.",
});

export type Timing = z.infer<typeof timingSchema>;
export const SPEECH_TYPES = z.array(timingSchema.safeExtend({
  id: z.string(),
  name: z.string(),
  description: z.string(),
})).parse(speechTypes);
export type SpeechType = (typeof SPEECH_TYPES)[number];

export const TOPIC_CATEGORIES = {
  fun: "Just for fun",
  school: "School life",
  community: "Our community",
  imagine: "Imagine that",
  opinion: "Make your case",
  reflection: "Reflect & grow",
  civic: "Civic voices",
} as const;

export const TOPIC_LEVELS = { warmup: "Warm-up", standard: "Find your stride", challenge: "Stretch yourself" } as const;
export const TABLE_TOPICS = z.array(z.object({
  id: z.string(),
  category: z.enum(Object.keys(TOPIC_CATEGORIES) as [keyof typeof TOPIC_CATEGORIES, ...(keyof typeof TOPIC_CATEGORIES)[]]),
  level: z.enum(["warmup", "standard", "challenge"]),
  prompt: z.string(),
})).parse(tableTopics);
export type TableTopic = (typeof TABLE_TOPICS)[number];

export const CRITERION_IDS = [
  "structure", "delivery-voice", "body-language", "content-evidence",
  "audience-connection", "language", "time-management",
] as const;
export type CriterionId = (typeof CRITERION_IDS)[number];
export type RubricRatings = Record<CriterionId, 1 | 2 | 3 | 4>;

export const EVALUATION_RUBRIC = z.object({
  criteria: z.array(z.object({
    id: z.enum(CRITERION_IDS),
    label: z.string(),
    description: z.string(),
    levels: z.array(z.object({ score: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), label: z.string(), description: z.string() })),
  })),
  prompts: z.object({ glow: z.string(), grow: z.string(), example: z.string() }),
}).parse(evaluationRubric);

export function getSpeechType(id: string): SpeechType | undefined {
  return SPEECH_TYPES.find((preset) => preset.id === id);
}
