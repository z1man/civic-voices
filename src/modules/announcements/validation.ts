/** Zod schemas for announcement actions (field errors) and services (re-validation). Client-safe. */
import { z } from "zod";
import { isDateKey, isTimeOfDay } from "@/lib/dates";
import { ANNOUNCEMENT_AUDIENCES, ANNOUNCEMENT_CATEGORIES, ANNOUNCEMENT_LIMITS as L } from "./constants";
import { safeLink, unsafeLinks } from "./service";

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
const lines = (value: string) => value.replace(/\r\n?/g, "\n").trim();

export const announcementIdSchema = z.uuid({ error: "That announcement could not be found." });

/** The version the editor or page was showing (0 for a post that hasn't been saved yet). */
const versionSchema = z.number({ error: "Reload the page and try again." }).int().min(0);

const dateField = z
  .string()
  .trim()
  .refine((value) => value === "" || isDateKey(value), { error: "Pick a valid date." })
  .default("");
const timeField = z
  .string()
  .trim()
  .refine((value) => value === "" || isTimeOfDay(value), { error: "Pick a valid time." })
  .default("");

/**
 * What the editor sends. `intent` says which button was used:
 * - `draft` keeps it private (and takes a scheduled post off the schedule),
 * - `publish` makes it live now, `schedule` at `publishDate` + `publishTime`,
 * - `save` changes a post that is already out.
 * Dates and times are club wall-clock values; the service turns them into instants.
 */
export const announcementInputSchema = z
  .object({
    id: announcementIdSchema,
    version: versionSchema,
    intent: z.enum(["draft", "publish", "schedule", "save"], { error: "Choose what to do with this announcement." }),
    title: z
      .string({ error: "Give it a title." })
      .transform(oneLine)
      .pipe(
        z
          .string()
          .min(L.titleMin, { error: `Give it a title (at least ${L.titleMin} characters).` })
          .max(L.title, { error: `Keep the title within ${L.title} characters.` }),
      ),
    summary: z
      .string()
      .transform(oneLine)
      .pipe(z.string().max(L.summary, { error: `Keep the summary within ${L.summary} characters.` }))
      .default(""),
    body: z
      .string()
      .transform(lines)
      .pipe(z.string().max(L.body, { error: `Keep the announcement within ${L.body.toLocaleString("en-US")} characters.` }))
      .default(""),
    category: z.enum(ANNOUNCEMENT_CATEGORIES, { error: "Pick a category." }),
    audience: z.enum(ANNOUNCEMENT_AUDIENCES, { error: "Choose who can see it." }),
    publishDate: dateField,
    publishTime: timeField,
    expires: z.boolean().default(false),
    expiresDate: dateField,
    expiresTime: timeField,
    pinned: z.boolean().default(false),
    needsAck: z.boolean().default(false),
    /**
     * Should earlier confirmations stop counting, because what people confirmed has changed? Left out when the person
     * saving had no such choice on screen, since nobody had confirmed when they opened the editor.
     */
    confirmAgain: z.boolean().optional(),
    linkUrl: z.string().trim().max(L.linkUrl, { error: "That link is too long." }).default(""),
    linkLabel: z
      .string()
      .transform(oneLine)
      .pipe(z.string().max(L.linkLabel, { error: `Keep the button text within ${L.linkLabel} characters.` }))
      .default(""),
  })
  .superRefine((value, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (value.intent !== "draft" && !value.body) issue("body", "Write the announcement before you publish it.");
    if (value.linkUrl && !safeLink(value.linkUrl)) {
      issue("linkUrl", "Use a full address that starts with https://, or a page on this site such as /meetings.");
    }
    if (value.linkLabel && !value.linkUrl) issue("linkUrl", "Add the link this button should open, or clear the button text.");
    const [bad] = unsafeLinks(value.body);
    if (bad) {
      issue("body", `Check the link “${bad.slice(0, 80)}”: links start with https://, or with / for a page on this site.`);
    }
    if (value.intent === "schedule") {
      if (!value.publishDate) issue("publishDate", "Pick the day it should go live.");
      if (!value.publishTime) issue("publishTime", "Pick the time it should go live.");
    }
    if (value.expires) {
      if (!value.expiresDate) issue("expiresDate", "Pick the day it should come down.");
      if (!value.expiresTime) issue("expiresTime", "Pick the time it should come down.");
    }
  });
export type AnnouncementInput = z.input<typeof announcementInputSchema>;
export type AnnouncementFields = z.output<typeof announcementInputSchema>;

export const announcementRefSchema = z.object({ id: announcementIdSchema });

/** Publishing from the detail page names the version on screen, so nobody publishes text they haven't read. */
export const publishSchema = z.object({ id: announcementIdSchema, version: versionSchema });

/** `seen` is the `textMark` of the text the reader had on screen. Without it, the text as it is now counts. */
export const confirmSchema = z.object({ id: announcementIdSchema, seen: z.string().max(60).optional() });

export const pinSchema = z.object({ id: announcementIdSchema, pinned: z.boolean() });
