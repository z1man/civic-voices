import { z } from "zod";
import { FEEDBACK_KINDS, FEEDBACK_LIMITS, FEEDBACK_STATUSES, UPDATE_KINDS } from "./constants";

const flag = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());

export const feedbackNumberSchema = z.coerce.number({ error: "That feedback could not be found." })
  .int({ error: "That feedback could not be found." })
  .positive({ error: "That feedback could not be found." })
  .max(2_147_483_647, { error: "That feedback could not be found." });

export const updateIdSchema = z.uuid({ error: "That update could not be found." });
export const replyIdSchema = z.uuid({ error: "That reply could not be found." });

export const createFeedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS, { error: "Choose what kind of feedback this is." }),
  title: z.string().trim().max(FEEDBACK_LIMITS.title, { error: `Keep the summary within ${FEEDBACK_LIMITS.title} characters.` }).default(""),
  body: z.string().trim()
    .min(FEEDBACK_LIMITS.bodyMin, { error: "Tell us a little more (at least 10 characters)." })
    .max(FEEDBACK_LIMITS.body, { error: `Keep it within ${FEEDBACK_LIMITS.body.toLocaleString("en-US")} characters.` }),
  includeContext: flag.default(false),
  pagePath: z.string().max(2000).optional().catch(undefined),
  viewport: z.string().regex(/^\d{2,5}x\d{2,5}$/).optional().catch(undefined),
  theme: z.enum(["light", "dark"]).optional().catch(undefined),
  reducedMotion: flag.optional().catch(undefined),
});
export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;

const replyBody = z.string().trim()
  .min(1, { error: "Write a reply first." })
  .max(FEEDBACK_LIMITS.reply, { error: `Keep replies within ${FEEDBACK_LIMITS.reply.toLocaleString("en-US")} characters.` });

export const memberReplySchema = z.object({ number: feedbackNumberSchema, body: replyBody });

export const teamReplySchema = z.object({
  number: feedbackNumberSchema,
  body: replyBody,
  internal: flag.default(false),
  status: z.enum(FEEDBACK_STATUSES).optional(),
});

export const statusChangeSchema = z.object({
  number: feedbackNumberSchema,
  status: z.enum(FEEDBACK_STATUSES, { error: "Choose a status." }),
  note: z.string().trim().max(FEEDBACK_LIMITS.reply).default(""),
});

export const updateInputSchema = z.object({
  id: updateIdSchema.optional(),
  title: z.string().trim()
    .min(3, { error: "Give the update a title of at least 3 characters." })
    .max(FEEDBACK_LIMITS.updateTitle, { error: `Keep the title within ${FEEDBACK_LIMITS.updateTitle} characters.` }),
  body: z.string().trim()
    .min(10, { error: "Describe what changed (at least 10 characters)." })
    .max(FEEDBACK_LIMITS.updateBody, { error: `Keep the post within ${FEEDBACK_LIMITS.updateBody.toLocaleString("en-US")} characters.` }),
  kind: z.enum(UPDATE_KINDS, { error: "Choose what kind of update this is." }),
  items: z.array(feedbackNumberSchema).max(FEEDBACK_LIMITS.updateItems, { error: `Link up to ${FEEDBACK_LIMITS.updateItems} feedback items.` }).default([]),
});
export type UpdateInput = z.infer<typeof updateInputSchema>;
