import type { Database } from "@/db";
import { learnCourses, learnLessons } from "../schema";
import type { CourseInput, LessonInput } from "../validation";

let courseNumber = 0;

export function courseInput(overrides: Partial<CourseInput> = {}): CourseInput {
  return {
    slug: `course-${++courseNumber}`,
    title: "A confident civic voice",
    summary: "Build confidence by trying one small idea.",
    description: "Original short lessons with practical activities and encouraging knowledge checks.",
    level: "beginner", pillar: "speak", emoji: "microphone", tone: "coral", position: 1, sources: [],
    ...overrides,
  };
}

export function lessonInput(overrides: Partial<LessonInput> = {}): LessonInput {
  return {
    slug: "a-clear-opening", title: "Start with a clear opening",
    summary: "Give your audience a reason to listen.",
    body: "A helpful opening gives listeners a clear idea.\n\n## Try it\nPractice with a trusted classmate.",
    minutes: 8, position: 1,
    checks: [
      { id: "q1", prompt: "What helps an audience follow?", choices: ["A rush", "A clear opening", "No pauses"], answerIndex: 1, explanation: "A clear opening gives listeners a direction." },
      { id: "q2", prompt: "How can you prepare?", choices: ["Never rehearse", "Skip the ending", "Practice aloud"], answerIndex: 2, explanation: "Practice lets you hear your ideas." },
      { id: "q3", prompt: "What helps when you lose your place?", choices: ["Pause", "Give up", "Apologize repeatedly"], answerIndex: 0, explanation: "A calm pause gives you time to think." },
    ],
    ...overrides,
  };
}

/** A published course for members; `publicListed` also puts it on the public website. */
export async function publishedCourse(
  db: Database, lessonCount = 2, { publicListed = false, ...overrides }: Partial<CourseInput> & { publicListed?: boolean } = {},
) {
  const [course] = await db.insert(learnCourses).values({ ...courseInput(overrides), status: "published", publicListed }).returning();
  const lessons = await db.insert(learnLessons).values(Array.from({ length: lessonCount }, (_, i) => ({
    ...lessonInput({ slug: `lesson-${i + 1}`, position: i + 1 }),
    courseId: course.id, status: "published" as const,
  }))).returning();
  return { course, lessons };
}

/** What the viewer's own lesson page sends. */
export function submission(viewer: { id: string }, lesson: typeof learnLessons.$inferSelect, correct = true) {
  return {
    account: viewer.id, lessonId: lesson.id, revision: lesson.revision,
    answers: lesson.checks.map((check) => ({
      checkId: check.id, choiceIndex: correct ? check.answerIndex : (check.answerIndex + 1) % check.choices.length,
    })),
  };
}
