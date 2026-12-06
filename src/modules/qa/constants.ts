/** Q&A constants shared by server and client code. Client-safe (no server imports). */
import type { EmojiName } from "@/lib/emoji";
import type { Tone } from "@/lib/tones";

export const QA_TAGS = ["writing", "speaking", "civics", "volunteering", "club", "site-help", "other"] as const;
export type QaTag = (typeof QA_TAGS)[number];

export const QA_TAG_META: Record<QaTag, { label: string; emoji: EmojiName; tone: Tone; hint: string }> = {
  writing: { label: "Writing", emoji: "writing-hand", tone: "berry", hint: "Essays, editing, persuasive and technical writing" },
  speaking: { label: "Speaking", emoji: "microphone", tone: "coral", hint: "Speeches, nerves, delivery, Table Topics" },
  civics: { label: "Civics", emoji: "classical-building", tone: "teal", hint: "Local government and how decisions get made" },
  volunteering: { label: "Volunteering", emoji: "handshake", tone: "leaf", hint: "Service ideas, hours, getting involved" },
  club: { label: "Club", emoji: "school", tone: "sun", hint: "Meetings, events, and how the club works" },
  "site-help": { label: "Site help", emoji: "gear", tone: "sky", hint: "Using this website" },
  other: { label: "Other", emoji: "puzzle-piece", tone: "grape", hint: "Anything else on your mind" },
};

export function isQaTag(value: unknown): value is QaTag {
  return typeof value === "string" && (QA_TAGS as readonly string[]).includes(value);
}

export const QA_FILTERS = ["all", "unanswered", "answered", "mine"] as const;
export type QaFilter = (typeof QA_FILTERS)[number];

export const QA_FILTER_LABELS: Record<QaFilter, string> = {
  all: "All",
  unanswered: "Unanswered",
  answered: "Answered",
  mine: "Mine",
};

export const QA_LIMITS = {
  titleMin: 10,
  titleMax: 150,
  bodyMax: 5000,
  answerMin: 10,
  answerMax: 5000,
  maxTags: 3,
  searchMax: 100,
} as const;

export const QA_PAGE_SIZE = 12;

/** Moderation source types (also the report `targetType`s). */
export const QA_QUESTION_TYPE = "qa_question";
export const QA_ANSWER_TYPE = "qa_answer";
export type QaContentType = typeof QA_QUESTION_TYPE | typeof QA_ANSWER_TYPE;
