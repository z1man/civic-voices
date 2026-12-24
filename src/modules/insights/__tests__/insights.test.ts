import { describe, expect, it } from "vitest";
import {
  classesAssignments,
  classesAttendance,
  classesClasses,
  classesMembers,
  classesSessions,
  classesSubmissions,
  eventsAttendance,
  eventsEvents,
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
  volunteerLogs,
} from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { getInsights, getMemberReport } from "../queries";
import { durationLabel, mondayOf, parseRange, percent, periodFor, weeklyAverage, weeklyPoints } from "../service";

const at = (iso: string) => new Date(iso);
const now = at("2027-01-14T20:00:00Z"); // Thursday noon in Bellevue

describe("periods", () => {
  it("counts whole club weeks ending with the current one", () => {
    const period = periodFor(4, now);
    expect(period.weeks).toEqual(["2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
    expect(period.from.toISOString()).toBe("2026-12-21T08:00:00.000Z");
    expect(mondayOf("2027-01-10")).toBe("2027-01-04"); // a Sunday belongs to the week before
    expect(weeklyPoints(period, [{ week: "2027-01-04", n: 3 }]).map((point) => point.value)).toEqual([0, 0, 3, 0]);
  });

  it("averages the finished weeks since the club started using the site", () => {
    const points = (...values: number[]) => values.map((value) => ({ label: "", value }));
    expect(weeklyAverage(points(0, 0, 4, 0, 8, 1))).toBe(4); // 4, 0 and 8: not the quiet weeks before, not this week
    expect(weeklyAverage(points(0, 0, 5))).toBeNull();
  });

  it("falls back for unknown ranges and labels durations", () => {
    expect(parseRange("26")).toBe(26);
    expect(parseRange("9999")).toBe(12);
    expect(percent(1, 0)).toBeNull();
    expect([null, 0.4, 5.2, 30, 72].map(durationLabel)).toEqual(["No data yet", "Under an hour", "5 hours", "30 hours", "3 days"]);
  });
});

describe("club insights", () => {
  const t = setupTestDb();

  async function seedClub() {
    const [admin, leader, maya, sam] = await Promise.all([
      createTestUser(t.db, { role: "admin", displayName: "Ms. Liu" }),
      createTestUser(t.db, { role: "leader", displayName: "Leo K." }),
      createTestUser(t.db, { displayName: "Maya R." }),
      createTestUser(t.db, { displayName: "=Sam" }),
      createTestUser(t.db, { role: "guest" }),
      createTestUser(t.db, { banned: true }),
    ]);
    const xp = (userId: string, iso: string) => ({ userId, currency: "xp" as const, amount: 5, reason: "daily_login", createdAt: at(iso) });
    await t.db.insert(ledger).values([
      xp(maya.id, "2027-01-12T20:00:00Z"),
      xp(maya.id, "2027-01-13T20:00:00Z"),
      xp(sam.id, "2027-01-11T07:30:00Z"), // still Sunday night in Bellevue
      xp(sam.id, "2026-10-01T20:00:00Z"), // before the period
    ]);
    const [course] = await t.db
      .insert(learnCourses)
      .values({ slug: "c", title: "Speaking", summary: "s", description: "d", level: "beginner", pillar: "speak", emoji: "microphone", tone: "coral", status: "published" })
      .returning();
    const [lesson] = await t.db
      .insert(learnLessons)
      .values({ courseId: course.id, slug: "l", title: "L", summary: "s", body: "b", minutes: 5, position: 1, status: "published", checks: [] })
      .returning();
    await t.db.insert(learnProgress).values({ userId: maya.id, lessonId: lesson.id, lessonRevision: 1, correct: 2, total: 3, feedback: [], completedAt: at("2027-01-13T20:00:00Z") });
    await t.db.insert(practiceAttempts).values({
      userId: maya.id, quizSlug: "q", title: "Q", mode: "practice", dayKey: "2027-01-13", questions: [], correct: 3, total: 4, startedAt: at("2027-01-13T19:00:00Z"), completedAt: at("2027-01-13T20:00:00Z"),
    });
    const [meeting] = await t.db
      .insert(meetingsMeetings)
      .values([
        { date: "2027-01-12", title: "Club meeting", startsAt: at("2027-01-13T00:20:00Z"), endsAt: at("2027-01-13T01:20:00Z"), location: "School" },
        { date: "2027-01-19", title: "Club meeting", startsAt: at("2027-01-20T00:20:00Z"), endsAt: at("2027-01-20T01:20:00Z"), location: "School" },
      ])
      .returning();
    await t.db.insert(meetingsRsvps).values([maya, sam, leader].map((u) => ({ meetingId: meeting.id, userId: u.id, response: "going" as const })));
    await t.db.insert(meetingsAttendance).values([maya, sam].map((u) => ({ meetingId: meeting.id, userId: u.id, method: "code" as const })));
    const [klass] = await t.db.insert(classesClasses).values({ title: "Lab", summary: "s", status: "active", joinCode: "K7Q2M9" }).returning();
    await t.db.insert(classesMembers).values([
      { classId: klass.id, userId: leader.id, role: "teacher" },
      { classId: klass.id, userId: maya.id, role: "student" },
      { classId: klass.id, userId: sam.id, role: "student" },
    ]);
    const [session] = await t.db.insert(classesSessions).values({ classId: klass.id, title: "One", startsAt: at("2027-01-13T22:00:00Z"), endsAt: at("2027-01-13T23:00:00Z") }).returning();
    await t.db.insert(classesAttendance).values([
      { sessionId: session.id, userId: maya.id, status: "late" },
      { sessionId: session.id, userId: sam.id, status: "excused" },
    ]);
    // A roster saved before the session was cancelled, work of someone who isn't in the class anymore, and an event that is still running.
    const [cancelled] = await t.db
      .insert(classesSessions)
      .values({ classId: klass.id, title: "Two", startsAt: at("2027-01-12T22:00:00Z"), endsAt: at("2027-01-12T23:00:00Z"), status: "cancelled", cancelReason: "Snow" })
      .returning();
    await t.db.insert(classesAttendance).values({ sessionId: cancelled.id, userId: maya.id, status: "absent" });
    const [running] = await t.db
      .insert(eventsEvents)
      .values({ slug: "open-mic", title: "Open mic", status: "published", startsAt: at("2027-01-14T19:00:00Z"), endsAt: at("2027-01-14T22:00:00Z") })
      .returning();
    await t.db.insert(eventsAttendance).values({ eventId: running.id, userId: maya.id, method: "code" });
    const [assignment] = await t.db.insert(classesAssignments).values({ classId: klass.id, title: "Talk", status: "published" }).returning();
    await t.db.insert(classesSubmissions).values([
      { assignmentId: assignment.id, userId: maya.id, status: "submitted", submittedAt: at("2027-01-13T21:00:00Z"), attempt: 1, late: true, body: "private words" },
      { assignmentId: assignment.id, userId: sam.id, status: "draft", body: "not yet" },
      { assignmentId: assignment.id, userId: admin.id, status: "submitted", submittedAt: at("2026-11-02T21:00:00Z"), attempt: 1, body: "left the class" },
    ]);
    const [question] = await t.db.insert(qaQuestions).values({ authorId: maya.id, title: "Why?", tags: ["speaking"], status: "published", answerCount: 1, createdAt: at("2027-01-12T10:00:00Z") }).returning();
    await t.db.insert(qaAnswers).values([
      { questionId: question.id, authorId: sam.id, body: "Because", status: "published", createdAt: at("2027-01-12T16:00:00Z") },
      { questionId: question.id, authorId: leader.id, body: "Also", status: "published", createdAt: at("2027-01-13T16:00:00Z") },
    ]);
    await t.db.insert(volunteerLogs).values([
      { userId: maya.id, organization: "Library", activity: "Shelving", servedOn: "2027-01-09", hours: 2.5, status: "approved", reviewedBy: admin.id, reviewedAt: at("2027-01-10T20:00:00Z") },
      { userId: sam.id, organization: "Library", activity: "Shelving", servedOn: "2027-01-09", hours: 4, status: "pending" },
    ]);
    return { admin, leader, maya };
  }

  it("adds up participation without naming anyone", async () => {
    const { admin } = await seedClub();
    const data = await getInsights(admin, periodFor(4, now));
    expect(data.people).toMatchObject({ members: 4, activeNow: 1 });
    expect(data.people.active.map((point) => point.value)).toEqual([0, 0, 1, 1]);
    expect(data.learning).toMatchObject({ quizzes: 1, quizAverage: 75, coursesFinished: 0, courses: [{ title: "Speaking", started: 1, finished: 0 }] });
    expect(data.classes).toEqual({ active: 1, students: 2, attendance: 100, turnedIn: 1, onTime: 0, waitingForGrade: 1 });
    expect(data.events).toEqual({ held: 0, signedUp: 0, attended: 0 });
    expect(data.meetings.points).toMatchObject([{ label: "Jan 12", value: 2, compare: 3 }]);
    expect(data.community).toMatchObject({ questions: 1, answered: 100, answerHours: 6, serviceHours: 2.5 });
    expect(JSON.stringify(data)).not.toMatch(/Maya|Sam|Leo|private words/);
  });

  it("gives the advisor a report without emails or anything members wrote", async () => {
    const { admin } = await seedClub();
    const [header, ...rows] = await getMemberReport(admin);
    expect(rows.map((row) => row[0])).toEqual(["=Sam", "Leo K.", "Maya R.", "Ms. Liu"]);
    const maya = Object.fromEntries(header.map((name, index) => [name, rows[2][index]]));
    expect(maya).toMatchObject({ "Meetings attended": 1, "Class sessions attended": 1, "Assignments turned in": 1, "Lessons finished": 1, "Approved service hours": 2.5 });
    expect(JSON.stringify(rows)).not.toMatch(/@|private words/);
  });

  it("is for the advisor only", async () => {
    const { leader, maya } = await seedClub();
    for (const viewer of [leader, maya]) {
      await expect(getInsights(viewer, periodFor(4, now))).rejects.toThrow("Only the advisor");
      await expect(getMemberReport(viewer)).rejects.toThrow("Only the advisor");
    }
  });
});
