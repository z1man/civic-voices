/**
 * Pure logic of the teacher console (client-safe, unit tested): weekly series, attendance windows and rates,
 * where a student's work stands for the person grading it, and the gradebook cells.
 */
import { addDays } from "@/lib/dates";
import type { Tone } from "@/lib/tones";
import type { AssignmentStatus, AttendanceStatus, ClassStatus, SessionStatus, SubmissionStatus } from "../constants";
import { workState, WORK_STATE_META, type WorkState } from "../service";
import { ATTENDANCE_OPENS_MINUTES, CLASS_VIEWS, SESSION_VIEWS, type SessionView } from "./constants";

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

export function parseClassView(value: unknown): ClassStatus {
  return CLASS_VIEWS.find((view) => view === first(value)) ?? "active";
}

export function parseSessionView(value: unknown): SessionView {
  return SESSION_VIEWS.find((view) => view === first(value)) ?? "upcoming";
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

/** The date keys of a weekly series, starting with `firstDate`. */
export function seriesDates(firstDate: string, weeks: number): string[] {
  return Array.from({ length: Math.max(1, weeks) }, (_, index) => addDays(firstDate, index * 7));
}

/**
 * Titles for new sessions. A numbered series carries on from the highest number the class already uses:
 * "Workshop 1", "Workshop 2" exist → the next two are "Workshop 3" and "Workshop 4".
 */
export function sessionTitles(title: string, count: number, numbered: boolean, existing: readonly string[] = []): string[] {
  if (!numbered || count < 2) return Array.from({ length: count }, () => title);
  const prefix = `${title.toLowerCase()} `;
  const used = existing
    .filter((name) => name.toLowerCase().startsWith(prefix))
    .map((name) => name.slice(prefix.length))
    .filter((rest) => /^\d{1,4}$/.test(rest))
    .map(Number);
  const start = Math.max(0, ...used);
  return Array.from({ length: count }, (_, index) => `${title} ${start + index + 1}`);
}

type Timed = { status: SessionStatus; startsAt: Date };

export function attendanceOpensAt(session: Pick<Timed, "startsAt">): Date {
  return new Date(session.startsAt.getTime() - ATTENDANCE_OPENS_MINUTES * 60_000);
}

/** Attendance can be taken from 30 minutes before the start, and corrected any time after (never when cancelled). */
export function canTakeAttendance(session: Timed, now: Date = new Date()): boolean {
  return session.status === "scheduled" && now.getTime() >= attendanceOpensAt(session).getTime();
}

/** The next moment a session changes for its teacher: attendance opens, it starts, or it ends. Null when none will. */
export function staffRefreshAt(session: Timed & { endsAt: Date }, now: Date = new Date()): Date | null {
  if (session.status !== "scheduled") return null;
  return [attendanceOpensAt(session), session.startsAt, session.endsAt].find((moment) => moment.getTime() > now.getTime()) ?? null;
}

export type AttendanceCounts = Record<AttendanceStatus, number>;

export const NO_ATTENDANCE: AttendanceCounts = { present: 0, late: 0, excused: 0, absent: 0 };

/** Sessions attended out of the ones that count (excused ones don't). */
export function attendedOf(counts: AttendanceCounts): { attended: number; of: number; percent: number | null } {
  const attended = counts.present + counts.late;
  const of = attended + counts.absent;
  return { attended, of, percent: of === 0 ? null : Math.round((attended / of) * 100) };
}

// ---------------------------------------------------------------------------------------------
// Work, seen by the teacher
// ---------------------------------------------------------------------------------------------

type AssignmentRules = { status: AssignmentStatus; dueAt: Date | null; allowLate: boolean; allowResubmit: boolean };
type StaffSubmission = {
  status: SubmissionStatus;
  late: boolean;
  attempt: number;
  submittedAt: Date | null;
  gradedAt: Date | null;
};

/** The student's state, plus `graded`: a teacher saved a grade for this version but hasn't returned it. */
export type StaffWorkState = WorkState | "graded" | "taken_back";

export const STAFF_WORK_META: Record<StaffWorkState, { label: string; tone: Tone }> = {
  ...WORK_STATE_META,
  todo: { label: "Not started", tone: "ink" },
  draft: { label: "Started", tone: "sky" },
  closed: { label: "Nothing turned in", tone: "ink" },
  graded: { label: "Graded, not returned", tone: "sky" },
  taken_back: { label: "Taken back", tone: "sky" },
};

/** True when the saved grade belongs to the version that is turned in now, not to an earlier one. */
export function isGradeCurrent(submission: Pick<StaffSubmission, "submittedAt" | "gradedAt">): boolean {
  return !!submission.gradedAt && (!submission.submittedAt || submission.gradedAt.getTime() >= submission.submittedAt.getTime());
}

export function staffWorkState(assignment: AssignmentRules, submission: StaffSubmission | null | undefined, now: Date = new Date()): StaffWorkState {
  if (submission?.status === "submitted" && isGradeCurrent(submission)) return "graded";
  // Also after the due date or once the assignment is closed: "Nothing turned in" would be wrong.
  if (submission?.status === "draft" && submission.attempt > 0) return "taken_back";
  return workState(assignment, submission, now);
}

/** Past due and not in, whether it was never started or taken back: the same rule as on the student's own pages. */
export function isMissing(assignment: AssignmentRules, submission: StaffSubmission | null | undefined, now: Date = new Date()): boolean {
  return workState(assignment, submission, now) === "missing";
}

/**
 * Returned work the student has been changing since. There is one text per submission, so what is stored now is an
 * unfinished revision: it belongs to the student alone until they turn it in again. The writes that return work set
 * all three times to the same moment.
 */
export function isRevising(submission: { status: SubmissionStatus; returnedAt: Date | null; gradedAt: Date | null; updatedAt: Date }): boolean {
  if (submission.status !== "returned" || !submission.returnedAt) return false;
  return submission.updatedAt.getTime() > Math.max(submission.returnedAt.getTime(), submission.gradedAt?.getTime() ?? 0);
}

/** Turned in and waiting for the teacher (graded but unreturned work still waits). */
export function isWaiting(submission: Pick<StaffSubmission, "status"> | null | undefined): boolean {
  return submission?.status === "submitted";
}

export type WorkCounts = {
  /** Handed in at least once and not taken back: waiting + returned. */
  turnedIn: number;
  waiting: number;
  returned: number;
  missing: number;
};

export function countWork(assignment: AssignmentRules, submissions: readonly (StaffSubmission | null | undefined)[], now: Date = new Date()): WorkCounts {
  const counts: WorkCounts = { turnedIn: 0, waiting: 0, returned: 0, missing: 0 };
  for (const submission of submissions) {
    const state = workState(assignment, submission, now);
    if (state === "returned") counts.returned++;
    else if (state === "turned_in" || state === "late") counts.waiting++;
    else if (state === "missing") counts.missing++;
  }
  counts.turnedIn = counts.waiting + counts.returned;
  return counts;
}

/** The people before and after `current` who have something to look at, in list order. */
export function neighbours<T extends { userId: string; hasWork: boolean }>(queue: readonly T[], current: string): { previous: T | null; next: T | null } {
  const index = queue.findIndex((entry) => entry.userId === current);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: queue.slice(0, index).findLast((entry) => entry.hasWork) ?? null,
    next: queue.slice(index + 1).find((entry) => entry.hasWork) ?? null,
  };
}

/** The next person whose work is waiting, starting after `current` and wrapping around. */
export function nextWaiting<T extends { userId: string; waiting: boolean }>(queue: readonly T[], current: string): T | null {
  const index = queue.findIndex((entry) => entry.userId === current);
  return [...queue.slice(index + 1), ...queue.slice(0, Math.max(0, index))].find((entry) => entry.waiting) ?? null;
}

const trim = (value: number) => String(Math.round(value * 100) / 100);

/** "8.5", for a score in its own column or input. */
export function scoreText(score: number | null): string {
  return score === null ? "" : trim(score);
}
