import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, numeric, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { LogStatus, OpportunityCategory, OpportunitySource } from "./constants";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/**
 * Volunteer opportunities: the verified listings from `content/volunteer/opportunities.json`
 * (`source` "content", upserted by the seed) plus listings the advisor adds (`source` "staff").
 * Listings are archived (`active` false), never deleted, so old logs keep their link.
 */
export const volunteerOpportunities = pgTable("volunteer_opportunities", {
  /** Stable kebab-case slug, used in /volunteer/[id]. */
  id: text("id").primaryKey(),
  org: text("org").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").$type<OpportunityCategory>().notNull(),
  /** The requirement as the organization states it (always shown verbatim). */
  ageRequirement: text("age_requirement").notNull(),
  /** Age-filter hints: youngest age allowed at all (null = not posted, 0 = no minimum). */
  minAge: integer("min_age"),
  /** Oldest age for youth programs (null = no maximum). */
  maxAge: integer("max_age"),
  /** Volunteers younger than this need a parent, guardian or other adult along. */
  withAdultUnder: integer("with_adult_under"),
  location: text("location").notNull(),
  url: text("url").notNull(),
  /** "YYYY-MM": when the listing was last checked on the organization's own website. */
  verifiedAt: text("verified_at").notNull(),
  notes: text("notes").notNull().default(""),
  active: boolean("active").notNull().default(true),
  source: text("source").$type<OpportunitySource>().notNull().default("staff"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  /** Last staff change (edit, archive, restore). The content seed never overwrites a listing staff changed. */
  editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("volunteer_opportunities_active_category_idx").on(t.active, t.category),
  check("volunteer_opportunities_category_check", sql`${t.category} in ('environment', 'community', 'education', 'civic', 'arts', 'health')`),
  check("volunteer_opportunities_source_check", sql`${t.source} in ('content', 'staff')`),
  check("volunteer_opportunities_verified_check", sql`${t.verifiedAt} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  check("volunteer_opportunities_ages_check", sql`${t.minAge} is null or ${t.maxAge} is null or ${t.minAge} <= ${t.maxAge}`),
]);

/**
 * Service hours a member logged. Private: only the member and admins (`volunteer.approve`) can read
 * them; the club-wide total is the only aggregate others see (no names).
 */
export const volunteerLogs = pgTable("volunteer_logs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  /** The listing they picked (null when they typed another organization). */
  opportunityId: text("opportunity_id").references(() => volunteerOpportunities.id, { onDelete: "set null" }),
  /** Organization name at the time of logging (copied from the listing, or typed). */
  organization: text("organization").notNull(),
  activity: text("activity").notNull(),
  /** Club-local calendar day of the service. */
  servedOn: date("served_on", { mode: "string" }).notNull(),
  hours: numeric("hours", { precision: 4, scale: 2, mode: "number" }).notNull(),
  reflection: text("reflection").notNull().default(""),
  /** Word / personal-info filter flags, shown to the reviewer only. */
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  status: text("status").$type<LogStatus>().notNull().default("pending"),
  /** Note from the reviewer to the member (required when not approved). */
  reviewNote: text("review_note"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  /** When the XP/coin reward was granted (once per log, never taken back). */
  rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("volunteer_logs_user_served_idx").on(t.userId, t.servedOn),
  index("volunteer_logs_status_created_idx").on(t.status, t.createdAt),
  index("volunteer_logs_opportunity_idx").on(t.opportunityId),
  check("volunteer_logs_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
  check("volunteer_logs_hours_check", sql`${t.hours} >= 0.25 and ${t.hours} <= 12 and mod(${t.hours} * 4, 1) = 0`),
  check("volunteer_logs_review_check", sql`(${t.status} = 'pending') = (${t.reviewedAt} is null)`),
]);
