/**
 * Feedback module constants (client-safe): kinds, statuses, update kinds, limits and labels.
 */
import type { Tone } from "@/lib/tones";

export const FEEDBACK_KINDS = ["bug", "idea", "content", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_KIND_META: Record<FeedbackKind, { label: string; short: string; emoji: string; tone: Tone; hint: string }> = {
  bug: { label: "Something's broken", short: "Bug", emoji: "lady-beetle", tone: "coral", hint: "A page, button, or game didn't work the way you expected." },
  idea: { label: "An idea", short: "Idea", emoji: "light-bulb", tone: "sun", hint: "A feature, game, or change you'd love to see." },
  content: { label: "Content fix", short: "Content", emoji: "pencil", tone: "sky", hint: "A typo, a wrong fact, or a confusing lesson or question." },
  other: { label: "Something else", short: "Other", emoji: "speech-balloon", tone: "grape", hint: "A question, a thank-you, or anything else about the site." },
};

export const FEEDBACK_STATUSES = ["new", "acknowledged", "planned", "in_progress", "done", "declined"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const OPEN_FEEDBACK_STATUSES: readonly FeedbackStatus[] = ["new", "acknowledged", "planned", "in_progress"];

export const FEEDBACK_STATUS_META: Record<FeedbackStatus, { label: string; tone: Tone; description: string }> = {
  new: { label: "New", tone: "sun", description: "Waiting for the team to read it." },
  acknowledged: { label: "Seen", tone: "sky", description: "The team has read it." },
  planned: { label: "Planned", tone: "grape", description: "It's on the list." },
  in_progress: { label: "In progress", tone: "teal", description: "Someone is working on it." },
  done: { label: "Done", tone: "leaf", description: "Fixed or shipped." },
  declined: { label: "Closed", tone: "ink", description: "Not planned right now." },
};

export const REPLY_AUTHOR_KINDS = ["member", "staff", "agent"] as const;
export type ReplyAuthorKind = (typeof REPLY_AUTHOR_KINDS)[number];

export const UPDATE_KINDS = ["new", "improved", "fixed"] as const;
export type UpdateKind = (typeof UPDATE_KINDS)[number];
export const UPDATE_KIND_META: Record<UpdateKind, { label: string; tone: Tone; emoji: string }> = {
  new: { label: "New", tone: "teal", emoji: "sparkles" },
  improved: { label: "Improved", tone: "sky", emoji: "rocket" },
  fixed: { label: "Fixed", tone: "leaf", emoji: "check-mark" },
};

export const UPDATE_STATUSES = ["draft", "published"] as const;
export type UpdateStatus = (typeof UPDATE_STATUSES)[number];

/** How AI-written replies and updates are labeled everywhere. */
export const AGENT_LABEL = "AI dev assistant";
export const STAFF_LABEL = "Club team";

export const FEEDBACK_LIMITS = {
  title: 120,
  bodyMin: 10,
  body: 4000,
  reply: 4000,
  pagePath: 300,
  updateTitle: 120,
  updateBody: 8000,
  updateItems: 20,
} as const;

/** Device details a member can attach (no query strings, no identifiers). */
export type FeedbackContext = {
  viewport?: string;
  theme?: "light" | "dark";
  reducedMotion?: boolean;
  userAgent?: string;
  appVersion?: string;
};
