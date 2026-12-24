/**
 * Pure class logic shared by the teacher and student sides (client-safe, unit tested): session phases and the
 * online room window, assignment and submission states, scores. No database or request access here.
 */
import { normalizeShortCode, SHORT_CODE_PATTERN } from "@/lib/codes";
import { dueLabel } from "@/lib/dates";
import type { Tone } from "@/lib/tones";
import { ROOM_OPENS_MINUTES, type AssignmentStatus, type ClassStatus, type SessionStatus, type SubmissionStatus } from "./constants";

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

type TimedSession = { status: SessionStatus; startsAt: Date; endsAt: Date };

/** `soon` = the online room is open but the session hasn't started. */
export type SessionPhase = "cancelled" | "upcoming" | "soon" | "live" | "ended";

export function sessionPhase(session: TimedSession, now: Date = new Date()): SessionPhase {
  if (session.status === "cancelled") return "cancelled";
  const ms = now.getTime();
  if (ms >= session.endsAt.getTime()) return "ended";
  if (ms >= session.startsAt.getTime()) return "live";
  return ms >= session.startsAt.getTime() - ROOM_OPENS_MINUTES * 60_000 ? "soon" : "upcoming";
}

/** The online room for a session: its own link, else the class's usual one, else null (in person). */
export function onlineRoom(session: { onlineUrl: string | null }, klass: { onlineUrl: string | null }): string | null {
  return session.onlineUrl || klass.onlineUrl || null;
}

/** "Join class" works from 15 minutes before the start until the end. */
export function isRoomOpen(session: TimedSession, now: Date = new Date()): boolean {
  const phase = sessionPhase(session, now);
  return phase === "soon" || phase === "live";
}

/** The session's own place, else the class's usual one ("" when neither is set). */
export function sessionPlace(session: { location: string }, klass: { location: string }): string {
  return session.location.trim() || klass.location.trim();
}

// ---------------------------------------------------------------------------------------------
// Assignments & submissions (the student's point of view)
// ---------------------------------------------------------------------------------------------

type AssignmentRules = { status: AssignmentStatus; dueAt: Date | null; allowLate: boolean; allowResubmit: boolean };
type SubmissionState = { status: SubmissionStatus; late: boolean; attempt: number };

/** The first moment that is late. The due minute itself still counts: "Due 11:59 PM" takes work until midnight. */
export function dueCutoff(dueAt: Date): Date {
  return new Date(dueAt.getTime() + 60_000);
}

export function isPastDue(assignment: { dueAt: Date | null }, now: Date = new Date()): boolean {
  return !!assignment.dueAt && now.getTime() >= dueCutoff(assignment.dueAt).getTime();
}

/** "Due today at 5:00 PM", and "Was due …" only once work is late: the due minute itself still counts as on time. */
export function dueText(dueAt: Date, now: Date = new Date()): string {
  return dueLabel(dueAt, isPastDue({ dueAt }, now) ? now : new Date(Math.min(now.getTime(), dueAt.getTime())));
}

/**
 * Where a student stands on an assignment:
 * `todo` nothing yet · `draft` started · `missing` past due with nothing turned in · `turned_in` · `late` turned in
 * after the due date · `returned` graded or answered · `closed` it closed before anything was turned in.
 */
export type WorkState = "todo" | "draft" | "missing" | "turned_in" | "late" | "returned" | "closed";

export const WORK_STATE_META: Record<WorkState, { label: string; tone: Tone }> = {
  todo: { label: "To do", tone: "ink" },
  draft: { label: "Draft saved", tone: "sky" },
  missing: { label: "Missing", tone: "coral" },
  turned_in: { label: "Turned in", tone: "leaf" },
  late: { label: "Turned in late", tone: "sun" },
  returned: { label: "Returned", tone: "grape" },
  closed: { label: "Closed", tone: "ink" },
};

export function workState(assignment: AssignmentRules, submission: SubmissionState | null | undefined, now: Date = new Date()): WorkState {
  if (submission?.status === "returned") return "returned";
  if (submission?.status === "submitted") return submission.late ? "late" : "turned_in";
  if (assignment.status === "closed") return "closed";
  if (isPastDue(assignment, now)) return "missing";
  return submission ? "draft" : "todo";
}

/** Still something for the student to do (hub, calendar, "due soon" lists). */
export function needsWork(state: WorkState): boolean {
  return state === "todo" || state === "draft" || state === "missing";
}

export type Gate = { ok: true } | { ok: false; reason: string };

/**
 * May the student edit and turn in right now? Class status and posting permission are checked separately. The due date
 * is for the first version: work the teacher has returned can be revised afterwards, even when late work is off.
 */
export function submissionGate(
  assignment: AssignmentRules,
  submission: (SubmissionState & { returnedAt: Date | null }) | null | undefined,
  now: Date = new Date(),
): Gate {
  if (assignment.status !== "published") return { ok: false, reason: "This assignment is closed, so it can't be turned in anymore." };
  if (submission?.status === "submitted") return { ok: false, reason: "You already turned this in. Take it back first if you want to change it." };
  if (submission?.status === "returned" && !assignment.allowResubmit) {
    return { ok: false, reason: "Your teacher returned this work, and it can't be turned in again." };
  }
  if (isPastDue(assignment, now) && !assignment.allowLate && !submission?.returnedAt) {
    return { ok: false, reason: "The due date has passed, and this assignment doesn't take late work." };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Scores
// ---------------------------------------------------------------------------------------------

const trim = (value: number) => String(Math.round(value * 100) / 100);

/** "8.5 / 10", "No score" (feedback-only assignments), or "Not scored yet". */
export function formatScore(score: number | null, points: number | null): string {
  if (points === null) return "No score";
  return score === null ? "Not scored yet" : `${trim(score)} / ${points}`;
}

/** Whole percent, or null when there is nothing to divide. */
export function scorePercent(score: number | null, points: number | null): number | null {
  if (score === null || !points) return null;
  return Math.round((score / points) * 100);
}

/** Average over returned, scored work, weighted by points (null when there is none). */
export function averagePercent(rows: readonly { score: number | null; points: number | null }[]): number | null {
  const scored = rows.filter((row): row is { score: number; points: number } => row.score !== null && !!row.points);
  const possible = scored.reduce((sum, row) => sum + row.points, 0);
  if (possible === 0) return null;
  return Math.round((scored.reduce((sum, row) => sum + row.score, 0) / possible) * 100);
}

// ---------------------------------------------------------------------------------------------
// Joining
// ---------------------------------------------------------------------------------------------

/** What someone typed or scanned → a class code, or null when it can't be one. */
export function toJoinCode(input: unknown): string | null {
  const code = normalizeShortCode(input);
  return SHORT_CODE_PATTERN.test(code) ? code : null;
}

type Joinable = { status: ClassStatus; capacity: number | null };

/** May another student join (apart from having the right code)? */
export function joinGate(klass: Joinable, studentCount: number): Gate {
  if (klass.status !== "active") return { ok: false, reason: "This class isn't open for new students." };
  if (klass.capacity !== null && studentCount >= klass.capacity) return { ok: false, reason: "This class is full. Ask the teacher if a spot opens up." };
  return { ok: true };
}
