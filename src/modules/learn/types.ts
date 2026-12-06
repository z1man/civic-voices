import type { Tone } from "@/lib/tones";
import type { BadgeId } from "@/lib/badges/catalog";

export const COURSE_EMOJIS = [
  "microphone", "memo", "keyboard", "classical-building", "newspaper", "handshake",
  "light-bulb", "megaphone", "books", "writing-hand", "globe", "compass",
] as const;
export const PILLARS = ["write", "speak", "engage"] as const;
export const LEVELS = ["beginner", "intermediate"] as const;
export const PUBLICATION_STATUSES = ["draft", "published"] as const;
export const PILLAR_LABELS = { write: "Write", speak: "Speak", engage: "Engage" } as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];
export type CourseSource = { title: string; url: string };
export type KnowledgeCheck = {
  id: string;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};
export type PublicCheck = Pick<KnowledgeCheck, "id" | "prompt" | "choices">;
export type CheckAnswer = { checkId: string; choiceIndex: number };
export type CheckFeedback = KnowledgeCheck & { choiceIndex: number; correct: boolean };

export type LessonCompletion = {
  lessonId: string;
  revision: number;
  correct: number;
  total: number;
  completedAt: string;
  feedback: CheckFeedback[];
};

export type CompletionResult = {
  completion: LessonCompletion;
  alreadyCompleted: boolean;
  courseCompleted: boolean;
  courseJustCompleted: boolean;
  /** Lesson/course grants, after caps; badge bonuses are separate. Zero on replay. */
  rewards: { xp: number; coins: number };
  badges: BadgeId[];
};

export type LearningSummary = {
  totalCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  totalLessons: number;
  completedLessons: number;
};

export type ContinueLearning = {
  course: { id: string; slug: string; title: string; emoji: string; tone: Tone };
  lesson: { id: string; slug: string; title: string; minutes: number; number: number };
  completedLessons: number;
  totalLessons: number;
  href: string;
  mode: "start" | "continue";
};
