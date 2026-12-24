import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import type { Tone } from "../../lib/tones";
import type { AttendanceMethod, EventAudience, EventKind, EventStatus, IdeaOutcome, RegistrationStatus } from "./constants";

/*
 * Events tables. Relative imports only (drizzle-kit loads this file outside Next.js); re-exported from
 * src/db/schema/index.ts. Club records outlive staff accounts, so `created_by`, `edited_by`, `marked_by` and
 * `decided_by` drop the link on account deletion, while a member's own sign-ups, helper roles, attendance,
 * ideas and votes are deleted with them.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").defaultNow().notNull();
const updatedAt = () =>
  at("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

export const eventsEvents = pgTable(
  "events_events",
  {
    id: id(),
    /** URL key. Follows the title while the event is a draft, then stays put so shared links keep working. */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** One plain-text sentence for cards, search and link previews. */
    summary: text("summary").notNull().default(""),
    /** Markdown: what to expect. */
    description: text("description").notNull().default(""),
    kind: text("kind").$type<EventKind>().notNull().default("workshop"),
    /** Fluent emoji key. */
    emoji: text("emoji").notNull().default("confetti-ball"),
    tone: text("tone").$type<Tone>().notNull().default("sun"),
    audience: text("audience").$type<EventAudience>().notNull().default("members"),
    status: text("status").$type<EventStatus>().notNull().default("draft"),
    startsAt: at("starts_at").notNull(),
    endsAt: at("ends_at").notNull(),
    /** Where it happens. Members always see it; the public only when `location_public`. */
    location: text("location").notNull().default(""),
    locationPublic: boolean("location_public").notNull().default(false),
    /** Online room (https). Only ever sent to people with a spot, from 15 minutes before the start until the end. */
    onlineUrl: text("online_url"),
    /** Spots (null = no limit). */
    capacity: integer("capacity"),
    /** Take a waitlist once the event is full. */
    waitlist: boolean("waitlist").notNull().default(true),
    /** Sign-ups close then, or at the start when null. */
    registrationClosesAt: at("registration_closes_at"),
    /** Plain text for families, e.g. a permission slip or what to bring. */
    familyNote: text("family_note").notNull().default(""),
    cancelReason: text("cancel_reason"),
    /** Markdown for members, written after the event. */
    recap: text("recap").notNull().default(""),
    /** Current/last check-in code (6 characters, staff only). Valid between the two check-in timestamps. */
    code: text("code"),
    checkInOpenedAt: at("check_in_opened_at"),
    checkInClosesAt: at("check_in_closes_at"),
    /** Set once the reminder went out (one per event); empty again when the event moves to another day. */
    reminderSentAt: at("reminder_sent_at"),
    /** First publication. */
    publishedAt: at("published_at"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
    /** Grows with every edit of the text, time or limits, so two organizers can't overwrite each other. */
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("events_events_slug_unique").on(t.slug),
    index("events_events_status_starts_idx").on(t.status, t.startsAt),
    index("events_events_code_idx").on(t.code),
    check(
      "events_events_kind_check",
      sql`${t.kind} in ('workshop', 'talk', 'competition', 'service', 'social', 'field_trip', 'showcase', 'other')`,
    ),
    check("events_events_status_check", sql`${t.status} in ('draft', 'published', 'cancelled')`),
    check("events_events_audience_check", sql`${t.audience} in ('members', 'public')`),
    check("events_events_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check("events_events_closes_check", sql`${t.registrationClosesAt} is null or ${t.registrationClosesAt} <= ${t.startsAt}`),
    check("events_events_capacity_check", sql`${t.capacity} is null or ${t.capacity} > 0`),
    check("events_events_check_in_check", sql`(${t.checkInOpenedAt} is null) = (${t.checkInClosesAt} is null)`),
  ],
);

/**
 * One row per person per event. `created_at` is the place in line: signing up again after cancelling starts
 * at the back. Private to the person and staff (others only see counts).
 */
export const eventsRegistrations = pgTable(
  "events_registrations",
  {
    id: id(),
    eventId: text("event_id")
      .notNull()
      .references(() => eventsEvents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<RegistrationStatus>().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("events_registrations_event_user_unique").on(t.eventId, t.userId),
    index("events_registrations_event_line_idx").on(t.eventId, t.status, t.createdAt),
    index("events_registrations_user_idx").on(t.userId),
    check("events_registrations_status_check", sql`${t.status} in ('registered', 'waitlisted', 'cancelled')`),
  ],
);

/** A job helpers can take on, e.g. "Welcome desk" with two slots. */
export const eventsRoles = pgTable(
  "events_roles",
  {
    id: id(),
    eventId: text("event_id")
      .notNull()
      .references(() => eventsEvents.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    slots: integer("slots").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("events_roles_event_idx").on(t.eventId, t.createdAt), check("events_roles_slots_check", sql`${t.slots} > 0`)],
);

export const eventsRoleSignups = pgTable(
  "events_role_signups",
  {
    id: id(),
    roleId: text("role_id")
      .notNull()
      .references(() => eventsRoles.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("events_role_signups_role_user_unique").on(t.roleId, t.userId), index("events_role_signups_user_idx").on(t.userId)],
);

/** One attendance record per person per event (private to the person and staff). */
export const eventsAttendance = pgTable(
  "events_attendance",
  {
    id: id(),
    eventId: text("event_id")
      .notNull()
      .references(() => eventsEvents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    method: text("method").$type<AttendanceMethod>().notNull(),
    checkedInAt: at("checked_in_at").defaultNow().notNull(),
    /** The leader or advisor who marked the person present (method "staff"). */
    markedBy: text("marked_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("events_attendance_event_user_unique").on(t.eventId, t.userId),
    index("events_attendance_user_idx").on(t.userId),
    check("events_attendance_method_check", sql`${t.method} in ('code', 'staff')`),
  ],
);

/** Members' suggestions (user-generated content: moderated like forum posts). */
export const eventsIdeas = pgTable(
  "events_ideas",
  {
    id: id(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Plain text. */
    details: text("details").notNull().default(""),
    status: text("status").$type<ContentStatus>().notNull().default("pending"),
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    outcome: text("outcome").$type<IdeaOutcome>().notNull().default("open"),
    /** The team's answer, shown to members next to the outcome. */
    staffNote: text("staff_note"),
    /** The event this idea became. */
    eventId: text("event_id").references(() => eventsEvents.id, { onDelete: "set null" }),
    decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
    decidedAt: at("decided_at"),
    editedAt: at("edited_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("events_ideas_status_created_idx").on(t.status, t.createdAt),
    index("events_ideas_author_idx").on(t.authorId),
    index("events_ideas_event_idx").on(t.eventId),
    check("events_ideas_status_check", sql`${t.status} in ('pending', 'published', 'hidden', 'rejected')`),
    check("events_ideas_outcome_check", sql`${t.outcome} in ('open', 'planned', 'declined')`),
  ],
);

/** "I'd go to this" (one per person, never on your own idea). Only the count is shown. */
export const eventsIdeaVotes = pgTable(
  "events_idea_votes",
  {
    id: id(),
    ideaId: text("idea_id")
      .notNull()
      .references(() => eventsIdeas.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("events_idea_votes_idea_user_unique").on(t.ideaId, t.userId), index("events_idea_votes_user_idx").on(t.userId)],
);
