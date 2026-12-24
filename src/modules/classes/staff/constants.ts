/** Limits and views of the teacher console. Client-safe. */
import type { ClassStatus } from "../constants";

export const STAFF_LIMITS = {
  textMin: 3,
  /** Longest session, in hours. */
  sessionHours: 8,
  /** Most weeks in one weekly series. */
  seriesWeeks: 20,
  sessionsPerClass: 200,
  assignmentsPerClass: 200,
  materialsPerClass: 300,
  /**
   * Notices to a whole class within an hour before its teachers have to wait. Leaves room to publish a term's assignments
   * and shift a weekly series in one sitting.
   */
  noticesPerHour: 30,
  /** Called-off sessions have a limit of their own, so earlier notices never keep students in the dark. Two whole series. */
  cancellationsPerHour: 40,
  /** How far back a session can be added (to record one that already happened). */
  pastDays: 200,
  futureDays: 400,
} as const;

/** Teachers can take attendance from this long before a session starts. */
export const ATTENDANCE_OPENS_MINUTES = 30;

/** When a due date has no time of its own. */
export const DEFAULT_DUE_TIME = "23:59";

export const CLASS_VIEWS = ["active", "draft", "archived"] as const satisfies readonly ClassStatus[];

export const SESSION_VIEWS = ["upcoming", "past"] as const;
export type SessionView = (typeof SESSION_VIEWS)[number];

/** `?done=` values that show a toast once after a redirect. */
export const FLASH_MESSAGES = {
  "class-deleted": "Class deleted.",
  "class-left": "You left the class. Its other teachers keep running it.",
  "session-deleted": "Session deleted.",
  "assignment-deleted": "Assignment deleted.",
  "material-deleted": "Material deleted.",
} as const;
export type FlashKey = keyof typeof FLASH_MESSAGES;
