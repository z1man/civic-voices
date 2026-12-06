/**
 * Forum constants shared by the schema, server code and client components.
 * Keep this file import-free: drizzle-kit loads it through `schema.ts`.
 */

/** The fixed reaction set (Fluent emoji keys from `src/lib/emoji-manifest.ts`). */
export const REACTIONS = [
  { key: "thumbs-up", label: "Thumbs up" },
  { key: "party-popper", label: "Celebrate" },
  { key: "light-bulb", label: "Great idea" },
  { key: "sparkling-heart", label: "Love this" },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]["key"];
export const REACTION_KEYS = REACTIONS.map((reaction) => reaction.key) as [ReactionKey, ...ReactionKey[]];

export const REACTION_TARGETS = ["thread", "post"] as const;
export type ReactionTarget = (typeof REACTION_TARGETS)[number];

/** Moderation source / report target types. */
export const FORUM_THREAD_TYPE = "forum_thread";
export const FORUM_POST_TYPE = "forum_post";

export const THREADS_PER_PAGE = 20;
export const REPLIES_PER_PAGE = 25;
export const SEARCH_PER_PAGE = 15;

export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const THREAD_BODY_MIN = 10;
export const THREAD_BODY_MAX = 5000;
export const REPLY_BODY_MAX = 3000;
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 80;

/** Placeholder shown where an author removed a discussion or reply that others had answered. */
export const REMOVED_LABEL = "Removed by the author";
