import "server-only";

/**
 * CONTRACT STUB — the blog module agent replaces this with the real implementation.
 * Signatures are fixed (the public home page and hub use them).
 */

export type PublicPostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  /** Fluent emoji key (see `@/lib/emoji`). */
  coverEmoji: string;
  tone: "teal" | "coral" | "sun" | "leaf" | "sky" | "grape" | "berry" | "ink";
  tags: string[];
  authorName: string;
  publishedAt: Date;
  readingMinutes: number;
};

/** Published posts, newest first. Safe for public pages. */
export async function listPublishedPosts(opts?: { limit?: number; tag?: string }): Promise<PublicPostSummary[]> {
  void opts;
  return [];
}
