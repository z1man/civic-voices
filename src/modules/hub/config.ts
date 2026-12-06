/**
 * Hub configuration (client-safe).
 *
 * `BUILT_MODULES` is the single list that decides what the hub treats as "live": the Explore grid
 * links to these modules and shows every other APP_NAV module as a "Coming soon" tile, the
 * achievements page marks badges from unbuilt modules "Opens soon", and dashboard/profile widgets
 * only render for built modules. When a module's member pages ship, add its id here
 * (see src/modules/hub/README.md → "When your module ships").
 */
import type { BadgeId } from "@/lib/badges/catalog";
import type { ModuleId } from "@/modules/registry";

export const BUILT_MODULES: readonly ModuleId[] = ["hub", "learn", "practice", "speech", "live", "feedback", "volunteer", "qa", "forum", "blog", "meetings"];

export function isModuleBuilt(module: ModuleId | null | undefined, built: readonly ModuleId[] = BUILT_MODULES): boolean {
  return !!module && built.includes(module);
}

/**
 * Which module awards each badge (mirrors the notes in `@/lib/badges/catalog`). Badges that are not
 * listed (welcome, levels, streaks) are awarded automatically and are always available.
 */
export const BADGE_MODULES: Partial<Record<BadgeId, ModuleId>> = {
  "first-lesson": "learn",
  "course-complete": "learn",
  "three-courses": "learn",
  "first-quiz": "practice",
  "perfect-quiz": "practice",
  "daily-challenge-7": "practice",
  "live-quiz-player": "live",
  "first-speech": "speech",
  "speeches-5": "speech",
  "feedback-giver": "speech",
  "first-draft": "writing",
  "first-forum-post": "forum",
  "first-question": "qa",
  "helpful-answer": "qa",
  "published-author": "blog",
  "yearbook-signer": "yearbook",
  "first-meeting": "meetings",
  "perfect-attendance-month": "meetings",
  "volunteer-5": "volunteer",
  "volunteer-20": "volunteer",
  "green-thumb": "farm",
  "bumper-crop": "farm",
  "good-neighbor": "farm",
  "first-dish": "kitchen",
  "master-chef": "kitchen",
  "arcade-high-score": "arcade",
  "arcade-explorer": "arcade",
};

/** Notifications shown per page on /hub/notifications. */
export const NOTIFICATIONS_PAGE_SIZE = 25;

/** Ledger rows loaded for the private XP history on /hub/achievements. */
export const XP_HISTORY_LIMIT = 120;
