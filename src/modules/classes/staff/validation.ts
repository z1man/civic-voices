import { z } from "zod";
import { isDateKey, isTimeOfDay, minutesOfDay } from "@/lib/dates";
import { safeHttpsUrl } from "@/lib/text";
import {
  ASSIGNMENT_KINDS,
  ATTENDANCE_STATUSES,
  CLASS_EMOJIS,
  CLASS_LIMITS,
  CLASS_TONES,
  ENROLLMENT_MODES,
  MATERIAL_KINDS,
} from "../constants";
import { DEFAULT_DUE_TIME, STAFF_LIMITS } from "./constants";

/** Zod schemas shared by Server Actions (field errors) and services (re-validation). Client-safe. */

const flag = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());

const blankToNull = (value: unknown) => (value === undefined || value === null || (typeof value === "string" && !value.trim()) ? null : value);

export const idSchema = z.uuid({ error: "That item could not be found." });
const optionalId = z.preprocess(blankToNull, idSchema.nullable());

const limitText = (max: number) => `Keep it within ${max.toLocaleString("en-US")} characters.`;

/** Forms send line breaks as \r\n: they would count twice, and the saved text would never equal the text on screen. */
const tidy = (value: string) => value.replace(/\r\n?/g, "\n").trim();

const requiredText = (max: number, missing: string, min: number = STAFF_LIMITS.textMin) =>
  z.string({ error: missing }).overwrite(tidy).min(min, { error: missing }).max(max, { error: limitText(max) });

const optionalText = (max: number) => z.string().overwrite(tidy).max(max, { error: limitText(max) }).default("");

/** People paste "zoom.example.org/j/1" as often as a full address, so a missing scheme means https. */
const httpsUrl = z
  .string({ error: "Paste the web address." })
  .trim()
  .transform((value, ctx) => {
    const url = safeHttpsUrl(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`);
    if (url && url.length <= CLASS_LIMITS.url) return url;
    ctx.addIssue({ code: "custom", message: url ? "That address is too long." : "Use a full https:// address, such as https://example.org/page." });
    return z.NEVER;
  });
const optionalUrl = z.preprocess(blankToNull, httpsUrl.nullable());

const dateKey = z.string({ error: "Pick a date." }).trim().refine(isDateKey, { error: "Pick a valid date." });
const timeOfDay = (label: string) =>
  z.string({ error: `Choose ${label}.` }).trim().refine(isTimeOfDay, { error: `Choose ${label}.` });

const wholeNumber = (max: number, message: string) =>
  z.preprocess(blankToNull, z.coerce.number({ error: message }).int({ error: message }).min(1, { error: message }).max(max, { error: message }).nullable());

export const classRefSchema = z.object({ classId: idSchema });

// ---------------------------------------------------------------------------------------------
// The class
// ---------------------------------------------------------------------------------------------

const classFields = {
  title: requiredText(CLASS_LIMITS.title, "Give the class a title."),
  summary: requiredText(CLASS_LIMITS.summary, "Add one or two sentences that say what the class is about."),
  description: optionalText(CLASS_LIMITS.description),
  emoji: z.enum(CLASS_EMOJIS, { error: "Pick one of the pictures." }).default("school"),
  tone: z.enum(CLASS_TONES, { error: "Pick one of the colors." }).default("grape"),
  enrollment: z.enum(ENROLLMENT_MODES, { error: "Choose how students join." }).default("code"),
  capacity: wholeNumber(CLASS_LIMITS.capacity, `Enter a whole number from 1 to ${CLASS_LIMITS.capacity}, or leave it empty for no limit.`),
  scheduleNote: optionalText(CLASS_LIMITS.scheduleNote),
  location: optionalText(CLASS_LIMITS.location),
  onlineUrl: optionalUrl,
};

export const createClassSchema = z.object({ ...classFields, courseId: optionalId });
export const updateClassSchema = z.object({ ...classFields, classId: idSchema });
export type ClassDetails = Omit<z.infer<typeof updateClassSchema>, "classId">;

export const classStatusSchema = z.object({
  classId: idSchema,
  to: z.enum(["active", "archived"], { error: "Choose what to do with the class." }),
});

export const deleteClassSchema = z.object({ classId: idSchema, confirmTitle: z.string().trim().default("") });

// ---------------------------------------------------------------------------------------------
// Class updates
// ---------------------------------------------------------------------------------------------

const updateBody = requiredText(CLASS_LIMITS.update, "Write the update first.", 1);

export const postUpdateSchema = z.object({ classId: idSchema, body: updateBody, pinned: flag.default(false) });
export const editUpdateSchema = z.object({ classId: idSchema, updateId: idSchema, body: updateBody });
export const pinUpdateSchema = z.object({ classId: idSchema, updateId: idSchema, pinned: z.boolean() });
export const updateRefSchema = z.object({ classId: idSchema, updateId: idSchema });

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

const memberRole = z.enum(["teacher", "student"], { error: "Choose student or co-teacher." });

export const searchPeopleSchema = z.object({ classId: idSchema, role: memberRole, query: z.string().max(80).default("") });
export const addPersonSchema = z.object({ classId: idSchema, userId: idSchema, role: memberRole });
export const removePersonSchema = z.object({ classId: idSchema, userId: idSchema });

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

const sessionFields = {
  classId: idSchema,
  title: requiredText(CLASS_LIMITS.sessionTitle, "Give the session a title."),
  date: dateKey,
  startTime: timeOfDay("a start time"),
  endTime: timeOfDay("an end time"),
  location: optionalText(CLASS_LIMITS.location),
  onlineUrl: optionalUrl,
};

function checkTimes(value: { startTime: string; endTime: string }, ctx: z.RefinementCtx) {
  const minutes = minutesOfDay(value.endTime) - minutesOfDay(value.startTime);
  if (!(minutes > 0)) ctx.addIssue({ code: "custom", path: ["endTime"], message: "End the session after it starts." });
  else if (minutes > STAFF_LIMITS.sessionHours * 60) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: `A session can last up to ${STAFF_LIMITS.sessionHours} hours.` });
  }
}

const weeksMessage = `Choose 1 to ${STAFF_LIMITS.seriesWeeks} weeks.`;

export const newSessionsSchema = z
  .object({
    ...sessionFields,
    weeks: z.preprocess(
      (value) => blankToNull(value) ?? 1,
      z.coerce.number({ error: weeksMessage }).int({ error: weeksMessage }).min(1, { error: weeksMessage }).max(STAFF_LIMITS.seriesWeeks, { error: weeksMessage }),
    ),
    numbered: flag.default(false),
  })
  .superRefine(checkTimes);

export const sessionDetailsSchema = z.object({ ...sessionFields, sessionId: idSchema }).superRefine(checkTimes);

export const sessionRefSchema = z.object({ classId: idSchema, sessionId: idSchema });

export const sessionNotesSchema = z.object({
  ...sessionRefSchema.shape,
  field: z.enum(["plan", "recap"], { error: "Choose the plan or the recap." }),
  body: optionalText(CLASS_LIMITS.sessionNotes),
});

export const cancelSessionSchema = z.object({
  ...sessionRefSchema.shape,
  reason: requiredText(CLASS_LIMITS.reason, "Tell students why the session is cancelled."),
});

export const attendanceSchema = z.object({
  ...sessionRefSchema.shape,
  userId: idSchema,
  /** Null clears the mark. */
  status: z.enum(ATTENDANCE_STATUSES, { error: "Choose Present, Late, Excused, or Absent." }).nullable(),
});

// ---------------------------------------------------------------------------------------------
// Assignments & grading
// ---------------------------------------------------------------------------------------------

const pointsMessage = `Enter a whole number from 1 to ${CLASS_LIMITS.points}, or leave it empty for feedback only.`;

const assignmentFields = {
  classId: idSchema,
  title: requiredText(CLASS_LIMITS.assignmentTitle, "Give the assignment a title."),
  instructions: optionalText(CLASS_LIMITS.instructions),
  kind: z.enum(ASSIGNMENT_KINDS, { error: "Choose what kind of work this is." }).default("writing"),
  points: wholeNumber(CLASS_LIMITS.points, pointsMessage),
  dueDate: z.preprocess(blankToNull, dateKey.nullable()),
  dueTime: z.preprocess((value) => blankToNull(value) ?? DEFAULT_DUE_TIME, timeOfDay("a time")),
  allowLate: flag.default(false),
  allowResubmit: flag.default(false),
  sessionId: optionalId,
};

export const createAssignmentSchema = z.object({ ...assignmentFields, publish: flag.default(false) });
export const updateAssignmentSchema = z.object({ ...assignmentFields, assignmentId: idSchema });
export type AssignmentDetails = Omit<z.infer<typeof updateAssignmentSchema>, "assignmentId">;

export const assignmentRefSchema = z.object({ classId: idSchema, assignmentId: idSchema });

export const assignmentStatusSchema = z.object({
  ...assignmentRefSchema.shape,
  to: z.enum(["published", "closed"], { error: "Choose what to do with the assignment." }),
});

export const gradeSchema = z.object({
  ...assignmentRefSchema.shape,
  userId: idSchema,
  // What the teacher's screen showed. When any of it has changed since, nothing is saved.
  /** The version of the work. */
  attempt: z.coerce.number().int().min(1),
  /** Whether the student had the work back already. */
  returned: z.boolean({ error: "Reload the page and try again." }),
  /** When its grade was saved (ISO). */
  gradedAt: z.preprocess(blankToNull, z.iso.datetime().nullable()),
  /** The grade itself: correcting it while the student revises doesn't change its time. */
  shown: z.object({ score: z.number().nullable(), feedback: z.string() }).optional(),
  score: z.preprocess(
    blankToNull,
    z.coerce
      .number({ error: "Enter the score as a number." })
      .min(0, { error: "A score can't be below 0." })
      .max(CLASS_LIMITS.points, { error: "That score is too high." })
      .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, { error: "Use at most two decimals." })
      .nullable(),
  ),
  feedback: optionalText(CLASS_LIMITS.feedback),
  intent: z.enum(["save", "return"], { error: "Choose Save or Return to student." }),
});

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

export const createMaterialSchema = z
  .object({
    classId: idSchema,
    kind: z.enum(MATERIAL_KINDS, { error: "Choose what to add." }),
    title: optionalText(CLASS_LIMITS.materialTitle),
    description: optionalText(CLASS_LIMITS.materialDescription),
    sessionId: optionalId,
    /** Kind "link". */
    url: optionalUrl.default(null),
    /** Kind "page". */
    body: optionalText(CLASS_LIMITS.materialBody),
    /** The course, lesson, quiz or library resource to point at. */
    itemId: optionalId,
    /** Kind "course": add each published lesson too. */
    withLessons: flag.default(false),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "page" || value.kind === "link") {
      if (value.title.length < STAFF_LIMITS.textMin) ctx.addIssue({ code: "custom", path: ["title"], message: "Give it a title students will recognize." });
      if (value.kind === "page" && !value.body) ctx.addIssue({ code: "custom", path: ["body"], message: "Write the handout first." });
      if (value.kind === "link" && !value.url) ctx.addIssue({ code: "custom", path: ["url"], message: "Paste the web address." });
    } else if (!value.itemId) {
      ctx.addIssue({ code: "custom", path: ["itemId"], message: "Pick one from the list." });
    }
  });

export const updateMaterialSchema = z.object({
  classId: idSchema,
  materialId: idSchema,
  title: requiredText(CLASS_LIMITS.materialTitle, "Give it a title students will recognize."),
  description: optionalText(CLASS_LIMITS.materialDescription),
  sessionId: optionalId,
  url: optionalUrl.default(null),
  body: optionalText(CLASS_LIMITS.materialBody),
});

export const materialRefSchema = z.object({ classId: idSchema, materialId: idSchema });
export const moveMaterialSchema = z.object({ ...materialRefSchema.shape, direction: z.enum(["up", "down"]) });
