import "server-only";
import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, lte, ne, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  blogPosts,
  classesAssignments,
  classesAttendance,
  classesClasses,
  classesMembers,
  classesSessions,
  classesSubmissions,
  eventsAttendance,
  eventsEvents,
  eventsRegistrations,
  forumPosts,
  forumThreads,
  learnCourseCompletions,
  learnCourses,
  learnLessons,
  learnProgress,
  ledger,
  meetingsAttendance,
  meetingsMeetings,
  meetingsRsvps,
  practiceAttempts,
  qaAnswers,
  qaQuestions,
  user,
  userStats,
  volunteerLogs,
} from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can, rolesWith } from "@/lib/auth/permissions";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/types";
import type { BarPoint } from "@/components/shared/bar-chart";
import { CLUB_TZ, formatClub } from "@/lib/time";
import { percent, weeklyPoints, type Period } from "./service";

/**
 * Club-wide participation and learning totals for the advisor (`insights.view`). The page only ever gets counts and
 * averages, never a named student; the member report (CSV) is a separate, audited download.
 */

function assertInsights(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">): void {
  if (!can(viewer, "insights.view")) throw new UserFacingError("Only the advisor can see club insights.");
}

/** Monday (YYYY-MM-DD, club time) of a timestamp column. */
const weekOf = (column: PgColumn): SQL<string> => sql<string>`to_char(date_trunc('week', ${column} at time zone ${sql.raw(`'${CLUB_TZ}'`)}), 'YYYY-MM-DD')`;
const within = (column: PgColumn, period: Period) => and(gte(column, period.from), lte(column, period.now));
const n = (value: unknown) => Number(value ?? 0);

const participants = [...rolesWith("rewards.earn")];
const activeAccount = and(eq(user.banned, false), inArray(user.role, participants));

export type Insights = {
  people: { members: number; joined: number; activeNow: number; active: BarPoint[] };
  learning: {
    lessons: BarPoint[];
    quizzes: number;
    quizAverage: number | null;
    coursesFinished: number;
    courses: { title: string; emoji: string; started: number; finished: number }[];
  };
  classes: { active: number; students: number; attendance: number | null; turnedIn: number; onTime: number | null; waitingForGrade: number };
  meetings: { points: BarPoint[]; average: number | null };
  events: { held: number; signedUp: number; attended: number };
  community: { discussions: number; replies: number; questions: number; answered: number | null; answerHours: number | null; posts: number; serviceHours: number };
};

export async function getInsights(viewer: SessionUser, period: Period): Promise<Insights> {
  assertInsights(viewer);
  const weekLessons = weekOf(learnProgress.completedAt);
  const weekActive = weekOf(ledger.createdAt);
  const [
    [people],
    activeWeeks,
    lessonWeeks,
    [quizzes],
    [finished],
    courseRows,
    startedRows,
    finishedRows,
    [klass],
    [students],
    attendanceRows,
    [submissions],
    [toGrade],
    meetingRows,
    [heldEvents],
    [eventSignups],
    [eventAttended],
    [threads],
    [replies],
    [questions],
    [answers],
    [posts],
    [hours],
  ] = await Promise.all([
    db
      .select({ members: count(), joined: sql<number>`count(*) filter (where ${user.createdAt} >= ${period.from})` })
      .from(user)
      .where(activeAccount),
    db.select({ week: weekActive, n: sql<number>`count(distinct ${ledger.userId})` }).from(ledger).where(within(ledger.createdAt, period)).groupBy(weekActive),
    db.select({ week: weekLessons, n: count() }).from(learnProgress).where(within(learnProgress.completedAt, period)).groupBy(weekLessons),
    db
      .select({ n: count(), correct: sql<number>`sum(${practiceAttempts.correct})`, total: sql<number>`sum(${practiceAttempts.total})` })
      .from(practiceAttempts)
      .where(and(isNotNull(practiceAttempts.completedAt), within(practiceAttempts.completedAt, period))),
    db.select({ n: count() }).from(learnCourseCompletions).where(within(learnCourseCompletions.completedAt, period)),
    db.select({ id: learnCourses.id, title: learnCourses.title, emoji: learnCourses.emoji }).from(learnCourses).where(eq(learnCourses.status, "published")).orderBy(asc(learnCourses.position)),
    db
      .select({ courseId: learnLessons.courseId, n: sql<number>`count(distinct ${learnProgress.userId})` })
      .from(learnProgress)
      .innerJoin(learnLessons, eq(learnLessons.id, learnProgress.lessonId))
      .groupBy(learnLessons.courseId),
    db.select({ courseId: learnCourseCompletions.courseId, n: count() }).from(learnCourseCompletions).groupBy(learnCourseCompletions.courseId),
    db.select({ n: count() }).from(classesClasses).where(eq(classesClasses.status, "active")),
    db
      .select({ n: sql<number>`count(distinct ${classesMembers.userId})` })
      .from(classesMembers)
      .innerJoin(classesClasses, eq(classesClasses.id, classesMembers.classId))
      .where(and(eq(classesMembers.role, "student"), eq(classesClasses.status, "active"))),
    db
      .select({ status: classesAttendance.status, n: count() })
      .from(classesAttendance)
      .innerJoin(classesSessions, eq(classesSessions.id, classesAttendance.sessionId))
      .where(and(eq(classesSessions.status, "scheduled"), within(classesSessions.startsAt, period)))
      .groupBy(classesAttendance.status),
    db
      .select({ n: count(), late: sql<number>`count(*) filter (where ${classesSubmissions.late})` })
      .from(classesSubmissions)
      .where(and(isNotNull(classesSubmissions.submittedAt), within(classesSubmissions.submittedAt, period))),
    db
      .select({ n: count() })
      .from(classesSubmissions)
      .innerJoin(classesAssignments, eq(classesAssignments.id, classesSubmissions.assignmentId))
      .innerJoin(classesClasses, eq(classesClasses.id, classesAssignments.classId))
      // Like the teachers' own counts: work of students who left the class doesn't wait for anyone.
      .innerJoin(
        classesMembers,
        and(eq(classesMembers.classId, classesClasses.id), eq(classesMembers.userId, classesSubmissions.userId), eq(classesMembers.role, "student")),
      )
      .where(and(eq(classesSubmissions.status, "submitted"), ne(classesClasses.status, "draft"))),
    db
      .select({
        startsAt: meetingsMeetings.startsAt,
        attended: sql<number>`count(distinct ${meetingsAttendance.userId})`,
        going: sql<number>`count(distinct ${meetingsRsvps.userId})`,
      })
      .from(meetingsMeetings)
      .leftJoin(meetingsAttendance, eq(meetingsAttendance.meetingId, meetingsMeetings.id))
      .leftJoin(meetingsRsvps, and(eq(meetingsRsvps.meetingId, meetingsMeetings.id), eq(meetingsRsvps.response, "going")))
      .where(and(eq(meetingsMeetings.status, "scheduled"), gte(meetingsMeetings.startsAt, period.from), lte(meetingsMeetings.endsAt, period.now)))
      .groupBy(meetingsMeetings.id)
      .orderBy(asc(meetingsMeetings.startsAt)),
    db.select({ n: count() }).from(eventsEvents).where(and(eq(eventsEvents.status, "published"), gte(eventsEvents.startsAt, period.from), lte(eventsEvents.endsAt, period.now))),
    db
      .select({ n: count() })
      .from(eventsRegistrations)
      .innerJoin(eventsEvents, eq(eventsEvents.id, eventsRegistrations.eventId))
      .where(and(eq(eventsRegistrations.status, "registered"), eq(eventsEvents.status, "published"), gte(eventsEvents.startsAt, period.from), lte(eventsEvents.endsAt, period.now))),
    db
      .select({ n: count() })
      .from(eventsAttendance)
      .innerJoin(eventsEvents, eq(eventsEvents.id, eventsAttendance.eventId))
      .where(and(eq(eventsEvents.status, "published"), gte(eventsEvents.startsAt, period.from), lte(eventsEvents.endsAt, period.now))),
    db.select({ n: count() }).from(forumThreads).where(and(eq(forumThreads.status, "published"), within(forumThreads.createdAt, period))),
    db.select({ n: count() }).from(forumPosts).where(and(eq(forumPosts.status, "published"), within(forumPosts.createdAt, period))),
    db
      .select({ n: count(), answered: sql<number>`count(*) filter (where ${qaQuestions.answerCount} > 0)` })
      .from(qaQuestions)
      .where(and(eq(qaQuestions.status, "published"), within(qaQuestions.createdAt, period))),
    db
      .select({
        hours: sql<number | null>`percentile_cont(0.5) within group (order by first_answer.hours)`,
      })
      .from(
        db
          .select({ hours: sql<number>`extract(epoch from min(${qaAnswers.createdAt}) - min(${qaQuestions.createdAt})) / 3600`.as("hours") })
          .from(qaAnswers)
          .innerJoin(qaQuestions, eq(qaQuestions.id, qaAnswers.questionId))
          .where(and(eq(qaAnswers.status, "published"), eq(qaQuestions.status, "published"), within(qaQuestions.createdAt, period)))
          .groupBy(qaQuestions.id)
          .as("first_answer"),
      ),
    db.select({ n: count() }).from(blogPosts).where(and(eq(blogPosts.status, "published"), isNotNull(blogPosts.publishedAt), within(blogPosts.publishedAt, period))),
    db
      .select({ n: sql<string>`coalesce(sum(${volunteerLogs.hours}), 0)` })
      .from(volunteerLogs)
      .where(and(eq(volunteerLogs.status, "approved"), gte(volunteerLogs.servedOn, period.weeks[0]))),
  ]);

  const active = weeklyPoints(period, activeWeeks);
  const present = attendanceRows.filter((row) => row.status === "present" || row.status === "late").reduce((sum, row) => sum + n(row.n), 0);
  const expected = attendanceRows.filter((row) => row.status !== "excused").reduce((sum, row) => sum + n(row.n), 0);
  const started = new Map(startedRows.map((row) => [row.courseId, n(row.n)]));
  const done = new Map(finishedRows.map((row) => [row.courseId, n(row.n)]));
  const meetings = meetingRows.map((row) => ({
    label: formatClub(row.startsAt, "MMM d"),
    title: formatClub(row.startsAt, "EEEE, MMMM d"),
    value: n(row.attended),
    compare: n(row.going),
  }));
  return {
    people: { members: n(people?.members), joined: n(people?.joined), activeNow: active.at(-1)?.value ?? 0, active },
    learning: {
      lessons: weeklyPoints(period, lessonWeeks),
      quizzes: n(quizzes?.n),
      quizAverage: percent(n(quizzes?.correct), n(quizzes?.total)),
      coursesFinished: n(finished?.n),
      courses: courseRows.map((course) => ({ title: course.title, emoji: course.emoji, started: started.get(course.id) ?? 0, finished: done.get(course.id) ?? 0 })),
    },
    classes: {
      active: n(klass?.n),
      students: n(students?.n),
      attendance: percent(present, expected),
      turnedIn: n(submissions?.n),
      onTime: percent(n(submissions?.n) - n(submissions?.late), n(submissions?.n)),
      waitingForGrade: n(toGrade?.n),
    },
    meetings: {
      points: meetings,
      average: meetings.length ? Math.round(meetings.reduce((sum, meeting) => sum + meeting.value, 0) / meetings.length) : null,
    },
    events: { held: n(heldEvents?.n), signedUp: n(eventSignups?.n), attended: n(eventAttended?.n) },
    community: {
      discussions: n(threads?.n),
      replies: n(replies?.n),
      questions: n(questions?.n),
      answered: percent(n(questions?.answered), n(questions?.n)),
      answerHours: answers?.hours === null || answers?.hours === undefined ? null : Number(answers.hours),
      posts: n(posts?.n),
      serviceHours: Math.round(Number(hours?.n ?? 0) * 100) / 100,
    },
  };
}

const REPORT_HEADER = [
  "Display name",
  "Username",
  "Role",
  "Grade",
  "Joined",
  "Last active week",
  "Meetings attended",
  "Class sessions attended",
  "Assignments turned in",
  "Events attended",
  "Lessons finished",
  "Courses finished",
  "Approved service hours",
] as const;

/**
 * One row per active member with all-time totals, for school records. Advisor only; the route audits every
 * download. Never includes emails, scores or anything a member wrote.
 */
export async function getMemberReport(viewer: SessionUser): Promise<(string | number | null)[][]> {
  assertInsights(viewer);
  const per = (query: SQL) => sql<number>`(${query})`.mapWith(Number);
  const rows = await db
    .select({
      name: user.name,
      username: user.username,
      role: user.role,
      grade: user.grade,
      joined: user.createdAt,
      lastWeek: userStats.lastActiveWeek,
      meetings: per(sql`select count(*) from ${meetingsAttendance} where ${meetingsAttendance.userId} = ${user.id}`),
      sessions: per(sql`select count(*) from ${classesAttendance} where ${classesAttendance.userId} = ${user.id} and ${classesAttendance.status} in ('present', 'late')`),
      assignments: per(sql`select count(*) from ${classesSubmissions} where ${classesSubmissions.userId} = ${user.id} and ${classesSubmissions.status} <> 'draft'`),
      events: per(sql`select count(*) from ${eventsAttendance} where ${eventsAttendance.userId} = ${user.id}`),
      lessons: per(sql`select count(*) from ${learnProgress} where ${learnProgress.userId} = ${user.id}`),
      courses: per(sql`select count(*) from ${learnCourseCompletions} where ${learnCourseCompletions.userId} = ${user.id}`),
      hours: per(sql`select coalesce(sum(${volunteerLogs.hours}), 0) from ${volunteerLogs} where ${volunteerLogs.userId} = ${user.id} and ${volunteerLogs.status} = 'approved'`),
    })
    .from(user)
    .leftJoin(userStats, eq(userStats.userId, user.id))
    .where(and(activeAccount, gt(user.name, "")))
    .orderBy(asc(user.name), desc(user.createdAt));
  return [
    [...REPORT_HEADER],
    ...rows.map((row) => [
      row.name,
      row.username,
      ROLE_LABELS[row.role as keyof typeof ROLE_LABELS] ?? row.role,
      row.grade,
      formatClub(row.joined, "yyyy-MM-dd"),
      row.lastWeek ?? "",
      row.meetings,
      row.sessions,
      row.assignments,
      row.events,
      row.lessons,
      row.courses,
      row.hours,
    ]),
  ];
}
