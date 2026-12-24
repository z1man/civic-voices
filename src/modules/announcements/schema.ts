/**
 * Drizzle tables for the "announcements" module. Relative imports only (drizzle-kit loads this file outside
 * Next.js); re-exported from src/db/schema/index.ts.
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { AnnouncementAudience, AnnouncementCategory, AnnouncementStatus } from "./constants";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const at = (name: string) => timestamp(name, { withTimezone: true });

/**
 * Official club posts. A post is live while `status = 'published'`, `publish_at` has passed and `expires_at`
 * hasn't: `liveWhere` / `visibleTo` in visibility.ts are the only place that rule is written in SQL.
 *
 * Announcements belong to the club, so they outlive the account that wrote them (`author_id` drops to null).
 */
export const announcementsPosts = pgTable(
  "announcements_posts",
  {
    id: id(),
    /** Follows the title until the post first goes live, then never changes (links stay stable). */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Optional; empty shows the opening lines of the body. */
    summary: text("summary").notNull().default(""),
    /** Markdown. */
    body: text("body").notNull().default(""),
    category: text("category").$type<AnnouncementCategory>().notNull().default("news"),
    audience: text("audience").$type<AnnouncementAudience>().notNull().default("members"),
    status: text("status").$type<AnnouncementStatus>().notNull().default("draft"),
    /** When it goes (or went) live. On a draft: the date someone has in mind. */
    publishAt: at("publish_at"),
    expiresAt: at("expires_at"),
    pinned: boolean("pinned").notNull().default(false),
    /** Ask readers to confirm with "I've read this". */
    needsAck: boolean("needs_ack").notNull().default(false),
    /** `https:` or an in-app path, checked with `safeHttpsUrl` / `safeAppPath`. */
    linkUrl: text("link_url"),
    linkLabel: text("link_label"),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    /** Who last saved, published or scheduled it. The one-time notification skips this person. */
    editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
    /** Set in the same statement that claims the one-time notification, so it can only go out once. */
    notifiedAt: at("notified_at"),
    /** How many accounts that notification reached. */
    notifiedCount: integer("notified_count"),
    /** Set once an expired post's notifications were taken back (they would lead nowhere). */
    closedAt: at("closed_at"),
    /**
     * Set when staff ask everyone to confirm again. Read records from before this moment no longer count: for those
     * people the post is unread and unconfirmed (see `countedRead` in visibility.ts).
     */
    confirmSince: at("confirm_since"),
    /** The last time readers saw the text change after it went live ("Updated Jan 6"). */
    editedAt: at("edited_at"),
    /** Goes up with every staff change; a save based on an older version is refused. */
    version: integer("version").notNull().default(1),
    createdAt: at("created_at").defaultNow().notNull(),
    updatedAt: at("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("announcements_posts_slug_unique").on(t.slug),
    index("announcements_posts_live_idx").on(t.status, t.publishAt),
    index("announcements_posts_author_idx").on(t.authorId),
    index("announcements_posts_edited_by_idx").on(t.editedBy),
    check("announcements_posts_category_check", sql`${t.category} in ('news', 'reminder', 'deadline', 'celebration', 'safety')`),
    check("announcements_posts_audience_check", sql`${t.audience} in ('public', 'members', 'leaders')`),
    check("announcements_posts_status_check", sql`${t.status} in ('draft', 'published', 'archived')`),
    check("announcements_posts_published_check", sql`${t.status} = 'draft' or ${t.publishAt} is not null`),
    check("announcements_posts_dates_check", sql`${t.status} = 'draft' or ${t.expiresAt} is null or ${t.expiresAt} > ${t.publishAt}`),
    check("announcements_posts_link_check", sql`${t.linkLabel} is null or ${t.linkUrl} is not null`),
    check("announcements_posts_version_check", sql`${t.version} > 0`),
  ],
);

/** Who opened a post, and who confirmed it. Private: staff see totals, and names only for missing confirmations. */
export const announcementsReads = pgTable(
  "announcements_reads",
  {
    id: id(),
    postId: text("post_id")
      .notNull()
      .references(() => announcementsPosts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    readAt: at("read_at").defaultNow().notNull(),
    acknowledgedAt: at("acknowledged_at"),
  },
  (t) => [uniqueIndex("announcements_reads_post_user_unique").on(t.postId, t.userId), index("announcements_reads_user_idx").on(t.userId)],
);

export type AnnouncementRow = typeof announcementsPosts.$inferSelect;
