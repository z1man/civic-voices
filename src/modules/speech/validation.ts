import { z } from "zod";
import { getSpeechType } from "./content";

export const speechIdSchema = z.uuid({ error: "That speech could not be found." });
export const logInputSchema = z.object({
  id: speechIdSchema,
  title: z.string().trim().min(3, { error: "Give your speech a title of at least 3 characters." }).max(120),
  speechTypeId: z.string().max(40).refine((id) => !!getSpeechType(id), { error: "Choose a speech type." }),
  spokenOn: z.iso.date({ error: "Choose a valid speech date." }).refine((value) => value >= "2000-01-01", { error: "Choose a date from 2000 onwards." }),
  durationSec: z.coerce.number().int().min(1, { error: "Enter at least 1 second." }).max(7200, { error: "Keep the duration within two hours." }),
  reflection: z.string().trim().max(3000, { error: "Keep your reflection within 3,000 characters." }).default(""),
}).strict();

const rating = z.coerce.number().int().min(1).max(4).transform((value) => value as 1 | 2 | 3 | 4);
export const ratingsSchema = z.object({
  structure: rating,
  "delivery-voice": rating,
  "body-language": rating,
  "content-evidence": rating,
  "audience-connection": rating,
  language: rating,
  "time-management": rating,
}).strict();

export const feedbackInputSchema = z.object({
  logId: speechIdSchema,
  ratings: ratingsSchema,
  glow: z.string().trim().min(10, { error: "Describe a specific strength (at least 10 characters)." }).max(1000),
  grow: z.string().trim().min(10, { error: "Suggest a kind, doable next step (at least 10 characters)." }).max(1000),
  example: z.string().trim().min(10, { error: "Describe a moment from the speech (at least 10 characters)." }).max(1000),
}).strict();

export const requestInputSchema = z.object({ logId: speechIdSchema, reviewerId: z.uuid() }).strict();
export const requestIdSchema = z.object({ logId: speechIdSchema, requestId: z.uuid() }).strict();
export type LogInput = z.infer<typeof logInputSchema>;
export type FeedbackInput = z.infer<typeof feedbackInputSchema>;
