import { z } from "zod";
import { TONES } from "@/lib/tones";
import { NOTE_MAX, RESERVED_COURSE_SLUGS, RESERVED_LESSON_SLUGS } from "./constants";
import { COURSE_EMOJIS, LEVELS, PILLARS, PUBLICATION_STATUSES } from "./types";

export const slugSchema = z.string().trim().min(1).max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words separated by hyphens.");
const unreservedSlug = (reserved: readonly string[]) =>
  slugSchema.refine((slug) => !reserved.includes(slug), "That word is already used by another page. Choose a different URL slug.");
export const idSchema = z.uuid({ error: "That item could not be found." });
export const statusSchema = z.enum(PUBLICATION_STATUSES);
export const sourceSchema = z.object({
  title: z.string().trim().min(1, "Give each source a title.").max(250),
  url: z.url({ error: "Use a complete https:// source URL." }).max(2000)
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      } catch {
        return false;
      }
    }, "Sources must use https:// without embedded credentials."),
});

export const checkSchema = z.object({
  id: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/, "Use a simple, unique question ID."),
  prompt: z.string().trim().min(1, "Write a question for every check.").max(1000),
  choices: z.array(z.string().trim().min(1, "Fill in every choice.").max(600)).min(3).max(4)
    .refine((choices) => new Set(choices.map((choice) => choice.toLowerCase())).size === choices.length,
      "Each choice must be different."),
  answerIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1, "Explain the answer for every check.").max(2000),
}).refine((value) => value.answerIndex < value.choices.length, {
  message: "Choose an answer that exists.", path: ["answerIndex"],
});

export const checksSchema = z.array(checkSchema).length(3, "Each lesson needs three knowledge checks.")
  .refine((checks) => new Set(checks.map((item) => item.id)).size === checks.length,
    "Each knowledge check needs a unique ID.");

export const courseInputSchema = z.object({
  slug: unreservedSlug(RESERVED_COURSE_SLUGS),
  title: z.string().trim().min(3, "Give the course a title.").max(180),
  summary: z.string().trim().min(10, "Add a short course summary.").max(500),
  description: z.string().trim().min(20, "Describe what members will learn.").max(10000),
  level: z.enum(LEVELS),
  pillar: z.enum(PILLARS),
  emoji: z.enum(COURSE_EMOJIS),
  tone: z.enum(TONES),
  position: z.number().int().min(1).max(10000),
  sources: z.array(sourceSchema).max(50).default([]),
});

export const lessonInputSchema = z.object({
  slug: unreservedSlug(RESERVED_LESSON_SLUGS),
  title: z.string().trim().min(3, "Give the lesson a title.").max(180),
  summary: z.string().trim().min(10, "Add a short lesson summary.").max(500),
  body: z.string().trim().min(20, "Write the lesson before saving.").max(30000),
  minutes: z.number().int().min(1).max(120),
  position: z.number().int().min(1).max(10000),
  checks: checksSchema,
});

export const answersSchema = z.array(z.object({
  checkId: z.string().min(1).max(64),
  choiceIndex: z.number().int().min(0).max(3),
}).strict()).length(3, "Choose an answer for all three checks.");

/**
 * Who the page was opened for. A tab can outlive its session, and on a shared computer someone else may be signed in by
 * the time it sends something: that must never end up in their note or their progress.
 */
const pageAccountSchema = z.string({ error: "Reload the page and try again." }).min(1).max(64);

export const completionInputSchema = z.object({
  account: pageAccountSchema,
  lessonId: idSchema,
  revision: z.number().int().positive(),
  answers: answersSchema,
}).strict();

export const noteRefSchema = z.object({ lessonId: idSchema, account: pageAccountSchema }).strict();

export const noteInputSchema = noteRefSchema.extend({
  // Postgres text can't hold NUL characters, which some apps leave in copied text.
  body: z.string().transform((value) => value.replaceAll("\u0000", ""))
    .pipe(z.string().max(NOTE_MAX, `Notes can be up to ${NOTE_MAX.toLocaleString("en-US")} characters.`)),
  /** When the text this save is based on was saved (null for a new note). */
  basedOn: z.iso.datetime().nullable(),
}).strict();

export const courseSeedSchema = courseInputSchema.omit({ position: true }).extend({
  lessons: z.array(lessonInputSchema.omit({ body: true, position: true }).extend({
    file: z.string().regex(/^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/, "Use a lesson Markdown filename, not a path."),
  }).refine((lesson) => lesson.file.slice(3) === `${lesson.slug}.md`, {
    message: "The lesson filename must match its slug.", path: ["file"],
  })).min(4).max(5),
}).refine((course) => new Set(course.lessons.map((lesson) => lesson.slug)).size === course.lessons.length,
  "Lesson slugs must be unique within a course.")
  .refine((course) => new Set(course.lessons.map((lesson) => lesson.file)).size === course.lessons.length,
    "Each lesson needs its own Markdown file.");

export type CourseInput = z.infer<typeof courseInputSchema>;
export type LessonInput = z.infer<typeof lessonInputSchema>;
export type CompletionInput = z.infer<typeof completionInputSchema>;
