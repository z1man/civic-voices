import { z } from "zod";
import { normalizeShortCode, SHORT_CODE_PATTERN, shortCodeHelp } from "@/lib/codes";
import { clubDayKey } from "@/lib/time";
import { daysBetween, isDateKey, isTimeOfDay } from "@/lib/dates";
import { safeHttpsUrl } from "@/lib/text";
import { CONTENT_STATUSES } from "@/lib/moderation/types";
import type { Tone } from "@/lib/tones";
import {
  CHECK_IN_DURATIONS,
  EVENT_AUDIENCES,
  EVENT_EMOJIS,
  EVENT_KIND_META,
  EVENT_KINDS,
  EVENT_LIMITS as L,
  EVENT_TONES,
  type CheckInDuration,
  type EventAudience,
  type EventKind,
} from "./constants";
import { scheduleFields, scheduleInstants, type EventTimes, type ScheduleFields } from "./service";

/** Zod schemas shared by Server Actions (field errors) and services (re-validation). Client-safe. */

const flag = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());
const blankAsUndefined = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

const text = (max: number, label: string) =>
  z.preprocess(
    (value) => value ?? "",
    z.string().trim().max(max, { error: `Keep the ${label} within ${max.toLocaleString("en-US")} characters.` }),
  );

const eventId = z.uuid({ error: "That event could not be found." });
const userId = z.uuid({ error: "That member could not be found." });
const roleId = z.uuid({ error: "That helper role could not be found." });
const registrationId = z.uuid({ error: "That sign-up could not be found." });
const ideaId = z.uuid({ error: "That idea could not be found." });
const version = z.coerce.number({ error: "Reload the page and try again." }).int().positive();

// ---------------------------------------------------------------------------------------------
// Event form
// ---------------------------------------------------------------------------------------------

const dateKey = (error: string) => z.string({ error }).trim().refine(isDateKey, { error });
const timeOfDay = (error: string) => z.string({ error }).trim().refine(isTimeOfDay, { error });

const eventFields = {
  title: z
    .string({ error: "Give the event a title." })
    .trim()
    .min(L.titleMin, { error: `Use at least ${L.titleMin} characters for the title.` })
    .max(L.title, { error: `Keep the title within ${L.title} characters.` }),
  summary: text(L.summary, "summary"),
  description: text(L.description, "description"),
  kind: z.enum(EVENT_KINDS, { error: "Choose what kind of event it is." }),
  emoji: z.enum(EVENT_EMOJIS, { error: "Pick an emoji from the list." }),
  tone: z.enum(EVENT_TONES, { error: "Pick a color from the list." }),
  audience: z.enum(EVENT_AUDIENCES, { error: "Choose who can see the event." }),
  date: dateKey("Pick a date."),
  startTime: timeOfDay("Choose a start time."),
  endDate: z.preprocess(blankAsUndefined, dateKey("Pick a valid last day.").optional()),
  endTime: timeOfDay("Choose an end time."),
  location: text(L.location, "place"),
  locationPublic: flag,
  onlineUrl: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z
      .string()
      .max(L.url, { error: "That link is too long." })
      .transform((value, ctx) => {
        if (!value) return null;
        const url = safeHttpsUrl(value);
        if (!url) ctx.addIssue({ code: "custom", message: "Use a full link that starts with https://" });
        return url;
      }),
  ),
  capacity: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z
      .number({ error: "Enter a number of spots, or leave it empty." })
      .int({ error: "Enter a whole number of spots." })
      .min(1, { error: "Use at least 1 spot, or leave it empty for no limit." })
      .max(L.capacity, { error: `Use at most ${L.capacity} spots, or leave it empty for no limit.` })
      .nullable(),
  ),
  waitlist: flag,
  closesDate: z.preprocess(blankAsUndefined, dateKey("Pick a valid closing date.").optional()),
  closesTime: z.preprocess(blankAsUndefined, timeOfDay("Choose a valid closing time.").optional()),
  familyNote: text(L.familyNote, "note for families"),
};

type RawSchedule = { date: string; startTime: string; endDate?: string; endTime: string; closesDate?: string; closesTime?: string };

function checkSchedule(value: RawSchedule, ctx: z.RefinementCtx) {
  const endDate = value.endDate ?? value.date;
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  const days = daysBetween(value.date, endDate);
  if (days < 0) return issue("endDate", "The last day can't be before the first day.");
  if (days >= L.maxDays) return issue("endDate", `Events can last up to ${L.maxDays} days.`);
  const schedule = scheduleInstants({ ...value, endDate, closesDate: value.closesDate ?? "", closesTime: value.closesTime ?? "" });
  if (schedule.endsAt <= schedule.startsAt) return issue("endTime", "End the event after it starts.");
  if (value.closesDate && !value.closesTime) return issue("closesTime", "Add a time, too.");
  if (value.closesTime && !value.closesDate) return issue("closesDate", "Add a date, too.");
  if (schedule.registrationClosesAt && schedule.registrationClosesAt > schedule.startsAt) {
    issue("closesDate", "Sign-ups can't close after the event starts.");
  }
}

/** Fill in the last day and turn the schedule into instants; the place is only public when there is one. */
function toEventInput<T extends RawSchedule & { audience: string; location: string; locationPublic: boolean }>(value: T) {
  const { date, startTime, endDate, endTime, closesDate, closesTime, ...rest } = value;
  return {
    ...rest,
    locationPublic: rest.audience === "public" && rest.locationPublic && rest.location !== "",
    date,
    ...scheduleInstants({ date, startTime, endDate: endDate ?? date, endTime, closesDate: closesDate ?? "", closesTime: closesTime ?? "" }),
  };
}

/** The event form as the browser holds it: text and checkboxes. */
export type EventFormValues = ScheduleFields & {
  title: string;
  summary: string;
  description: string;
  kind: EventKind;
  emoji: string;
  tone: Tone;
  audience: EventAudience;
  location: string;
  locationPublic: boolean;
  onlineUrl: string;
  /** Empty for no limit. */
  capacity: string;
  waitlist: boolean;
  familyNote: string;
};

type StoredEvent = Omit<EventFormValues, keyof ScheduleFields | "onlineUrl" | "capacity"> &
  EventTimes & { registrationClosesAt: Date | null; onlineUrl: string | null; capacity: number | null };

/** A saved event → form values. */
export function eventFormValues(event: StoredEvent): EventFormValues {
  return {
    title: event.title,
    summary: event.summary,
    description: event.description,
    kind: event.kind,
    emoji: event.emoji,
    tone: event.tone,
    audience: event.audience,
    location: event.location,
    locationPublic: event.locationPublic,
    onlineUrl: event.onlineUrl ?? "",
    capacity: event.capacity === null ? "" : String(event.capacity),
    waitlist: event.waitlist,
    familyNote: event.familyNote,
    ...scheduleFields(event),
  };
}

/** A new event: nothing assumed except a one-hour slot after school, members only, and a waitlist once it's full. */
export function newEventValues(idea?: { title: string; details: string } | null): EventFormValues {
  return {
    title: idea?.title ?? "",
    summary: "",
    description: idea?.details ?? "",
    kind: "workshop",
    emoji: EVENT_KIND_META.workshop.emoji,
    tone: EVENT_KIND_META.workshop.tone,
    audience: "members",
    location: "",
    locationPublic: false,
    onlineUrl: "",
    capacity: "",
    waitlist: true,
    familyNote: "",
    date: "",
    startTime: "16:00",
    endDate: "",
    endTime: "17:00",
    closesDate: "",
    closesTime: "",
  };
}

export const createEventSchema = z
  .object({ ...eventFields, ideaId: z.preprocess(blankAsUndefined, ideaId.optional()) })
  .superRefine(checkSchedule)
  .transform(toEventInput);
export const updateEventSchema = z.object({ ...eventFields, eventId, version }).superRefine(checkSchedule).transform(toEventInput);

/** Staff can add recent events for the record and plan about a year ahead. Returns a message when out of range. */
export function dateRangeProblem(date: string, now: Date): string | null {
  const offset = daysBetween(clubDayKey(now), date);
  if (offset < -L.pastDays) return `Events can be added up to ${L.pastDays} days back.`;
  if (offset > L.futureDays) return "Pick a date within the next year.";
  return null;
}

// ---------------------------------------------------------------------------------------------
// Staff actions
// ---------------------------------------------------------------------------------------------

export const eventRefSchema = z.object({ eventId });
/** Publishing and restoring name the version on screen, so nobody puts text online that they haven't read. */
export const publishSchema = z.object({ eventId, version, notify: flag.default(false) });
export const restoreSchema = z.object({ eventId, version });
export const cancelEventSchema = z.object({
  eventId,
  reason: z
    .string({ error: "Tell members why the event is cancelled." })
    .trim()
    .min(L.reasonMin, { error: "Tell members why the event is cancelled." })
    .max(L.reason, { error: `Keep the reason within ${L.reason} characters.` }),
});
export const recapSchema = z.object({ eventId, version, recap: text(L.recap, "recap") });
export const giveSpotSchema = z.object({ eventId, registrationId, addSpot: flag.default(false) });
export const registrationRefSchema = z.object({ eventId, registrationId });

export const roleSchema = z.object({
  eventId,
  roleId: z.preprocess(blankAsUndefined, roleId.optional()),
  title: z
    .string({ error: "Name the role." })
    .trim()
    .min(L.roleTitleMin, { error: "Name the role." })
    .max(L.roleTitle, { error: `Keep the name within ${L.roleTitle} characters.` }),
  description: text(L.roleDescription, "description"),
  slots: z.coerce
    .number({ error: "Enter how many people you need." })
    .int({ error: "Enter a whole number." })
    .min(1, { error: "A role needs at least 1 person." })
    .max(L.roleSlots, { error: `Use at most ${L.roleSlots} people.` }),
});
export const roleRefSchema = z.object({ eventId, roleId });
export const roleMemberSchema = z.object({ eventId, roleId, userId });

export const openCheckInSchema = z.object({
  eventId,
  minutes: z.coerce
    .number({ error: "Choose how long check-in stays open." })
    .refine((value): value is CheckInDuration => (CHECK_IN_DURATIONS as readonly number[]).includes(value), {
      error: "Choose 15, 30, or 60 minutes.",
    }),
});
export const attendanceSchema = z.object({ eventId, userId, present: z.boolean({ error: "Choose present or absent." }) });

export const ideaOutcomeSchema = z.object({
  ideaId,
  outcome: z.enum(["open", "declined"], { error: "Choose an answer." }),
  note: text(L.ideaNote, "note"),
});
export const ideaModerationSchema = z.object({ ideaId, status: z.enum(CONTENT_STATUSES), version: z.string().max(100).optional() });

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export const helpingSchema = z.object({ eventId, roleId, helping: z.boolean() });

const codeHelp = (issue: { input?: unknown }) => shortCodeHelp(issue.input, "the screen");
export const checkInSchema = z.object({
  code: z
    .string({ error: codeHelp })
    .transform((value) => normalizeShortCode(value))
    .pipe(z.string().regex(SHORT_CODE_PATTERN, { error: codeHelp })),
});

const ideaFields = {
  title: z
    .string({ error: "Name your idea." })
    .trim()
    .min(L.ideaTitleMin, { error: `Use at least ${L.ideaTitleMin} characters.` })
    .max(L.ideaTitle, { error: `Keep the title within ${L.ideaTitle} characters.` }),
  details: text(L.ideaDetails, "details"),
};
export const createIdeaSchema = z.object(ideaFields);
export const updateIdeaSchema = z.object({ ...ideaFields, ideaId });
export const ideaRefSchema = z.object({ ideaId });
export const voteSchema = z.object({ ideaId, voted: z.boolean() });
