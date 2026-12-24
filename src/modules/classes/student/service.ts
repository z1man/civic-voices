/**
 * Pure student-side class logic (client-safe, unit tested): links, to-do order, lateness and take-back rules,
 * attendance totals, and the moments a page with a live session has to refresh. The rules both sides share are
 * in `../service.ts`.
 */
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { startsLabel } from "@/lib/dates";
import { safeHttpsUrl } from "@/lib/text";
import { formatClub } from "@/lib/time";
import {
  CLASS_LIMITS,
  ROOM_OPENS_MINUTES,
  type AssignmentStatus,
  type AttendanceStatus,
  type ClassStatus,
  type SessionStatus,
  type SubmissionStatus,
} from "../constants";
import { formatScore, isPastDue, needsWork, sessionPhase, submissionGate, workState, type Gate, type WorkState } from "../service";

// ---------------------------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------------------------

export const classHref = (classId: string) => `/classes/${classId}`;
export const sessionHref = (classId: string, sessionId: string) => `${classHref(classId)}/sessions/${sessionId}`;
export const assignmentHref = (classId: string, assignmentId: string) => `${classHref(classId)}/assignments/${assignmentId}`;
export const materialHref = (classId: string, materialId: string) => `${classHref(classId)}/materials/${materialId}`;
/** The teacher console for a class, and the page where one student's work is graded. */
export const manageHref = (classId: string) => `/admin/classes/${classId}`;
export const gradeHref = (classId: string, assignmentId: string, userId: string) =>
  `${manageHref(classId)}/assignments/${assignmentId}/grade/${userId}`;

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

type TimedSession = { status: SessionStatus; startsAt: Date; endsAt: Date };

export function roomOpensAt(session: Pick<TimedSession, "startsAt">): Date {
  return new Date(session.startsAt.getTime() - ROOM_OPENS_MINUTES * 60_000);
}

/** "Live now" · "Starting soon" · "Today at 4:30 PM" · "In 6 days" · "Ended" · "Cancelled" */
export function phaseLabel(session: TimedSession, now: Date = new Date()): string {
  const phase = sessionPhase(session, now);
  if (phase === "cancelled") return "Cancelled";
  if (phase === "live") return "Live now";
  if (phase === "soon") return "Starting soon";
  return startsLabel(session.startsAt, session.endsAt, now);
}

/** The next moment one of these sessions changes: its room opens, it starts, or it ends. Null when none will. */
export function nextRefreshAt(sessions: readonly TimedSession[], now: Date = new Date()): Date | null {
  const moments = sessions
    .filter((session) => session.status === "scheduled")
    .flatMap((session) => [roomOpensAt(session), session.startsAt, session.endsAt])
    .map((moment) => moment.getTime())
    .filter((time) => time > now.getTime());
  return moments.length ? new Date(Math.min(...moments)) : null;
}

// ---------------------------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------------------------

type Rules = { status: AssignmentStatus; dueAt: Date | null; allowLate: boolean; allowResubmit: boolean };
type Submission = { status: SubmissionStatus; late: boolean; attempt: number; returnedAt: Date | null };

/** Something the student can still act on. Missing work that can't be turned in anymore isn't a to-do. */
export function isTodo(assignment: Rules, submission: Submission | null, now: Date = new Date()): boolean {
  return needsWork(workState(assignment, submission, now)) && submissionGate(assignment, submission, now).ok;
}

/**
 * Would turning in right now count as late? Once a teacher has returned the work, a revision keeps the original
 * answer: students are invited to revise after the due date, and that shouldn't mark on-time work late.
 */
export function countsAsLate(assignment: Pick<Rules, "dueAt">, submission: Submission | null, now: Date = new Date()): boolean {
  return submission?.returnedAt ? submission.late : isPastDue(assignment, now);
}

/** May the student take turned-in work back? Not when it couldn't be turned in again, or when a grade would get lost. */
export function takeBackGate(assignment: Rules, submission: (Submission & { gradedAt: Date | null }) | null, now: Date = new Date()): Gate {
  if (submission?.status === "returned") return { ok: false, reason: "Your teacher already returned this work." };
  if (submission?.status !== "submitted") return { ok: false, reason: "This work isn't turned in." };
  if (assignment.status !== "published") return { ok: false, reason: "This assignment is closed, so your work stays turned in." };
  if (isPastDue(assignment, now) && !assignment.allowLate && !submission.returnedAt) {
    return { ok: false, reason: "The due date has passed and late work isn't accepted, so your work stays turned in." };
  }
  if (submission.returnedAt && !assignment.allowResubmit) {
    return { ok: false, reason: "This assignment doesn't take revisions anymore, so your work stays turned in." };
  }
  // A new private grade has replaced the returned one, so there is nothing left to go back to.
  if (submission.returnedAt && submission.gradedAt && submission.gradedAt > submission.returnedAt) {
    return { ok: false, reason: "Your teacher is already grading this version, so it stays turned in." };
  }
  return { ok: true };
}

/** Where taken-back work goes. A revision goes back to "returned", with the score and feedback the student already had. */
export function takeBackStatus(submission: { returnedAt: Date | null }): "draft" | "returned" {
  return submission.returnedAt ? "returned" : "draft";
}

/**
 * Returned work whose text changed afterwards: a revision that hasn't been turned in yet. Returning work sets all three
 * times to the same moment. The teacher console has the same rule and hides the text while it is true.
 */
export function isRevising(submission: { status: SubmissionStatus; returnedAt: Date | null; gradedAt: Date | null; updatedAt: Date }): boolean {
  if (submission.status !== "returned" || !submission.returnedAt) return false;
  return submission.updatedAt.getTime() > Math.max(submission.returnedAt.getTime(), submission.gradedAt?.getTime() ?? 0);
}

/** Heads the student's own work where it can only be read: when it was turned in, or that it never was. */
export function workHeading(work: { status: SubmissionStatus | null; submittedAt: Date | null; revising: boolean }): string {
  if (work.revising) return "Unfinished revision (not turned in)";
  if (work.status === "draft" || !work.submittedAt) return "Your draft (not turned in)";
  return `Turned in ${formatClub(work.submittedAt, "EEE, MMM d")} at ${formatClub(work.submittedAt, "h:mm a")}`;
}

/**
 * Identifies one state of the text. The browser works it out too, so it recognizes its own save when the answer got lost.
 * It only tells one student's own texts apart, so it doesn't need to be a secure hash.
 */
export function workVersion(work: { body: string; linkUrl: string | null }): string {
  const text = JSON.stringify([work.body, work.linkUrl]);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [text.length, a >>> 0, b >>> 0].map((part) => part.toString(36)).join("-");
}

/** How many versions an edit may name, see `workSchema`. */
export const BASED_ON_LIMIT = 50;

/** A pasted link to the work: "" → null, a normalized https address, or undefined when it can't be used. */
export function readWorkLink(input: string): string | null | undefined {
  if (!input.trim()) return null;
  const url = safeHttpsUrl(input);
  return url && url.length <= CLASS_LIMITS.url ? url : undefined;
}

/** What came back with returned work: "8.5 / 10", or feedback without a score. */
export function resultLabel(score: number | null, points: number | null): string {
  return score === null || points === null ? "Feedback only" : formatScore(score, points);
}

/** Why this account can't turn in work in this class at all, whatever the assignment. Null when it can. */
export function workNotice(
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  klass: { status: ClassStatus },
): { title: string; body: string } | null {
  if (klass.status !== "active") {
    return { title: "This class has ended", body: "Nothing new can be turned in, but your work, feedback, and materials stay here." };
  }
  if (can(viewer, "content.post")) return null;
  if (viewer.consentStatus === "pending") {
    return {
      title: "You can't turn in work yet",
      body: `Because you're under 13, ${CLUB.advisor.name} needs a parent's permission first. Until then you can read everything here and join every session.`,
    };
  }
  return { title: "Your account can't turn in work", body: "You can still read everything here. If that seems wrong, talk to the club advisor." };
}

// ---------------------------------------------------------------------------------------------
// To-do order
// ---------------------------------------------------------------------------------------------

type Sortable = { state: WorkState; dueAt: Date | null; title: string };

/** Missing work first, then by due date; work without a due date comes last. */
export function compareTodos(a: Sortable, b: Sortable): number {
  return (
    Number(b.state === "missing") - Number(a.state === "missing") ||
    (a.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
    a.title.localeCompare(b.title)
  );
}

// ---------------------------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------------------------

export type AttendanceTotals = {
  /** Present or late. */
  attended: number;
  /** Sessions that count: everything marked except excused ones. */
  expected: number;
  excused: number;
};

export function attendanceTotals(records: readonly AttendanceStatus[]): AttendanceTotals {
  const excused = records.filter((status) => status === "excused").length;
  return {
    attended: records.filter((status) => status === "present" || status === "late").length,
    expected: records.length - excused,
    excused,
  };
}
