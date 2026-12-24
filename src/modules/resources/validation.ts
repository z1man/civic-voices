/** Zod schemas for library input and for content/resources/library.json. Client-safe. */
import { z } from "zod";
import { isMonthKey } from "@/lib/dates";
import { CONTENT_STATUSES } from "@/lib/moderation/types";
import {
  COLLECTION_EMOJIS, COLLECTION_TONES, MARK_KINDS, PAGE_KINDS, RESOURCE_KINDS, RESOURCE_LIMITS as L, RESOURCE_TOPICS,
} from "./constants";
import { cleanUrl, isResourceId, isShortenedLink } from "./service";

const flag = z.preprocess((value) => value === true || value === "true" || value === "on" || value === "1", z.boolean());
const oneLine = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : value);
/** Browsers send line breaks as \r\n: they would count twice, and text nobody touched would look changed. */
const withLineBreaks = (value: unknown) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : value);

export const resourceIdSchema = z.string().refine(isResourceId, { error: "That resource could not be found." });
const collectionIdSchema = z.string().refine(isResourceId, { error: "That collection could not be found." });

const text = {
  title: z.preprocess(
    oneLine,
    z.string({ error: "Give it a title." })
      .min(L.titleMin, { error: `Write a title of at least ${L.titleMin} characters.` })
      .max(L.title, { error: `Keep the title within ${L.title} characters.` }),
  ),
  description: z.preprocess(
    oneLine,
    z.string({ error: "Describe it in your own words." })
      .min(L.descriptionMin, { error: "Say what it is and why it helps, in a sentence or two." })
      .max(L.description, { error: `Keep the description within ${L.description} characters.` }),
  ),
  audience: z.preprocess(oneLine, z.string().max(L.audience, { error: `Keep this within ${L.audience} characters.` }).default("")),
};

const linkSchema = z
  .string()
  .trim()
  .min(1, { error: "Paste the link." })
  .max(L.url, { error: "That link is too long. Look for a shorter address on the site." })
  .refine((value) => cleanUrl(value) !== null, { error: "Paste the full address, starting with https://." })
  .refine((value) => cleanUrl(value) === null || !isShortenedLink(value), {
    error: "Paste the full address instead of a short link, so reviewers can see where it goes.",
  })
  .transform((value) => cleanUrl(value) as string);

export const urlCheckSchema = z.object({ url: linkSchema, exceptId: resourceIdSchema.optional() }).strict();

const shape = { topic: z.enum(RESOURCE_TOPICS, { error: "Choose a topic." }), ...text };

/** One resource as members and staff write it: a link to another site, or a guide/template with its own text. */
export const resourceInputSchema = z.discriminatedUnion(
  "format",
  [
    z.object({ format: z.literal("link"), kind: z.enum(RESOURCE_KINDS, { error: "Choose a type." }), ...shape, url: linkSchema }).strict(),
    z
      .object({
        format: z.literal("page"),
        kind: z.enum(PAGE_KINDS, { error: "Choose guide or template." }),
        ...shape,
        body: z.preprocess(
          withLineBreaks,
          z.string({ error: "Write the guide or template here." })
            .min(L.bodyMin, { error: `Write at least ${L.bodyMin} characters.` })
            .max(L.body, { error: `Keep it within ${L.body.toLocaleString("en-US")} characters.` }),
        ),
      })
      .strict(),
  ],
  { error: "Choose what you're sharing." },
);
export type ParsedResource = z.output<typeof resourceInputSchema>;

export const markInputSchema = z.object({ itemId: resourceIdSchema, kind: z.enum(MARK_KINDS), active: z.boolean() }).strict();

export const featureInputSchema = z.object({ id: resourceIdSchema, featured: z.boolean() }).strict();

export const reviewInputSchema = z
  .object({
    id: resourceIdSchema,
    status: z.enum(CONTENT_STATUSES).exclude(["pending"]),
    /** `resourceVersion` of what was on screen. */
    version: z.string().max(100),
    note: z.string().trim().max(L.note, { error: `Keep the note within ${L.note} characters.` }).optional(),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------------------------

export const collectionInputSchema = z
  .object({
    id: collectionIdSchema.optional(),
    title: z.preprocess(
      oneLine,
      z.string({ error: "Give the collection a title." })
        .min(3, { error: "Give the collection a title." })
        .max(L.collectionTitle, { error: `Keep the title within ${L.collectionTitle} characters.` }),
    ),
    description: z.preprocess(
      oneLine,
      z.string({ error: "Say what the collection helps with." })
        .min(10, { error: "Say what the collection helps with, in a sentence." })
        .max(L.collectionDescription, { error: `Keep the description within ${L.collectionDescription} characters.` }),
    ),
    emoji: z.enum(COLLECTION_EMOJIS, { error: "Choose a picture." }),
    tone: z.enum(COLLECTION_TONES, { error: "Choose a color." }),
  })
  .strict();

const direction = z.enum(["up", "down"]);
export const collectionIdInputSchema = collectionIdSchema;
export const publishCollectionSchema = z.object({ id: collectionIdSchema, published: flag }).strict();
export const moveCollectionSchema = z.object({ id: collectionIdSchema, direction }).strict();
export const collectionItemSchema = z.object({ collectionId: collectionIdSchema, itemId: resourceIdSchema }).strict();
export const moveCollectionItemSchema = z.object({ collectionId: collectionIdSchema, itemId: resourceIdSchema, direction }).strict();

// ---------------------------------------------------------------------------------------------
// content/resources/library.json
// ---------------------------------------------------------------------------------------------

const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: "Keys are kebab-case." }).max(60);
const month = z.string().refine(isMonthKey, { error: "Write the month as YYYY-MM." });
const shared = {
  key,
  topic: z.enum(RESOURCE_TOPICS),
  title: text.title,
  description: text.description,
  audience: z.string().trim().min(5).max(L.audience),
  featured: z.boolean().default(false),
};

export const libraryContentSchema = z
  .object({
    resources: z.array(
      z.union([
        z.object({ ...shared, kind: z.enum(RESOURCE_KINDS), url: linkSchema, verifiedAt: month }).strict(),
        z.object({ ...shared, kind: z.enum(PAGE_KINDS), file: z.string().regex(/^[a-z0-9-]+\.md$/) }).strict(),
      ]),
    ),
    collections: z.array(
      z
        .object({
          slug: key,
          title: z.string().trim().min(3).max(L.collectionTitle),
          description: z.string().trim().min(10).max(L.collectionDescription),
          emoji: z.enum(COLLECTION_EMOJIS),
          tone: z.enum(COLLECTION_TONES),
          items: z.array(key).min(3).max(L.collectionItems),
        })
        .strict(),
    ),
  })
  .strict();
