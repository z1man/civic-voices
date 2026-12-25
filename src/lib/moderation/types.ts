/** Moderation contracts shared by every module with user-generated content. Client-safe. */

export const CONTENT_STATUSES = ["pending", "published", "hidden", "rejected"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  pending: "Awaiting approval",
  published: "Published",
  hidden: "Hidden",
  rejected: "Not approved",
};

/**
 * Status after an author's edit. Once something isn't published (it waits, was hidden or was turned down), only a
 * moderator's approval publishes it: editing twice never brings it back unread. New content passes no previous status.
 */
export function statusAfterEdit(previous: ContentStatus | null | undefined, screened: ContentStatus): ContentStatus {
  return previous && previous !== "published" ? "pending" : screened;
}

/** One item in the admin moderation queue. */
export type ModerationItem = {
  id: string;
  /** Matches the owning ModerationSource.type, e.g. "forum_post". */
  type: string;
  title: string;
  excerpt: string;
  /** Everything the author wrote, when it is longer than the excerpt (the queue offers it before approving). */
  fullText?: string;
  /** `contentVersion(...)` of that text, so approving something that changed meanwhile is refused. */
  version?: string;
  authorId: string;
  authorName: string;
  /** Whose work it is about, when that isn't the author (feedback on someone's draft or speech). */
  subjectId?: string;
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
  /**
   * Change the status. `expectedVersion` is what the moderator read when approving: compare it with the row after
   * locking it (`assertSameVersion` in `version.ts`).
   */
  setStatus(id: string, status: ContentStatus, actorId: string, note?: string, expectedVersion?: string): Promise<void>;
  /** What the author is told on approval, after the item's title, when "Your post is live" would be wrong (e.g. private speech logs). */
  approvedNotice?: { title: string; body: string };
};

/** What a reported item said when the report was filed. Closing the report clears the words and keeps the ids. */
export type ReportSnapshot = { title: string; text: string; authorId: string; authorName: string; subjectId?: string };

export const REPORT_REASONS = [
  { id: "unkind", label: "Unkind or bullying" },
  { id: "unsafe", label: "Unsafe or worrying" },
  { id: "personal-info", label: "Shares personal information" },
  { id: "spam", label: "Spam or off-topic" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
