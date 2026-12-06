import type { PublicQuestion, QuizAnswer } from "@/modules/practice/types";

export const LIVE_STATES = ["lobby", "question", "reveal", "finished", "cancelled"] as const;
export type LiveState = (typeof LIVE_STATES)[number];
export const TIME_LIMITS = [15, 30, 45, 60, 90, 120] as const;
export type HostCommand = "start" | "reveal" | "next" | "finish" | "cancel";

export type RoomReference = { sessionId: string };

export type HostCommandInput = {
  sessionId: string;
  command: HostCommand;
  expectedVersion: number;
  expectedQuestionIndex: number;
  expectedQuestionId: string | null;
};

export type SubmitAnswerInput = {
  sessionId: string;
  questionIndex: number;
  questionId: string;
  answer: QuizAnswer;
};

export type QuestionReveal = {
  answer: QuizAnswer;
  explanation: string;
  source: string | null;
};

export type OwnProgress = {
  answeredCount: number;
  correctCount: number;
  score: number;
  currentAnswer: {
    answer: QuizAnswer;
    correct: boolean | null;
    points: number | null;
  } | null;
  reward: { xp: number; coins: number; badgeAwarded: boolean } | null;
};

export type HostParticipant = {
  id: string;
  displayName: string;
  username: string;
  answeredCount: number;
  correctCount: number;
  score: number;
  answeredCurrent: boolean;
};

export type PodiumEntry = {
  rank: number;
  displayName: string;
  username: string;
  score: number;
};

type SharedSessionView = {
  id: string;
  title: string;
  emoji: string;
  state: LiveState;
  version: number;
  questionIndex: number;
  questionId: string | null;
  questionCount: number;
  timeLimitSeconds: number;
  question: PublicQuestion | null;
  reveal: QuestionReveal | null;
  questionStartedAt: string | null;
  deadline: string | null;
  serverTime: string;
  participantCount: number;
  answeredCount: number;
  leaderboardEnabled: boolean;
  podium: PodiumEntry[];
};

/** Deliberately disjoint DTOs: player/projector responses cannot carry the private host roster. */
export type LiveSessionView = SharedSessionView & (
  | { role: "host"; pin: string | null; participants: HostParticipant[] }
  | { role: "projector"; pin: string | null }
  | { role: "player"; own: OwnProgress }
);

export type RecentSession = {
  id: string;
  title: string;
  emoji: string;
  state: LiveState;
  hosting: boolean;
  createdAt: string;
};
