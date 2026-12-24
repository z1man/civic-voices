import { sql } from "drizzle-orm";
import { boolean, check, index, integer, numeric, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { Tone } from "../../lib/tones";
import { learnCourses } from "../learn/schema";
import type {
  AssignmentKind,
  AssignmentStatus,
  AttendanceStatus,
  ClassMemberRole,
  ClassStatus,
  EnrollmentMode,
  MaterialKind,
  SessionStatus,
  SubmissionStatus,
} from "./constants";

/*
 * Classes tables. Relative imports only (drizzle-kit loads this file outside Next.js); re-exported from
 * src/db/schema/index.ts. A class outlives staff accounts, so `created_by`, `marked_by`, `graded_by` and
 * `author_id` drop the link on account deletion, while a student's own work and records go with their account.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();
const at = (name: string) => timestamp(name, { withTimezone: true });

export const classesClasses = pgTable(
  "classes_classes",
  {
    id: id(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    /** Markdown. Shown to anyone who may join, so keep members-only details out of it. */
    description: text("description").notNull().default(""),
    emoji: text("emoji").notNull().default("school"),
    tone: text("tone").$type<Tone>().notNull().default("grape"),
    status: text("status").$type<ClassStatus>().notNull().default("draft"),
    enrollment: text("enrollment").$type<EnrollmentMode>().notNull().default("code"),
    /** 6 characters from `shortCode()`; members of the class and teachers only. */
    joinCode: text("join_code").notNull(),
    /** Maximum number of students (null = no limit). */
    capacity: integer("capacity"),
    /** Plain text, e.g. "Wednesdays, 4:30–5:30 PM". */
    scheduleNote: text("schedule_note").notNull().default(""),
    /** Usual room. Members of the class only. */
    location: text("location").notNull().default(""),
    /** Usual online room (https, a school-approved tool). Members of the class only. */
    onlineUrl: text("online_url"),
    /** The self-paced course this class follows, if any. */
    courseId: text("course_id").references(() => learnCourses.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("classes_classes_join_code_unique").on(t.joinCode),
    index("classes_classes_status_idx").on(t.status),
    index("classes_classes_course_idx").on(t.courseId),
    check("classes_classes_status_check", sql`${t.status} in ('draft', 'active', 'archived')`),
    check("classes_classes_enrollment_check", sql`${t.enrollment} in ('open', 'code', 'closed')`),
    check("classes_classes_capacity_check", sql`${t.capacity} is null or ${t.capacity} > 0`),
  ],
);

/** Teachers and students. Leaving deletes the row; work and attendance stay and come back on rejoining. */
export const classesMembers = pgTable(
  "classes_members",
  {
    id: id(),
    classId: text("class_id")
      .notNull()
      .references(() => classesClasses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<ClassMemberRole>().notNull(),
    joinedAt: at("joined_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("classes_members_class_user_unique").on(t.classId, t.userId),
    index("classes_members_user_idx").on(t.userId),
    check("classes_members_role_check", sql`${t.role} in ('teacher', 'student')`),
  ],
);

export const classesSessions = pgTable(
  "classes_sessions",
  {
    id: id(),
    classId: text("class_id")
      .notNull()
      .references(() => classesClasses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: at("starts_at").notNull(),
    endsAt: at("ends_at").notNull(),
    /** Overrides the class's usual room / online room when set. */
    location: text("location").notNull().default(""),
    onlineUrl: text("online_url"),
    /** Markdown: the plan for the session (members see it as soon as the session exists). */
    plan: text("plan").notNull().default(""),
    /** Markdown: what happened, for anyone who missed it. */
    recap: text("recap").notNull().default(""),
    status: text("status").$type<SessionStatus>().notNull().default("scheduled"),
    cancelReason: text("cancel_reason"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("classes_sessions_class_starts_idx").on(t.classId, t.startsAt),
    index("classes_sessions_starts_idx").on(t.startsAt),
    check("classes_sessions_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check("classes_sessions_status_check", sql`${t.status} in ('scheduled', 'cancelled')`),
  ],
);

/** One record per student per session. Private to the student and the class's teachers. */
export const classesAttendance = pgTable(
  "classes_attendance",
  {
    id: id(),
    sessionId: text("session_id")
      .notNull()
      .references(() => classesSessions.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<AttendanceStatus>().notNull(),
    markedBy: text("marked_by").references(() => user.id, { onDelete: "set null" }),
    markedAt: at("marked_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("classes_attendance_session_user_unique").on(t.sessionId, t.userId),
    index("classes_attendance_user_idx").on(t.userId),
    check("classes_attendance_status_check", sql`${t.status} in ('present', 'late', 'excused', 'absent')`),
  ],
);

export const classesMaterials = pgTable(
  "classes_materials",
  {
    id: id(),
    classId: text("class_id")
      .notNull()
      .references(() => classesClasses.id, { onDelete: "cascade" }),
    /** Null = a material for the whole class. */
    sessionId: text("session_id").references(() => classesSessions.id, { onDelete: "set null" }),
    kind: text("kind").$type<MaterialKind>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** External https address (kind "link"). */
    url: text("url"),
    /** In-app path (kinds "course", "lesson", "quiz", "resource"). */
    href: text("href"),
    /** Markdown handout (kind "page"). */
    body: text("body").notNull().default(""),
    position: integer("position").notNull().default(0),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("classes_materials_class_position_idx").on(t.classId, t.position),
    index("classes_materials_session_idx").on(t.sessionId),
    check("classes_materials_kind_check", sql`${t.kind} in ('page', 'link', 'course', 'lesson', 'quiz', 'resource')`),
    check(
      "classes_materials_target_check",
      sql`case ${t.kind} when 'page' then ${t.url} is null and ${t.href} is null when 'link' then ${t.url} is not null and ${t.href} is null else ${t.href} is not null and ${t.url} is null end`,
    ),
  ],
);

export const classesAssignments = pgTable(
  "classes_assignments",
  {
    id: id(),
    classId: text("class_id")
      .notNull()
      .references(() => classesClasses.id, { onDelete: "cascade" }),
    sessionId: text("session_id").references(() => classesSessions.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    /** Markdown. */
    instructions: text("instructions").notNull().default(""),
    kind: text("kind").$type<AssignmentKind>().notNull().default("writing"),
    /** Maximum score (null = feedback only, no score). */
    points: integer("points"),
    dueAt: at("due_at"),
    /** Accept work after the due date (marked late). */
    allowLate: boolean("allow_late").notNull().default(true),
    /** Let students revise and turn in again after the work was returned. */
    allowResubmit: boolean("allow_resubmit").notNull().default(true),
    status: text("status").$type<AssignmentStatus>().notNull().default("draft"),
    publishedAt: at("published_at"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("classes_assignments_class_due_idx").on(t.classId, t.dueAt),
    index("classes_assignments_due_idx").on(t.dueAt),
    index("classes_assignments_session_idx").on(t.sessionId),
    check("classes_assignments_kind_check", sql`${t.kind} in ('writing', 'speech', 'reading', 'project', 'reflection')`),
    check("classes_assignments_status_check", sql`${t.status} in ('draft', 'published', 'closed')`),
    check("classes_assignments_points_check", sql`${t.points} is null or (${t.points} > 0 and ${t.points} <= 1000)`),
  ],
);

/**
 * One row per student per assignment. Private to the student and the class's teachers. The student only sees
 * `score` and `feedback` once `status` is "returned"; `attempt` counts how often it was turned in, and grading
 * carries the attempt it read so a resubmission in between is never graded unseen.
 */
export const classesSubmissions = pgTable(
  "classes_submissions",
  {
    id: id(),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => classesAssignments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Markdown. */
    body: text("body").notNull().default(""),
    /** Optional https link to the work (a school document, a slide deck). */
    linkUrl: text("link_url"),
    /** Word/personal-info filter hits, shown to the teacher. */
    flags: text("flags").array().notNull().default([]),
    status: text("status").$type<SubmissionStatus>().notNull().default("draft"),
    attempt: integer("attempt").notNull().default(0),
    submittedAt: at("submitted_at"),
    late: boolean("late").notNull().default(false),
    score: numeric("score", { precision: 6, scale: 2, mode: "number" }),
    /** Markdown. */
    feedback: text("feedback").notNull().default(""),
    gradedBy: text("graded_by").references(() => user.id, { onDelete: "set null" }),
    gradedAt: at("graded_at"),
    returnedAt: at("returned_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("classes_submissions_assignment_user_unique").on(t.assignmentId, t.userId),
    index("classes_submissions_user_status_idx").on(t.userId, t.status),
    index("classes_submissions_assignment_status_idx").on(t.assignmentId, t.status),
    check("classes_submissions_status_check", sql`${t.status} in ('draft', 'submitted', 'returned')`),
    check("classes_submissions_score_check", sql`${t.score} is null or ${t.score} >= 0`),
    check("classes_submissions_submitted_check", sql`${t.status} = 'draft' or ${t.submittedAt} is not null`),
  ],
);

/** Teacher posts at the top of the class page ("Class updates"). Students read; questions go to Q&A. */
export const classesUpdates = pgTable(
  "classes_updates",
  {
    id: id(),
    classId: text("class_id")
      .notNull()
      .references(() => classesClasses.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    /** Markdown. */
    body: text("body").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    editedAt: at("edited_at"),
    createdAt: createdAt(),
  },
  (t) => [index("classes_updates_class_created_idx").on(t.classId, t.createdAt)],
);
