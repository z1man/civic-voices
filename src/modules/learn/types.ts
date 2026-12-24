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

/** A note as stored. `savedAt` (ISO) is also the version the next save is based on. */
export type SavedNote = { body: string; savedAt: string };
export type NoteSaveResult =
  | { status: "saved"; savedAt: string | null }
  /** Someone (the member, elsewhere) changed the note in the meantime; nothing was written. */
  | { status: "conflict"; note: SavedNote }
  /** The page's owner is signed out, or someone else is signed in by now; nothing was read or written. */
  | { status: "signed-out" | "other-account" };

/** One note in a list. `lesson` and `course` are null while staff have the lesson or its course hidden. */
export type LessonNote = {
  lessonId: string;
  body: string;
  updatedAt: Date;
  lesson: { title: string; href: string } | null;
  course: { id: string; title: string; emoji: string; tone: Tone } | null;
};

export type WeekActivity = {
  /** Monday of the club week, e.g. "2026-12-21". */
  start: string;
  lessons: number;
  minutes: number;
};

export type CourseProgress = {
  id: string;
  slug: string;
  title: string;
  emoji: string;
  tone: Tone;
  completedLessons: number;
  totalLessons: number;
  lastActivityAt: Date;
  /** The first lesson still to do, or null when every published lesson is done. */
  next: { title: string; href: string } | null;
};

export type EarnedCertificate = { courseId: string; title: string; completedAt: Date; href: string };

export type LearningProgress = {
  /** Everything the member has done, including lessons that are no longer in the library. */
  totals: { lessons: number; minutes: number; courses: number; certificates: number };
  /** Published courses the member has started, most recent activity first. */
  courses: CourseProgress[];
  /** Published courses not started yet. */
  coursesLeft: number;
  /** The last eight club weeks (Monday to Sunday), oldest first, ending with this week. */
  weeks: WeekActivity[];
  /** Newest first. */
  certificates: EarnedCertificate[];
  /** The three notes edited last. */
  recentNotes: LessonNote[];
};
