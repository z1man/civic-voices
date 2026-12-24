/** Zod schemas for blog actions and services (client-safe). */
import { z } from "zod";
import { TONES } from "@/lib/tones";
import { BLOG_LIMITS, BLOG_POST_SOURCES, BLOG_TAG_IDS, COVER_EMOJIS } from "./constants";
import { normalizeTags } from "./service";

/** HTML checkboxes send "on"; JSON callers send booleans. */
const checkbox = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());

const normalizeNewlines = (value: string) => value.replace(/\r\n?/g, "\n").trim();

export const postIdSchema = z.uuid({ error: "That post could not be found." });

export const titleSchema = z
  .string({ error: "Give your post a title." })
  .trim()
  .min(BLOG_LIMITS.titleMin, { error: `Give your post a title (at least ${BLOG_LIMITS.titleMin} characters).` })
  .max(BLOG_LIMITS.title, { error: `Keep the title under ${BLOG_LIMITS.title} characters.` });

export const bodySchema = z
  .string({ error: "Write your post in the editor." })
  .transform(normalizeNewlines)
  .pipe(z.string().max(BLOG_LIMITS.body, { error: `Keep the post under ${BLOG_LIMITS.body.toLocaleString("en-US")} characters.` }));

export const postFieldsSchema = z.object({
  title: titleSchema,
  excerpt: z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(BLOG_LIMITS.excerpt, { error: `Keep the summary under ${BLOG_LIMITS.excerpt} characters.` }))
    .default(""),
  body: bodySchema.default(""),
  coverEmoji: z.enum(COVER_EMOJIS, { error: "Pick a cover from the list." }),
  tone: z.enum(TONES, { error: "Pick a cover color." }),
  tags: z
    .array(z.enum(BLOG_TAG_IDS, { error: "Pick topics from the list." }))
    .max(BLOG_LIMITS.tags, { error: `Choose up to ${BLOG_LIMITS.tags} topics.` })
    .default([])
    .transform((tags) => [...new Set(tags)]),
});
export type PostFields = z.infer<typeof postFieldsSchema>;

/** Author save/submit. The form always sends a stable `id` (new posts get one up front), so retries can't duplicate. */
export const postInputSchema = postFieldsSchema.extend({ id: postIdSchema });
export type PostInput = z.infer<typeof postInputSchema>;

export const savePostSchema = postInputSchema.extend({
  intent: z.enum(["save", "submit"], { error: "Choose save or submit." }).default("save"),
});

export const staffEditSchema = postInputSchema.extend({ acknowledgeFlags: checkbox.default(false) });

export const reviewNoteSchema = z
  .string({ error: "Write a short note for the author." })
  .trim()
  .min(BLOG_LIMITS.noteMin, { error: `Write a short, kind note for the author (at least ${BLOG_LIMITS.noteMin} characters).` })
  .max(BLOG_LIMITS.note, { error: `Keep the note under ${BLOG_LIMITS.note} characters.` });

export const publishSchema = z.object({
  id: postIdSchema,
  acknowledgeFlags: checkbox.default(false),
  /** The post's `updatedAt` (ISO) the reviewer read; a newer version must be re-read before it goes public. */
  version: z.iso.datetime({ error: "Reload the page and try again." }).optional(),
});

/** The review console always says which version it publishes or restores. */
export const restoreActionSchema = z.object({ id: postIdSchema, version: z.iso.datetime({ error: "Reload the page and try again." }) });
export const publishActionSchema = publishSchema.extend(restoreActionSchema.shape);

export const reviewDecisionSchema = z.object({
  id: postIdSchema,
  decision: z.enum(["changes_requested", "declined"], { error: "Choose a review decision." }),
  note: reviewNoteSchema,
});

export const unpublishSchema = z.object({
  id: postIdSchema,
  note: z.string().trim().max(BLOG_LIMITS.note, { error: `Keep the note under ${BLOG_LIMITS.note} characters.` }).default(""),
});

/** `createBlogDraft()` input from other modules (the Writing Lab). Unknown topics are dropped, not rejected. */
export const blogDraftInputSchema = z.object({
  authorId: z.string().trim().min(1, { error: "A draft needs an author." }),
  title: titleSchema,
  body: bodySchema,
  tags: z.array(z.string()).default([]).transform((tags) => normalizeTags(tags)),
  source: z.enum(BLOG_POST_SOURCES, { error: "Unknown draft source." }),
  sourceRef: z.string().trim().max(100).optional(),
});
export type BlogDraftInput = z.input<typeof blogDraftInputSchema>;
