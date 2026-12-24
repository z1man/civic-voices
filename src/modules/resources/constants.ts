/**
 * Resource library constants (client-safe): kinds, topics, sources, limits and labels. Type-only imports,
 * because drizzle-kit loads this file through `schema.ts`.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { ContentStatus } from "@/lib/moderation/types";
import type { Tone } from "@/lib/tones";

export const RESOURCE_KINDS = ["article", "video", "tool", "template", "guide", "website"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const KIND_META: Record<ResourceKind, { label: string; plural: string; hint: string }> = {
  article: { label: "Article", plural: "Articles", hint: "One page to read" },
  video: { label: "Video", plural: "Videos", hint: "Something to watch or listen to" },
  tool: { label: "Tool", plural: "Tools", hint: "An interactive page, game, or app" },
  template: { label: "Template", plural: "Templates", hint: "Something to fill in and use" },
  guide: { label: "Guide", plural: "Guides", hint: "Step-by-step help" },
  website: { label: "Website", plural: "Websites", hint: "A whole site worth exploring" },
};

/** Kinds that can be written here instead of linking to another site. */
export const PAGE_KINDS = ["guide", "template"] as const satisfies readonly ResourceKind[];

export const RESOURCE_TOPICS = ["writing", "speaking", "civics", "media", "service", "study"] as const;
export type ResourceTopic = (typeof RESOURCE_TOPICS)[number];

export const TOPIC_META: Record<
  ResourceTopic,
  { label: string; emoji: EmojiName; tone: Tone; blurb: string; /** Topic preselected by "Ask about this" in Q&A. */ qaTag: string }
> = {
  writing: { label: "Writing", emoji: "writing-hand", tone: "berry", blurb: "Essays, op-eds, and clear explanations", qaTag: "writing" },
  speaking: { label: "Speaking", emoji: "microphone", tone: "coral", blurb: "Speeches, nerves, and debate", qaTag: "speaking" },
  civics: { label: "Civics", emoji: "classical-building", tone: "teal", blurb: "How city, state, and national government work", qaTag: "civics" },
  media: { label: "Media literacy", emoji: "newspaper", tone: "sky", blurb: "Checking claims, sources, and images", qaTag: "other" },
  service: { label: "Service", emoji: "handshake", tone: "leaf", blurb: "Planning projects that help people", qaTag: "volunteering" },
  study: { label: "Study skills", emoji: "brain", tone: "grape", blurb: "Notes, research, and learning that lasts", qaTag: "other" },
};

/** `content`: the starter library in content/resources. `staff`: a club pick. `member`: shared by a member. */
export const RESOURCE_SOURCES = ["content", "staff", "member"] as const;
export type ResourceSource = (typeof RESOURCE_SOURCES)[number];

/** A link to another site, or a guide/template written here. */
export const RESOURCE_FORMATS = ["link", "page"] as const;
export type ResourceFormat = (typeof RESOURCE_FORMATS)[number];

/** The moderation statuses in library words. */
export const STATUS_LABELS: Record<ContentStatus, string> = {
  pending: "Awaiting approval",
  published: "In the library",
  hidden: "Archived",
  rejected: "Not approved",
};

/** Lists on the staff page. `check`: links nobody has opened for a while. */
export const STAFF_VIEWS = ["published", "picks", "pending", "check", "hidden", "rejected", "all"] as const;
export type StaffView = (typeof STAFF_VIEWS)[number];
export const STAFF_VIEW_LABELS: Record<StaffView, string> = {
  published: "In the library",
  picks: "Staff picks",
  pending: "Waiting",
  check: "Links to check",
  hidden: "Archived",
  rejected: "Not approved",
  all: "All",
};
export const SOURCE_LABELS: Record<ResourceSource, string> = { content: "Starter library", staff: "Club pick", member: "Shared by a member" };

export const MARK_KINDS = ["save", "helpful"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export const RESOURCE_SORTS = ["newest", "helpful"] as const;
export type ResourceSort = (typeof RESOURCE_SORTS)[number];
export const SORT_LABELS: Record<ResourceSort, string> = { newest: "Newest", helpful: "Most helpful" };

/** Moderation source type; also the report `targetType` and the reward `refType`. */
export const RESOURCE_TYPE = "resource";

/** Two people edited the same resource. The form keeps what was typed and shows this. */
export const EDIT_CONFLICT = "Someone else changed this resource after you opened it. Copy what you need, then reload the page.";

export const RESOURCE_LIMITS = {
  titleMin: 5,
  title: 120,
  descriptionMin: 20,
  description: 400,
  audience: 160,
  url: 600,
  bodyMin: 80,
  body: 20_000,
  note: 500,
  collectionTitle: 80,
  collectionDescription: 300,
  collectionItems: 24,
} as const;

export const LIBRARY_PAGE_SIZE = 24;
export const STAFF_PAGE_SIZE = 25;

/** A link nobody has checked for this many months is due for another look. */
export const RECHECK_AFTER_MONTHS = 6;

export const COLLECTION_EMOJIS = [
  "books",
  "microphone",
  "writing-hand",
  "classical-building",
  "newspaper",
  "handshake",
  "light-bulb",
  "brain",
  "megaphone",
  "speech-balloon",
  "globe",
  "compass",
  "ballot-box",
  "puzzle-piece",
  "open-book",
  "bullseye",
] as const satisfies readonly EmojiName[];

export const COLLECTION_TONES = ["leaf", "teal", "coral", "sun", "sky", "grape", "berry"] as const satisfies readonly Tone[];
