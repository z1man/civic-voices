import { z } from "zod";
import { CLASS_LIMITS } from "../constants";
import { BASED_ON_LIMIT, readWorkLink } from "./service";

/** Zod schemas for what students send. The services validate with them; ids are looked up inside the class afterwards. */

const idSchema = (error: string) => z.string({ error }).trim().min(1, { error }).max(64, { error });

export const classRefSchema = z.object({ classId: idSchema("That class isn't available.") });

export const assignmentRefSchema = classRefSchema.extend({
  assignmentId: idSchema("That assignment isn't available anymore."),
});

/**
 * Work of one student. `account` is the one the page was opened with: a tab can outlive its session, and on a shared
 * computer someone else may be signed in by the time it saves. Their work must not get this text.
 */
export const workRefSchema = assignmentRefSchema.extend({ account: idSchema("Reload the page and try again.") });
export type WorkRef = z.input<typeof workRefSchema>;

const LINK_ERROR = "Use a full link that starts with https://";

export const workSchema = workRefSchema.extend({
  body: z
    .string({ error: "Write your work as text." })
    .max(CLASS_LIMITS.submission, {
      error: `Keep your work within ${CLASS_LIMITS.submission.toLocaleString("en-US")} characters, or link to a longer document.`,
    })
    // Postgres can't store NUL characters, which some editors paste.
    .transform((value) => value.replaceAll("\u0000", "")),
  linkUrl: z.string({ error: LINK_ERROR }).transform((value, ctx) => {
    const url = readWorkLink(value);
    if (url !== undefined) return url;
    ctx.addIssue({ code: "custom", message: LINK_ERROR });
    return z.NEVER;
  }),
  /**
   * The versions of the text this edit builds on (see `workVersion`): the one the server confirmed last, and those sent
   * since whose answer never came. Any other stored text is work from another tab or device.
   */
  basedOn: z.array(z.string().max(64)).max(BASED_ON_LIMIT).default([]),
});
export type WorkInput = z.input<typeof workSchema>;
