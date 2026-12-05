/** Moderation contracts shared by every module with user-generated content. Client-safe. */

export const CONTENT_STATUSES = ["pending", "published", "hidden", "rejected"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  pending: "Awaiting approval",
  published: "Published",
  hidden: "Hidden",
  rejected: "Not approved",
};

/** One item in the admin moderation queue. */
export type ModerationItem = {
  id: string;
  /** Matches the owning ModerationSource.type, e.g. "forum_post". */
  type: string;
  title: string;
  excerpt: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
  status: ContentStatus;
  /** Link to view the item in context. */
  href: string;
  /** Word-filter hits or other automatic flags. */
  flags?: string[];
};

/** Each UGC module exports `moderationSources: ModerationSource[]` from `src/modules/<id>/moderation.ts`. */
export type ModerationSource = {
  /** Unique key, e.g. "forum_thread", "forum_post", "qa_answer". Also used as report targetType. */
  type: string;
  /** Human label, e.g. "Forum replies". */
  label: string;
  listPending(limit?: number): Promise<ModerationItem[]>;
  countPending(): Promise<number>;
  /** Load a single item (any status) — used to show reported content. */
  getItem(id: string): Promise<ModerationItem | null>;
  setStatus(id: string, status: ContentStatus, actorId: string, note?: string): Promise<void>;
};

export const REPORT_REASONS = [
  { id: "unkind", label: "Unkind or bullying" },
  { id: "unsafe", label: "Unsafe or worrying" },
  { id: "personal-info", label: "Shares personal information" },
  { id: "spam", label: "Spam or off-topic" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
