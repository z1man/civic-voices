/**
 * Badge catalog. Client-safe (UI shows names/emoji). Award with `awardBadge(userId, id)` from
 * `@/lib/badges` (server). Badge ids are stable — never rename one that has been awarded.
 *
 * Which module awards what (wave agents: call `awardBadge` when the condition is first met):
 * - learn:    first-lesson, course-complete, three-courses
 * - practice: first-quiz, perfect-quiz, daily-challenge-7
 * - live:     live-quiz-player
 * - speech:   first-speech, speeches-5, feedback-giver (also writing peer reviews)
 * - writing:  first-draft, feedback-giver
 * - forum:    first-forum-post
 * - qa:       first-question, helpful-answer
 * - blog:     published-author
 * - yearbook: yearbook-signer
 * - meetings: first-meeting, perfect-attendance-month
 * - volunteer: volunteer-5, volunteer-20
 * - classes:  first-class, first-assignment
 * - events:   first-event, events-5
 * - resources: resource-sharer
 * - farm:     green-thumb, bumper-crop, good-neighbor
 * - kitchen:  first-dish, master-chef
 * - arcade:   arcade-high-score, arcade-explorer (awarded by `recordScore`)
 * - automatic: welcome (sign-up), streak-4, streak-12, level-5, level-10, level-20 (`award()`)
 */
import type { EmojiName } from "@/lib/emoji-manifest";

export type BadgeCategory = "learn" | "community" | "club" | "play" | "milestone";

export const BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  learn: "Learning",
  community: "Community",
  club: "Club life",
  play: "Play",
  milestone: "Milestones",
};

export type BadgeDef = {
  id: string;
  name: string;
  /** How to earn it — written to encourage, shown even before it is earned. */
  description: string;
  /** Fluent emoji key (see `@/lib/emoji`). */
  emoji: EmojiName;
  category: BadgeCategory;
  /** Bonus coins granted when the badge is first earned. */
  coins: number;
};

export const BADGES = [
  // Learning
  { id: "first-lesson", name: "First Steps", description: "Complete your first lesson.", emoji: "open-book", category: "learn", coins: 10 },
  { id: "course-complete", name: "Course Graduate", description: "Finish every lesson in a course.", emoji: "graduation-cap", category: "learn", coins: 25 },
  { id: "three-courses", name: "Lifelong Learner", description: "Complete three courses.", emoji: "books", category: "learn", coins: 50 },
  { id: "first-quiz", name: "Quiz Rookie", description: "Finish your first practice quiz.", emoji: "clipboard", category: "learn", coins: 10 },
  { id: "perfect-quiz", name: "Perfect Score", description: "Answer every question in a quiz correctly.", emoji: "hundred", category: "learn", coins: 20 },
  { id: "daily-challenge-7", name: "Challenge Accepted", description: "Complete seven daily challenges.", emoji: "bullseye", category: "learn", coins: 25 },
  { id: "live-quiz-player", name: "Live Wire", description: "Play in a live quiz during a meeting.", emoji: "high-voltage", category: "learn", coins: 10 },
  { id: "first-speech", name: "First Speech", description: "Log your first practice speech.", emoji: "microphone", category: "learn", coins: 15 },
  { id: "speeches-5", name: "Confident Speaker", description: "Log five practice speeches.", emoji: "megaphone", category: "learn", coins: 30 },
  { id: "first-class", name: "In Class", description: "Attend your first class session.", emoji: "school", category: "learn", coins: 15 },
  { id: "first-assignment", name: "Turned In", description: "Turn in your first class assignment.", emoji: "bookmark-tabs", category: "learn", coins: 15 },
  { id: "first-draft", name: "Writer's Desk", description: "Share your first piece in the Writing Lab.", emoji: "memo", category: "learn", coins: 15 },
  // Community
  { id: "feedback-giver", name: "Kind Critic", description: "Give thoughtful feedback on five speeches or drafts.", emoji: "writing-hand", category: "community", coins: 25 },
  { id: "first-forum-post", name: "Conversation Starter", description: "Start or join a forum discussion.", emoji: "speech-balloon", category: "community", coins: 10 },
  { id: "first-question", name: "Curious Mind", description: "Ask your first question in Q&A.", emoji: "red-question-mark", category: "community", coins: 10 },
  { id: "helpful-answer", name: "Helpful Answer", description: "Have one of your answers accepted.", emoji: "light-bulb", category: "community", coins: 20 },
  { id: "published-author", name: "Published Author", description: "Get a post published on the club blog.", emoji: "newspaper", category: "community", coins: 30 },
  { id: "resource-sharer", name: "Resource Scout", description: "Share a resource that gets approved for the library.", emoji: "compass", category: "community", coins: 15 },
  { id: "yearbook-signer", name: "Yearbook Signer", description: "Sign a classmate's yearbook page.", emoji: "fountain-pen", category: "community", coins: 10 },
  // Club life
  { id: "first-meeting", name: "Present!", description: "Check in at your first club meeting.", emoji: "calendar", category: "club", coins: 15 },
  { id: "perfect-attendance-month", name: "Perfect Attendance", description: "Attend every meeting in a month.", emoji: "star", category: "club", coins: 30 },
  { id: "first-event", name: "Event Goer", description: "Attend your first club event.", emoji: "ticket", category: "club", coins: 15 },
  { id: "events-5", name: "Always There", description: "Attend five club events.", emoji: "confetti-ball", category: "club", coins: 30 },
  { id: "volunteer-5", name: "Helping Hand", description: "Log five approved volunteer hours.", emoji: "handshake", category: "club", coins: 25 },
  { id: "volunteer-20", name: "Community Champion", description: "Log twenty approved volunteer hours.", emoji: "people-hugging", category: "club", coins: 60 },
  { id: "streak-4", name: "Weekly Regular", description: "Be active four weeks in a row.", emoji: "fire", category: "club", coins: 20 },
  { id: "streak-12", name: "Unstoppable", description: "Keep your weekly streak going for twelve weeks.", emoji: "rocket", category: "club", coins: 50 },
  // Play
  { id: "green-thumb", name: "Green Thumb", description: "Harvest your first crop.", emoji: "seedling", category: "play", coins: 10 },
  { id: "bumper-crop", name: "Bumper Crop", description: "Harvest fifty crops.", emoji: "sheaf-of-rice", category: "play", coins: 30 },
  { id: "good-neighbor", name: "Good Neighbor", description: "Help water a classmate's farm.", emoji: "droplet", category: "play", coins: 10 },
  { id: "first-dish", name: "Home Cook", description: "Cook your first dish in the kitchen.", emoji: "cooking", category: "play", coins: 10 },
  { id: "master-chef", name: "Master Chef", description: "Cook ten different dishes.", emoji: "fork-and-knife-with-plate", category: "play", coins: 40 },
  { id: "arcade-high-score", name: "High Scorer", description: "Beat your own best score in any arcade game.", emoji: "video-game", category: "play", coins: 10 },
  { id: "arcade-explorer", name: "Arcade Explorer", description: "Play every game in the arcade.", emoji: "game-die", category: "play", coins: 20 },
  // Milestones
  { id: "welcome", name: "Welcome Aboard", description: "Join Civic Voices.", emoji: "waving-hand", category: "milestone", coins: 20 },
  { id: "level-5", name: "Rising Voice", description: "Reach level 5.", emoji: "glowing-star", category: "milestone", coins: 25 },
  { id: "level-10", name: "Strong Voice", description: "Reach level 10.", emoji: "trophy", category: "milestone", coins: 50 },
  { id: "level-20", name: "Civic Legend", description: "Reach level 20.", emoji: "crown", category: "milestone", coins: 100 },
] as const satisfies readonly BadgeDef[];

export type BadgeId = (typeof BADGES)[number]["id"];

export const BADGE_MAP: Record<BadgeId, BadgeDef> = Object.fromEntries(BADGES.map((b) => [b.id, b])) as Record<BadgeId, BadgeDef>;

/** Level milestones that award a badge automatically (see `award()` in `@/lib/economy`). */
export const LEVEL_BADGES: readonly { level: number; badgeId: BadgeId }[] = [
  { level: 5, badgeId: "level-5" },
  { level: 10, badgeId: "level-10" },
  { level: 20, badgeId: "level-20" },
];

/** Weekly-streak milestones that award a badge automatically (see `award()`). */
export const STREAK_BADGES: readonly { weeks: number; badgeId: BadgeId }[] = [
  { weeks: 4, badgeId: "streak-4" },
  { weeks: 12, badgeId: "streak-12" },
];

export function isBadgeId(value: string): value is BadgeId {
  return Object.prototype.hasOwnProperty.call(BADGE_MAP, value);
}

export function getBadge(id: string): BadgeDef | undefined {
  return isBadgeId(id) ? BADGE_MAP[id] : undefined;
}
