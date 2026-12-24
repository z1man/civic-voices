/**
 * Drizzle tables for the resource library. Re-exported from src/db/schema/index.ts.
 * Relative imports only (drizzle-kit loads this file outside Next.js).
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import type { Tone } from "../../lib/tones";
import { MARK_KINDS, RESOURCE_KINDS, RESOURCE_SOURCES, RESOURCE_TOPICS, type MarkKind, type ResourceKind, type ResourceSource, type ResourceTopic } from "./constants";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const list = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(", "));

/**
 * One row per resource: a link to another site (`url`) or a guide/template written here (`body`), never both.
 * What a member shares starts as `pending`, always, and goes back to `pending` when its author edits it.
 */
export const resourcesItems = pgTable(
  "resources_items",
  {
    id: id(),
    /** The member who shared it (shown as "Shared by"). Null for club picks. */
    authorId: text("author_id").references(() => user.id, { onDelete: "cascade" }),
    /**
     * Whoever put the current link or text there: the author, the leader or advisor behind a club pick, or the
     * staff member who last replaced the link. Null for the starter library.
     */
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    kind: text("kind").$type<ResourceKind>().notNull(),
    topic: text("topic").$type<ResourceTopic>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    /** Who it's for, in a few words. */
    audience: text("audience").notNull().default(""),
    /** Https address on another site. */
    url: text("url"),
    /** `normalizeUrl(url)`: one row per page, whatever the tracking parameters, "www." or trailing slash. */
    urlKey: text("url_key"),
    /** Markdown for guides and templates written here. */
    body: text("body").notNull().default(""),
    status: text("status").$type<ContentStatus>().notNull().default("pending"),
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    /** Staff pick. Only published resources are featured. */
    featured: boolean("featured").notNull().default(false),
    featuredAt: timestamp("featured_at", { withTimezone: true }),
    source: text("source").$type<ResourceSource>().notNull(),
    /** Stable key in content/resources/library.json. */
    seedKey: text("seed_key"),
    /** "YYYY-MM": when someone on staff last opened the link and checked it. */
    verifiedAt: text("verified_at"),
    helpfulCount: integer("helpful_count").notNull().default(0),
    saveCount: integer("save_count").notNull().default(0),
    /** First approval: the reward, the badge and the "newest" order belong to this moment. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Last status decision by a person (null after an edit, and for the starter library). */
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    /** Last content edit. The seed never overwrites an edited resource. */
    editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("resources_items_url_key_unique").on(t.urlKey),
    uniqueIndex("resources_items_seed_key_unique").on(t.seedKey),
    index("resources_items_status_published_idx").on(t.status, t.publishedAt),
    index("resources_items_status_topic_idx").on(t.status, t.topic),
    index("resources_items_author_idx").on(t.authorId),
    index("resources_items_created_by_idx").on(t.createdBy),
    check("resources_items_kind_check", sql`${t.kind} in (${list(RESOURCE_KINDS)})`),
    check("resources_items_topic_check", sql`${t.topic} in (${list(RESOURCE_TOPICS)})`),
    check("resources_items_status_check", sql`${t.status} in ('pending', 'published', 'hidden', 'rejected')`),
    check("resources_items_source_check", sql`${t.source} in (${list(RESOURCE_SOURCES)})`),
    check("resources_items_format_check", sql`(${t.url} is null) = (${t.body} <> '') and (${t.url} is null) = (${t.urlKey} is null)`),
    check("resources_items_url_check", sql`${t.url} is null or ${t.url} like 'https://%'`),
    check("resources_items_author_check", sql`(${t.source} = 'member') = (${t.authorId} is not null)`),
    check("resources_items_featured_check", sql`not ${t.featured} or ${t.status} = 'published'`),
    check("resources_items_verified_check", sql`${t.verifiedAt} is null or ${t.verifiedAt} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
    check("resources_items_counts_check", sql`${t.helpfulCount} >= 0 and ${t.saveCount} >= 0`),
  ],
);

/** A member's private "Save" and their "Helpful" mark. Who marked what is never shown to anyone. */
export const resourcesMarks = pgTable(
  "resources_marks",
  {
    itemId: text("item_id").notNull().references(() => resourcesItems.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<MarkKind>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: "resources_marks_pk", columns: [t.itemId, t.userId, t.kind] }),
    index("resources_marks_user_kind_idx").on(t.userId, t.kind, t.createdAt),
    check("resources_marks_kind_check", sql`${t.kind} in (${list(MARK_KINDS)})`),
  ],
);

/** Hand-picked reading lists. Unpublished ones are drafts only staff can see. */
export const resourcesCollections = pgTable(
  "resources_collections",
  {
    id: id(),
    /** Used in /resources/collections/[slug]; never changes once created. */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    emoji: text("emoji").notNull().default("books"),
    tone: text("tone").$type<Tone>().notNull().default("leaf"),
    position: integer("position").notNull().default(0),
    published: boolean("published").notNull().default(false),
    /** `content` collections come with the site: staff can edit or unpublish them, not delete them. */
    source: text("source").$type<Exclude<ResourceSource, "member">>().notNull().default("staff"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    /** Last staff change to its text or its list. The seed leaves an edited collection alone. */
    editedBy: text("edited_by").references(() => user.id, { onDelete: "set null" }),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("resources_collections_slug_unique").on(t.slug),
    index("resources_collections_position_idx").on(t.published, t.position),
    check("resources_collections_source_check", sql`${t.source} in ('content', 'staff')`),
  ],
);

export const resourcesCollectionItems = pgTable(
  "resources_collection_items",
  {
    collectionId: text("collection_id").notNull().references(() => resourcesCollections.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull().references(() => resourcesItems.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    primaryKey({ name: "resources_collection_items_pk", columns: [t.collectionId, t.itemId] }),
    index("resources_collection_items_item_idx").on(t.itemId),
  ],
);
