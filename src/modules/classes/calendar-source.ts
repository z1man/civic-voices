import "server-only";
import { and, eq, gt, gte, inArray, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import type { CalendarItem, CalendarSource } from "@/lib/calendar/types";
import { ATTENDANCE_META } from "./constants";
import { classesAssignments, classesAttendance, classesSessions, classesSubmissions } from "./schema";
import { onlineRoom, sessionPlace, WORK_STATE_META, workState } from "./service";
import { loadMyClasses } from "./student/queries";
import { assignmentHref, sessionHref } from "./student/service";

/**
 * Sessions and due dates of the viewer's own classes, the ones they study in and the ones they teach, with their own
 * attendance or work state. Teachers have no work state. Drafts and other people's classes never show up, and an
 * archived class only keeps its past: sessions and due dates still ahead when it closed won't happen.
 */
export const calendarSource: CalendarSource = {
  id: "classes",
  async list(viewer, { from, to }) {
    const classes = (await loadMyClasses(viewer)).filter(({ klass }) => klass.status !== "draft");
    if (classes.length === 0) return [];
    const byId = new Map(classes.map((entry) => [entry.klass.id, entry]));
    const ids = [...byId.keys()];
    const now = new Date();

    const [sessions, assignments] = await Promise.all([
      db
        .select({
          id: classesSessions.id,
          classId: classesSessions.classId,
          title: classesSessions.title,
          startsAt: classesSessions.startsAt,
          endsAt: classesSessions.endsAt,
          status: classesSessions.status,
          location: classesSessions.location,
          onlineUrl: classesSessions.onlineUrl,
          attendance: classesAttendance.status,
        })
        .from(classesSessions)
        .leftJoin(classesAttendance, and(eq(classesAttendance.sessionId, classesSessions.id), eq(classesAttendance.userId, viewer.id)))
        .where(and(inArray(classesSessions.classId, ids), gt(classesSessions.endsAt, from), lt(classesSessions.startsAt, to))),
      db
        .select({
          id: classesAssignments.id,
          classId: classesAssignments.classId,
          title: classesAssignments.title,
          status: classesAssignments.status,
          dueAt: classesAssignments.dueAt,
          allowLate: classesAssignments.allowLate,
          allowResubmit: classesAssignments.allowResubmit,
          work: { status: classesSubmissions.status, late: classesSubmissions.late, attempt: classesSubmissions.attempt },
        })
        .from(classesAssignments)
        .leftJoin(classesSubmissions, and(eq(classesSubmissions.assignmentId, classesAssignments.id), eq(classesSubmissions.userId, viewer.id)))
        .where(
          and(
            inArray(classesAssignments.classId, ids),
            ne(classesAssignments.status, "draft"),
            gte(classesAssignments.dueAt, from),
            lt(classesAssignments.dueAt, to),
          ),
        ),
    ]);

    return [
      ...sessions.flatMap((session): CalendarItem[] => {
        const { klass, as } = byId.get(session.classId)!;
        if (klass.status === "archived" && session.endsAt > now) return [];
        const place = sessionPlace(session, klass) || (onlineRoom(session, klass) ? "Online" : null);
        return [
          {
            key: `class-session:${session.id}`,
            kind: "class",
            title: session.title,
            startsAt: session.startsAt,
            endsAt: session.endsAt,
            href: sessionHref(klass.id, session.id),
            detail: [klass.title, place].filter(Boolean).join(" · "),
            status: session.status,
            badge: as === "teacher" ? "You teach" : session.attendance ? ATTENDANCE_META[session.attendance].label : null,
          },
        ];
      }),
      ...assignments.flatMap((assignment): CalendarItem[] => {
        if (!assignment.dueAt) return [];
        const { klass, as } = byId.get(assignment.classId)!;
        const state = as === "student" ? workState(assignment, assignment.work, now) : null;
        const done = state === "turned_in" || state === "late" || state === "returned";
        if (klass.status === "archived" && !done && assignment.dueAt > now) return [];
        return [
          {
            key: `class-assignment:${assignment.id}`,
            kind: "deadline",
            title: assignment.title,
            startsAt: assignment.dueAt,
            endsAt: null,
            href: assignmentHref(klass.id, assignment.id),
            detail: klass.title,
            status: done ? "done" : "scheduled",
            badge: state && WORK_STATE_META[state].label,
          },
        ];
      }),
    ];
  },
};
