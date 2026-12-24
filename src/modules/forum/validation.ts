import { z } from "zod";
import { CONTENT_STATUSES } from "@/lib/moderation/types";
import {
  FORUM_POST_TYPE,
  FORUM_THREAD_TYPE,
  REACTION_KEYS,
  REACTION_TARGETS,
  REPLY_BODY_MAX,
  THREAD_BODY_MAX,
  THREAD_BODY_MIN,
  TITLE_MAX,
  TITLE_MIN,
} from "./constants";

export const forumIdSchema = z.uuid({ error: "That discussion couldn't be found." });

export const categorySlugSchema = z
  .string({ error: "Choose a category." })
  .trim()
  .min(1, { error: "Choose a category." })
  .max(60, { error: "Choose a category." })
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: "Choose a category." });

const title = z
  .string({ error: "Add a title." })
  .trim()
  .min(TITLE_MIN, { error: `Add a title with at least ${TITLE_MIN} characters.` })
  .max(TITLE_MAX, { error: `Keep the title under ${TITLE_MAX} characters.` });

const threadBody = z
  .string({ error: "Write a few words to start the discussion." })
  .trim()
  .min(THREAD_BODY_MIN, { error: `Add a sentence or two (at least ${THREAD_BODY_MIN} characters) so others can join in.` })
  .max(THREAD_BODY_MAX, { error: `Keep it under ${THREAD_BODY_MAX.toLocaleString("en-US")} characters.` });

const replyBody = z
  .string({ error: "Write your reply first." })
  .trim()
  .min(1, { error: "Write your reply first." })
  .max(REPLY_BODY_MAX, { error: `Keep replies under ${REPLY_BODY_MAX.toLocaleString("en-US")} characters.` });

export const threadInputSchema = z.object({ category: categorySlugSchema, title, body: threadBody }).strict();
export const threadEditSchema = z.object({ id: forumIdSchema, title, body: threadBody }).strict();
export const replyInputSchema = z.object({ threadId: forumIdSchema, body: replyBody }).strict();
export const replyEditSchema = z.object({ id: forumIdSchema, body: replyBody }).strict();

export const reactionInputSchema = z
  .object({
    targetType: z.enum(REACTION_TARGETS),
    targetId: forumIdSchema,
    emoji: z.enum(REACTION_KEYS, { error: "Pick one of the forum reactions." }),
    active: z.boolean(),
  })
  .strict();

export const pinInputSchema = z.object({ id: forumIdSchema, pinned: z.boolean() }).strict();
export const lockInputSchema = z.object({ id: forumIdSchema, locked: z.boolean() }).strict();

export const moderateInputSchema = z
  .object({
    type: z.enum([FORUM_THREAD_TYPE, FORUM_POST_TYPE]),
    id: forumIdSchema,
    status: z.enum(CONTENT_STATUSES),
    note: z.string().trim().max(500, { error: "Keep the note under 500 characters." }).optional(),
    version: z.string().max(100).optional(),
  })
  .strict();

export type ThreadInput = z.infer<typeof threadInputSchema>;
export type ThreadEditInput = z.infer<typeof threadEditSchema>;
export type ReplyInput = z.infer<typeof replyInputSchema>;
export type ReplyEditInput = z.infer<typeof replyEditSchema>;
export type ReactionInput = z.infer<typeof reactionInputSchema>;
export type ModerateInput = z.infer<typeof moderateInputSchema>;
