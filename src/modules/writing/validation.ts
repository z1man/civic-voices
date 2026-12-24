/** Zod schemas for Writing Lab actions, services and the autosave route (client-safe). */
import { z } from "zod";
import { WRITING_GENRES, WRITING_LIMITS } from "./constants";
import { cleanLine, cleanText } from "./service";
import { MAX_LOST_PAGES } from "./types";

export const writingIdSchema = z.uuid({ error: "That piece could not be found." });

const genreSchema = z.enum(WRITING_GENRES, { error: "Choose a kind of writing." });

/** Drafts may stay untitled; sharing and finishing ask for a title. */
const titleSchema = z
  .string({ error: "Check the title." })
  .transform(cleanLine)
  .pipe(z.string().max(WRITING_LIMITS.title, { error: `Keep the title under ${WRITING_LIMITS.title} characters.` }));

const bodySchema = z
  .string({ error: "Check the text." })
  .transform(cleanText)
  .pipe(z.string().max(WRITING_LIMITS.body, { error: `Keep the text under ${WRITING_LIMITS.body.toLocaleString("en-US")} characters.` }));

const TARGET_ERROR = `Pick a word goal from ${WRITING_LIMITS.targetMin} to ${WRITING_LIMITS.targetMax.toLocaleString("en-US")}, or no goal.`;
/** Empty form value → no goal. */
const targetSchema = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.coerce
    .number({ error: TARGET_ERROR })
    .int({ error: TARGET_ERROR })
    .min(WRITING_LIMITS.targetMin, { error: TARGET_ERROR })
    .max(WRITING_LIMITS.targetMax, { error: TARGET_ERROR })
    .nullable(),
);

const revisionSchema = z.number({ error: "Reload the page and try again." }).int().min(1);
const editorSchema = z.uuid({ error: "Reload the page and try again." });

/** The form sends a stable id, so pressing the button twice never makes two drafts. */
export const newDraftSchema = z
  .object({
    id: writingIdSchema,
    promptId: z.string().regex(/^wp-\d{3}$/, { error: "That prompt isn't available any more." }).nullish(),
    title: titleSchema.default(""),
    genre: genreSchema.nullish(),
    wordTarget: targetSchema,
  })
  // A prompt brings its own kind of writing; a blank page needs one.
  .refine((draft) => draft.promptId || draft.genre, { path: ["genre"], error: "Choose a kind of writing first." });
export type NewDraftInput = z.input<typeof newDraftSchema>;

const draftTextShape = { title: titleSchema, body: bodySchema, genre: genreSchema, wordTarget: targetSchema };

export const saveDraftSchema = z.object({
  id: writingIdSchema,
  revision: revisionSchema,
  editor: editorSchema,
  /** Rises with every save of this editor. */
  number: z.number({ error: "Reload the page and try again." }).int().min(1),
  /** After a reload: the newest saves of the pages that were lost. This editor goes on from their text. */
  continues: z.array(z.string().max(60)).max(MAX_LOST_PAGES).default([]),
  ...draftTextShape,
});
export type SaveDraftInput = z.input<typeof saveDraftSchema>;

export const resolveConflictSchema = saveDraftSchema.extend({ keep: z.enum(["mine", "theirs"], { error: "Choose which text to keep." }) });
export type ResolveConflictInput = z.input<typeof resolveConflictSchema>;

/** Actions on "the text as I see it" say which revision that is. */
export const draftRevisionSchema = z.object({ id: writingIdSchema, revision: revisionSchema });

export const saveVersionSchema = draftRevisionSchema.extend({
  note: z
    .string()
    .transform(cleanLine)
    .pipe(z.string().max(WRITING_LIMITS.versionNote, { error: `Keep the note under ${WRITING_LIMITS.versionNote} characters.` }))
    .default(""),
});

export const restoreVersionSchema = draftRevisionSchema.extend({ number: z.number().int().min(1) });

export const shareDraftSchema = draftRevisionSchema.extend({
  focus: z
    .string()
    .transform(cleanText)
    .transform((value) => value.trim())
    .pipe(z.string().max(WRITING_LIMITS.focus, { error: `Keep your question for readers under ${WRITING_LIMITS.focus} characters.` }))
    .default(""),
  acknowledgeFlags: z.boolean().default(false),
});

const reviewText = (missing: string) =>
  z
    .string({ error: missing })
    .transform(cleanText)
    .transform((value) => value.trim())
    .pipe(
      z
        .string()
        .min(WRITING_LIMITS.reviewMin, { error: missing })
        .max(WRITING_LIMITS.review, { error: `Keep this under ${WRITING_LIMITS.review.toLocaleString("en-US")} characters.` }),
    );

export const reviewInputSchema = z.object({
  draftId: writingIdSchema,
  version: z.coerce.number().int().min(1),
  glow: reviewText("Point to one thing that works (at least 10 characters)."),
  grow: reviewText("Suggest one thing to try next (at least 10 characters)."),
  question: reviewText("Ask one question about the piece (at least 10 characters)."),
});
export type ReviewInput = z.input<typeof reviewInputSchema>;
