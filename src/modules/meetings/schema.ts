import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { AttendanceMethod, MeetingKind, MeetingStatus, RsvpResponse } from "./constants";

/*
 * Meetings tables. Relative imports only (drizzle-kit loads this file outside Next.js); re-exported from
 * src/db/schema/index.ts. Club records outlive staff accounts, so `created_by` / `edited_by` / `marked_by`
 * drop the link on account deletion, while a member's own RSVPs and attendance are deleted with them.
 */

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/** One row per club day (`date` is the club-local YYYY-MM-DD and the public URL key). */
export const meetingsMeetings = pgTable(
  "meetings_meetings",
  {
    id: id(),
    date: text("date").notNull(),
    kind: text("kind").$type<MeetingKind>().notNull().default("regular"),
    status: text("status").$type<MeetingStatus>().notNull().default("scheduled"),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    location: text("location").notNull(),
    /** Markdown, members-only. */
    agenda: text("agenda").notNull().default(""),
    /** Markdown, members-only (posted after the meeting). */
    minutes: text("minutes").notNull().default(""),
    cancelReason: text("cancel_reason"),
    /** Current/last check-in code (6 chars). Only valid between the two check-in timestamps. */
    code: text("code"),
    checkInOpenedAt: timestamp("check_in_opened_at", { withTimezone: true }),
    checkInClosesAt: timestamp("check_in_closes_at", { withTimezone: true }),
    /** Set once the "Send reminder" notification went out (one reminder per meeting). */
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    /** Last staff edit. Seeds only reconcile regular meetings staff never touched (`edited_at` is null). */
    editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("meetings_meetings_date_unique").on(t.date),
    index("meetings_meetings_starts_idx").on(t.startsAt),
    index("meetings_meetings_code_idx").on(t.code),
    check("meetings_meetings_date_check", sql`${t.date} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`),
    check("meetings_meetings_kind_check", sql`${t.kind} in ('regular', 'special')`),
    check("meetings_meetings_status_check", sql`${t.status} in ('scheduled', 'cancelled')`),
    check("meetings_meetings_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check("meetings_meetings_check_in_check", sql`(${t.checkInOpenedAt} is null) = (${t.checkInClosesAt} is null)`),
  ],
);

/** A member's RSVP (private to the member and staff; others only see counts). */
export const meetingsRsvps = pgTable(
  "meetings_rsvps",
  {
    id: id(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetingsMeetings.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    response: text("response").$type<RsvpResponse>().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("meetings_rsvps_meeting_user_unique").on(t.meetingId, t.userId),
    index("meetings_rsvps_user_idx").on(t.userId),
    check("meetings_rsvps_response_check", sql`${t.response} in ('going', 'maybe', 'not_going')`),
  ],
);

/** One attendance record per member per meeting (private to the member and staff). */
export const meetingsAttendance = pgTable(
  "meetings_attendance",
  {
    id: id(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetingsMeetings.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    method: text("method").$type<AttendanceMethod>().notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).defaultNow().notNull(),
    /** The leader/advisor who marked the member present (method "staff"). */
    markedBy: text("marked_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("meetings_attendance_meeting_user_unique").on(t.meetingId, t.userId),
    index("meetings_attendance_user_idx").on(t.userId),
    check("meetings_attendance_method_check", sql`${t.method} in ('code', 'staff')`),
  ],
);
