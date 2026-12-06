/**
 * Blog constants shared by the server, the editor and the public pages. Client-safe (no server imports).
 */
import type { Tone } from "@/lib/tones";

export const BLOG_POST_STATUSES = ["draft", "in_review", "changes_requested", "published", "declined"] as const;
export type BlogPostStatus = (typeof BLOG_POST_STATUSES)[number];

export const BLOG_STATUS_META: Record<BlogPostStatus, { label: string; description: string }> = {
  draft: { label: "Draft", description: "Only you can see it." },
  in_review: { label: "In review", description: "A student leader or the advisor is reading it." },
  changes_requested: { label: "Changes requested", description: "A reviewer left a note — edit it and submit again." },
  published: { label: "Published", description: "Live on the public club blog." },
  declined: { label: "Not published", description: "A reviewer decided not to publish this one." },
};

/** Where a post was started. The Writing Lab (M5) hands finished pieces over with `createBlogDraft`. */
export const BLOG_POST_SOURCES = ["studio", "writing_lab"] as const;
export type BlogPostSource = (typeof BLOG_POST_SOURCES)[number];

export const BLOG_LIMITS = {
  titleMin: 3,
  title: 120,
  excerpt: 220,
  body: 20_000,
  /** Plain-text characters a post needs before it can be submitted. */
  submitMinChars: 200,
  tags: 3,
  noteMin: 10,
  note: 1000,
  /** Unpublished drafts (draft + changes requested) one member can keep at a time. */
  openDrafts: 30,
} as const;

/** Reading speed used for "N min read". */
export const WORDS_PER_MINUTE = 200;

/** Public list layout: the first page shows a featured post + 9 cards, later pages 9 cards (3-column grid). */
export const FIRST_PAGE_SIZE = 10;
export const PAGE_SIZE = 9;

/**
 * Topics from a fixed list (no free-text tags on a public site written by minors). `PublicPostSummary.tags`
 * carries the labels; URLs and the database use the ids.
 */
export const BLOG_TAGS = [
  { id: "club-news", label: "Club news" },
  { id: "meeting-recap", label: "Meeting recap" },
  { id: "workshops", label: "Workshops" },
  { id: "writing", label: "Writing" },
  { id: "public-speaking", label: "Public speaking" },
  { id: "civics", label: "Civics" },
  { id: "community", label: "Community" },
  { id: "volunteering", label: "Volunteering" },
  { id: "student-voices", label: "Student voices" },
  { id: "tips", label: "Tips & how-tos" },
] as const;
export type BlogTag = (typeof BLOG_TAGS)[number];
export type BlogTagId = BlogTag["id"];
export const BLOG_TAG_IDS = BLOG_TAGS.map((tag) => tag.id) as [BlogTagId, ...BlogTagId[]];

/** Curated Fluent emoji covers (keys from `@/lib/emoji`). */
export const COVER_EMOJIS = [
  "newspaper",
  "memo",
  "writing-hand",
  "open-book",
  "books",
  "scroll",
  "microphone",
  "megaphone",
  "speech-balloon",
  "thought-balloon",
  "light-bulb",
  "classical-building",
  "ballot-box",
  "cityscape",
  "globe",
  "handshake",
  "people-hugging",
  "raising-hands",
  "seedling",
  "sunflower",
  "calendar",
  "party-popper",
  "trophy",
  "rocket",
] as const;
export type CoverEmoji = (typeof COVER_EMOJIS)[number];

export const DEFAULT_COVER: { emoji: CoverEmoji; tone: Tone } = { emoji: "memo", tone: "teal" };
export const WRITING_LAB_COVER: { emoji: CoverEmoji; tone: Tone } = { emoji: "writing-hand", tone: "berry" };

/** Author-facing hints for the automatic text checks (keys match `TextFlag` in `@/lib/moderation/filter`). */
export const FLAG_HINTS: Record<string, string> = {
  profanity: "Some words may not be right for a school blog.",
  email: "It looks like there's an email address.",
  phone: "It looks like there's a phone number.",
  address: "It looks like there's a street address.",
  social: "It looks like there's a social media handle or link.",
};

/** Short labels for the same flags (reviewer view). */
export const FLAG_LABELS: Record<string, string> = {
  profanity: "Inappropriate language",
  email: "Email address",
  phone: "Phone number",
  address: "Street address",
  social: "Social media handle",
};

export function flagLabel(flag: string): string {
  return FLAG_LABELS[flag] ?? flag.replace(/[_-]+/g, " ");
}

/** Review queue filters for /admin/blog (drafts are private to their writers, so they never appear). */
export const REVIEW_FILTERS = ["in_review", "changes_requested", "published", "declined"] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];
