import { and, eq } from "drizzle-orm";
import { shortCode } from "@/lib/codes";
import { addDays, weekdayOf } from "@/lib/dates";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { learnCourses } from "../learn/schema";
import {
  classesAssignments,
  classesAttendance,
  classesClasses,
  classesMaterials,
  classesMembers,
  classesSessions,
  classesSubmissions,
  classesUpdates,
} from "./schema";
import { courseMaterials } from "./staff/library";

/** Fixed ids, so running the seed again finds the demo class instead of adding another one. */
const id = (n: number) => `c1a55000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const DEMO_CLASS_ID = id(1);

const COURSE_SLUG = "public-speaking-101";
const WEDNESDAY = 3;
const START = "16:30";
const END = "17:30";
const DAY_MS = 86_400_000;

const DESCRIPTION = `A small, friendly group for anyone who wants to feel at home in front of an audience.

**What we do each week**

- a two-minute warm-up everyone can pass on
- one skill, such as openings, pauses, or eye contact
- short talks, with one thing that worked and one thing to try next

You don't need any experience. Bring something to write with.`;

const WORK = `Good afternoon. My name is Maya, and I collect overdue library books.

Not on purpose. I just can't return a story before I know how it ends. That habit taught me two things: finish what you start, and always check the date.

This year I want to finish something bigger: a speech my grandmother would enjoy. Thank you.`;

const FEEDBACK = `**What worked:** your first line made everyone look up, and the pause after "Not on purpose" was exactly right.

**Try next:** slow down in the last sentence. It's the one people take home.`;

const HANDOUT = `## Before you speak

1. Write your main point in one sentence. If it takes two, you have two speeches.
2. Decide on your first line and your last line. Learn those two by heart.
3. Read it out loud once, standing up, and time it.

## While you speak

- Breathe before your first word.
- Look at one person for a whole sentence, then move on to another.
- When you lose your place, stop, look at your notes, and carry on. A pause feels longer to you than to us.

## When you listen

Give one **glow** (something specific that worked) and one **grow** (one thing to try next time).`;

/** The most recent Wednesday whose session is over, and the next two. */
function demoDates(now: Date): { past: string; next: string; later: string } {
  const today = clubDayKey(now);
  let past = addDays(today, -((weekdayOf(today) - WEDNESDAY + 7) % 7));
  if (clubDateTime(past, END).getTime() >= now.getTime()) past = addDays(past, -7);
  return { past, next: addDays(past, 7), later: addDays(past, 14) };
}

/**
 * Development only: one active class taught by leader_demo with member_demo enrolled, following the public
 * speaking course. Production starts without classes.
 */
export async function seed({ db, env, demo, log }: SeedContext, opts: { now?: Date } = {}): Promise<void> {
  if (env !== "development" || !demo.leaderId || !demo.memberId) return;
  const { leaderId, memberId } = demo;
  const now = opts.now ?? new Date();
  const [existing] = await db.select({ id: classesClasses.id }).from(classesClasses).where(eq(classesClasses.id, DEMO_CLASS_ID)).limit(1);
  if (existing) {
    log("Demo class is already there.");
    return;
  }

  const dates = demoDates(now);
  const upTo = (moment: Date) => new Date(Math.min(moment.getTime(), now.getTime() - 60_000));
  const [course] = await db
    .select({ id: learnCourses.id })
    .from(learnCourses)
    .where(and(eq(learnCourses.slug, COURSE_SLUG), eq(learnCourses.status, "published")))
    .limit(1);
  const materials = course ? ((await courseMaterials(course.id, db)) ?? []) : [];

  await db.transaction(async (tx) => {
    const [taken] = await tx.select({ id: classesClasses.id }).from(classesClasses).where(eq(classesClasses.joinCode, "SPEAK7")).limit(1);
    await tx.insert(classesClasses).values({
      id: DEMO_CLASS_ID,
      title: "Speak Up: Public Speaking Lab",
      summary: "Practice short talks in a small group, and leave each week with one thing to try next.",
      description: DESCRIPTION,
      emoji: "microphone",
      tone: "coral",
      status: "active",
      enrollment: "code",
      joinCode: taken ? shortCode() : "SPEAK7",
      capacity: 16,
      scheduleNote: "Wednesdays, 4:30–5:30 PM",
      location: "Room 204",
      courseId: course?.id ?? null,
      createdBy: leaderId,
    });
    const joinedAt = new Date(clubDateTime(dates.past, START).getTime() - 7 * DAY_MS);
    await tx.insert(classesMembers).values([
      { classId: DEMO_CLASS_ID, userId: leaderId, role: "teacher", joinedAt },
      { classId: DEMO_CLASS_ID, userId: memberId, role: "student", joinedAt },
    ]);

    const session = (n: number, date: string, values: Partial<typeof classesSessions.$inferInsert>) => ({
      id: id(n),
      classId: DEMO_CLASS_ID,
      title: "",
      startsAt: clubDateTime(date, START),
      endsAt: clubDateTime(date, END),
      createdBy: leaderId,
      ...values,
    });
    await tx.insert(classesSessions).values([
      session(11, dates.past, {
        title: "Openings that wake people up",
        plan: "1. Warm-up: introduce the person next to you\n2. Four ways to open a talk\n3. One-minute introductions",
        recap: "We tried four openings: a question, a picture, a surprising fact, and a tiny story. The tiny story won.\n\n**For next week:** choose a topic you'd like to change someone's mind about.",
      }),
      session(12, dates.next, {
        title: "One clear point",
        plan: "1. Warm-up: explain a hobby in 30 seconds\n2. Finding the one sentence your talk is about\n3. Pairs: say it, cut it, say it again",
      }),
      session(13, dates.later, {
        title: "Persuade with a story",
        plan: "We meet online this week. Have your notes and a glass of water ready.",
        onlineUrl: "https://meet.example.org/speak-up",
      }),
    ]);
    await tx.insert(classesAttendance).values({
      sessionId: id(11),
      userId: memberId,
      status: "present",
      markedBy: leaderId,
      markedAt: clubDateTime(dates.past, "16:35"),
    });

    await tx.insert(classesMaterials).values([
      ...materials.map((material, index) => ({ ...material, classId: DEMO_CLASS_ID, position: index + 1, createdBy: leaderId })),
      {
        id: id(31),
        classId: DEMO_CLASS_ID,
        sessionId: id(12),
        kind: "page" as const,
        title: "Speaker's checklist",
        description: "One page to keep next to your notes.",
        body: HANDOUT,
        position: materials.length + 1,
        createdBy: leaderId,
      },
    ]);

    const returnedAt = upTo(clubDateTime(dates.past, "19:30"));
    await tx.insert(classesAssignments).values([
      {
        id: id(21),
        classId: DEMO_CLASS_ID,
        sessionId: id(11),
        title: "One-minute introduction",
        instructions: "Introduce yourself in about one minute. Start with a line that makes people look up, and end with something you hope to do this year.\n\nPaste your text here. You'll give the talk in class.",
        kind: "speech",
        points: 10,
        dueAt: clubDateTime(dates.past, START),
        status: "published",
        publishedAt: new Date(clubDateTime(dates.past, START).getTime() - 6 * DAY_MS),
        createdBy: leaderId,
      },
      {
        id: id(22),
        classId: DEMO_CLASS_ID,
        sessionId: id(12),
        title: "Change one mind",
        instructions: "Write a two-minute talk that could change one person's mind about something at school.\n\n- say who that person is\n- make **one** clear point\n- use one example from real life",
        kind: "writing",
        points: 20,
        dueAt: clubDateTime(dates.next, START),
        status: "published",
        publishedAt: returnedAt,
        createdBy: leaderId,
      },
    ]);
    const submittedAt = new Date(clubDateTime(dates.past, "19:10").getTime() - DAY_MS);
    await tx.insert(classesSubmissions).values({
      id: id(41),
      assignmentId: id(21),
      userId: memberId,
      body: WORK,
      status: "returned",
      attempt: 1,
      submittedAt,
      score: 9,
      feedback: FEEDBACK,
      gradedBy: leaderId,
      gradedAt: returnedAt,
      returnedAt,
      createdAt: submittedAt,
      updatedAt: returnedAt,
    });

    await tx.insert(classesUpdates).values({
      id: id(51),
      classId: DEMO_CLASS_ID,
      authorId: leaderId,
      body: "Welcome to **Speak Up**! Bring a notebook and one topic you care about. You can always pass on the warm-up.",
      pinned: true,
      createdAt: new Date(clubDateTime(dates.past, "12:00").getTime() - 5 * DAY_MS),
    });
  });
  log("Added the demo class “Speak Up: Public Speaking Lab” (code SPEAK7).");
}
