export const QUIZ_CATEGORIES = ["civics", "community", "writing", "media", "speaking"] as const;
export const QUIZ_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const QUESTION_TYPES = ["single", "multi", "truefalse", "short"] as const;

export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];
export type QuizDifficulty = (typeof QUIZ_DIFFICULTIES)[number];
export type QuestionType = (typeof QUESTION_TYPES)[number];
export type QuizAnswer = string | string[] | boolean;
export type QuizChoice = { id: string; text: string };

export const CATEGORY_LABELS: Record<QuizCategory, string> = {
  civics: "Civics",
  community: "Community & service",
  writing: "Writing",
  media: "Media literacy",
  speaking: "Speaking",
};

export const DIFFICULTY_LABELS: Record<QuizDifficulty, string> = {
  easy: "Getting started",
  medium: "Building confidence",
  hard: "A little stretch",
};

type QuestionBase = {
  prompt: string;
  choices: QuizChoice[];
  explanation: string;
  acceptable: string[];
  source: string | null;
};

export type QuestionContent = QuestionBase & (
  | { type: "single"; answer: string }
  | { type: "multi"; answer: string[] }
  | { type: "truefalse"; answer: boolean }
  | { type: "short"; answer: string }
);

export type QuizQuestion = QuestionContent & { id: string };
export type PublicQuestion = Pick<QuizQuestion, "id" | "type" | "prompt" | "choices">;

export type QuizSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  emoji: string;
  questionCount: number;
};

/** Server-only payload for a host to freeze into a live-session snapshot. */
export type HostQuiz = Omit<QuizSummary, "questionCount"> & { questions: QuizQuestion[] };

export type SubmittedAnswer = {
  questionId: string;
  answer: QuizAnswer;
  correct: boolean;
  answeredAt: string;
};

export type AnswerFeedback = SubmittedAnswer & {
  expected: QuizAnswer;
  explanation: string;
  source: string | null;
};

export type PracticeAttemptView = {
  id: string;
  quizId: string | null;
  quizSlug: string;
  title: string;
  mode: "practice" | "daily";
  dayKey: string;
  questions: PublicQuestion[];
  feedback: AnswerFeedback[];
  completedAt: string | null;
  startedAt: string;
  correct: number;
  total: number;
  rewardXp: number;
  rewardCoins: number;
  dailyCompleted: boolean;
};

export type DailyChallengeStatus = {
  dayKey: string;
  quiz: QuizSummary | null;
  completed: boolean;
  attemptId: string | null;
};

export type PracticeSummary = {
  attemptsCompleted: number;
  quizzesCompleted: number;
  correct: number;
  total: number;
  dailyChallengesCompleted: number;
};
