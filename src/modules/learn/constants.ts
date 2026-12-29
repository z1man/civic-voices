/** Limits, small lookup tables and shared wording for courses. Client-safe. */
import { CLUB } from "@/config/club";
import type { QaTag } from "@/modules/qa/constants";
import type { LEVELS, PILLARS } from "./types";

type Pillar = (typeof PILLARS)[number];
type Level = (typeof LEVELS)[number];

/** Longest lesson note, in characters. */
export const NOTE_MAX = 5000;

/** Pages next to `/learn/[courseSlug]` and `/learn/[courseSlug]/[lessonSlug]` that a slug must not hide. */
export const RESERVED_COURSE_SLUGS: readonly string[] = ["notes", "progress"];
export const RESERVED_LESSON_SLUGS: readonly string[] = ["certificate"];

export const LEVEL_LABELS: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate" };

/** What leaders read at the top of a public course, and the refusal when a change arrives anyway. */
export const PUBLIC_COURSE_LOCKED = `This course is on the public website, so only ${CLUB.advisor.name} can change what visitors read. You can still work on draft lessons, or ask her to take it off the website first.`;
/** The same for a draft whose public switch is already on. */
export const PUBLIC_DRAFT_LOCKED = `This course is set to show on the public website, so only ${CLUB.advisor.name} can publish it. You can ask her to publish it, or to turn that off first.`;

/** Practice quiz for each seeded course, by seed key (which stays the same when an editor changes the URL). */
const COURSE_QUIZZES = new Map([
  ["public-speaking-101", "public-speaking-skills"],
  ["persuasive-writing", "persuasive-techniques"],
  ["clear-technical-writing", "technical-writing-clarity"],
  ["how-local-government-works", "local-government-bellevue"],
  ["media-literacy", "media-literacy"],
  ["community-engagement", "community-and-service"],
  ["debate-and-critical-thinking", "debate-and-logic"],
  ["interviewing-and-connecting", "interviewing-and-connecting"],
  ["negotiation-and-diplomacy", "negotiation-and-diplomacy"],
  ["ai-and-society", "ai-and-society"],
]);

export function practiceQuizSlug(course: { seedKey: string | null }): string | null {
  return (course.seedKey && COURSE_QUIZZES.get(course.seedKey)) || null;
}

const PILLAR_TAGS: Record<Pillar, QaTag> = { write: "writing", speak: "speaking", engage: "civics" };

/** The Q&A topic for questions about a course. */
export function questionTag(course: { seedKey: string | null; pillar: Pillar }): QaTag {
  return course.seedKey === "community-engagement" ? "volunteering" : PILLAR_TAGS[course.pillar];
}
