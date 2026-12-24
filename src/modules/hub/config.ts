/**
 * Hub configuration (client-safe).
 *
 * `BUILT_MODULES` follows `LIVE_MODULES` in `@/modules/registry`, the single list of shipped modules: the
 * Explore grid, badges, XP guide and widgets only show live modules (see src/modules/hub/README.md).
 */
import type { BadgeId } from "@/lib/badges/catalog";
import { isModuleLive, LIVE_MODULES, type ModuleId } from "@/modules/registry";

export const BUILT_MODULES: readonly ModuleId[] = LIVE_MODULES;

export const isModuleBuilt = isModuleLive;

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
  "first-class": "classes",
  "first-assignment": "classes",
  "resource-sharer": "resources",
  "first-event": "events",
  "events-5": "events",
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
