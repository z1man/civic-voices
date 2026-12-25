import { z } from "zod";
import { shortCodeHelp } from "@/lib/codes";
import {
  CHECK_IN_CODE_PATTERN,
  CHECK_IN_DURATIONS,
  MEETING_LIMITS,
  RSVP_RESPONSES,
  type CheckInDuration,
} from "./constants";
import { isDateKey, isTimeOfDay, minutesOfDay, normalizeCheckInCode } from "./service";

/** Zod schemas shared by Server Actions (field errors) and services (re-validation). Client-safe. */

const flag = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());

export const meetingIdSchema = z.uuid({ error: "That meeting could not be found." });
export const userIdSchema = z.uuid({ error: "That member could not be found." });

export const dateKeySchema = z
  .string({ error: "Pick a date." })
  .trim()
  .refine((value) => isDateKey(value), { error: "Pick a valid date." });

const timeSchema = (label: string) =>
  z
    .string({ error: `Choose a ${label} time.` })
    .trim()
    .refine((value) => isTimeOfDay(value), { error: `Choose a ${label} time.` });

const titleSchema = z
  .string({ error: "Give the meeting a title." })
  .trim()
  .min(MEETING_LIMITS.titleMin, { error: `Use at least ${MEETING_LIMITS.titleMin} characters for the title.` })
  .max(MEETING_LIMITS.title, { error: `Keep the title within ${MEETING_LIMITS.title} characters.` });

const locationSchema = z
  .string({ error: "Add a location." })
  .trim()
  .min(MEETING_LIMITS.locationMin, { error: "Add a location." })
  .max(MEETING_LIMITS.location, { error: `Keep the location within ${MEETING_LIMITS.location} characters.` });

type Timed = { startTime: string; endTime: string };

/** End after start, and no longer than `MEETING_LIMITS.maxHours`. */
function checkTimes(value: Timed, ctx: z.RefinementCtx) {
  const start = minutesOfDay(value.startTime);
  const end = minutesOfDay(value.endTime);
  if (!(end > start)) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: "End the meeting after it starts." });
  } else if (end - start > MEETING_LIMITS.maxHours * 60) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: `Meetings can last up to ${MEETING_LIMITS.maxHours} hours.` });
  }
}

export const rsvpSchema = z.object({
  meetingId: meetingIdSchema,
  response: z.enum(RSVP_RESPONSES, { error: "Choose Going, Maybe, or Can't make it." }),
});
export type RsvpInput = z.infer<typeof rsvpSchema>;

const codeHelp = (issue: { input?: unknown }) => shortCodeHelp(issue.input, "the screen");
export const checkInSchema = z.object({
  code: z
    .string({ error: codeHelp })
    .transform((value) => normalizeCheckInCode(value))
    .pipe(z.string().regex(CHECK_IN_CODE_PATTERN, { error: codeHelp })),
});

export const specialMeetingSchema = z
  .object({
    date: dateKeySchema,
    startTime: timeSchema("start"),
    endTime: timeSchema("end"),
    title: titleSchema,
    location: locationSchema,
    notify: flag.default(false),
  })
  .superRefine(checkTimes);
export type SpecialMeetingInput = z.infer<typeof specialMeetingSchema>;

export const meetingDetailsSchema = z
  .object({
    meetingId: meetingIdSchema,
    title: titleSchema,
    startTime: timeSchema("start"),
    endTime: timeSchema("end"),
    location: locationSchema,
  })
  .superRefine(checkTimes);
export type MeetingDetailsInput = z.infer<typeof meetingDetailsSchema>;

export const meetingNotesSchema = z
  .object({
    meetingId: meetingIdSchema,
    field: z.enum(["agenda", "minutes"], { error: "Choose the agenda or the minutes." }),
    body: z.string().trim().default(""),
  })
  .superRefine((value, ctx) => {
    const max = value.field === "agenda" ? MEETING_LIMITS.agenda : MEETING_LIMITS.minutes;
    if (value.body.length > max) {
      ctx.addIssue({ code: "custom", path: ["body"], message: `Keep it within ${max.toLocaleString("en-US")} characters.` });
    }
  });
export type MeetingNotesInput = z.infer<typeof meetingNotesSchema>;

export const cancelMeetingSchema = z.object({
  meetingId: meetingIdSchema,
  reason: z
    .string({ error: "Tell members why the meeting is cancelled." })
    .trim()
    .min(MEETING_LIMITS.reasonMin, { error: "Tell members why the meeting is cancelled." })
    .max(MEETING_LIMITS.reason, { error: `Keep the reason within ${MEETING_LIMITS.reason} characters.` }),
});

export const meetingRefSchema = z.object({ meetingId: meetingIdSchema });

export const openCheckInSchema = z.object({
  meetingId: meetingIdSchema,
  minutes: z.coerce
    .number({ error: "Choose how long check-in stays open." })
    .refine((value): value is CheckInDuration => (CHECK_IN_DURATIONS as readonly number[]).includes(value), {
      error: "Choose 15, 30, or 60 minutes.",
    }),
});

export const attendanceSchema = z.object({
  meetingId: meetingIdSchema,
  userId: userIdSchema,
  present: z.boolean({ error: "Choose present or absent." }),
});
