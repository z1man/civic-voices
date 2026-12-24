import "server-only";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { canView, screenContent } from "@/lib/moderation";
import { CONTENT_STATUSES, statusAfterEdit, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion, contentVersion } from "@/lib/moderation/version";
import { notify } from "@/lib/notifications";
import { assertForumModerator, loadAccount, requireForumActor } from "./access";
import { FORUM_POST_TYPE, FORUM_THREAD_TYPE } from "./constants";
import { RETIRED_CATEGORIES } from "./content";
import { forumCategories, forumPosts, forumReactions, forumThreads } from "./schema";
import { canStartThreadIn, replyGate, replyHref, truncate } from "./service";
import {
  forumIdSchema,
  lockInputSchema,
  pinInputSchema,
  reactionInputSchema,
  replyEditSchema,
  replyInputSchema,
  threadEditSchema,
  threadInputSchema,
} from "./validation";

/**
 * Forum write services. Each one validates its input, reloads the acting account (a stale session
 * can't bypass a ban or consent change), authorizes, and runs in one transaction with its rewards,
 * notifications and audit entries. Server Actions in `actions.ts` add rate limits and revalidation.
 */

type Actor = Pick<SessionUser, "id">;
type Thread = typeof forumThreads.$inferSelect;
type Post = typeof forumPosts.$inferSelect;

export type Removal = "placeholder" | "deleted";

const unavailable = () => new UserFacingError("That discussion or reply isn't available.");

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockedThread(tx: Database, id: string): Promise<Thread> {
  const [thread] = await tx.select().from(forumThreads).where(eq(forumThreads.id, id)).for("update");
  if (!thread) throw unavailable();
  return thread;
}

/** Lock order everywhere: thread first, then the reply (keeps concurrent writers deadlock-free). */
async function lockedReply(tx: Database, id: string): Promise<{ thread: Thread; post: Post }> {
  const [found] = await tx.select({ threadId: forumPosts.threadId }).from(forumPosts).where(eq(forumPosts.id, id)).limit(1);
  if (!found) throw unavailable();
  const thread = await lockedThread(tx, found.threadId);
  const [post] = await tx.select().from(forumPosts).where(eq(forumPosts.id, id)).for("update");
  if (!post) throw unavailable();
  return { thread, post };
}

/** Recount published replies and the newest published activity after any reply change. */
async function refreshThreadStats(tx: Database, threadId: string): Promise<void> {
  const [stats] = await tx
    .select({
      replies: count(),
      latest: sql<Date | null>`max(${forumPosts.publishedAt})`.mapWith(forumPosts.publishedAt),
    })
    .from(forumPosts)
    .where(and(eq(forumPosts.threadId, threadId), eq(forumPosts.status, "published"), isNull(forumPosts.deletedAt)));
  const [thread] = await tx
    .select({ publishedAt: forumThreads.publishedAt, createdAt: forumThreads.createdAt })
    .from(forumThreads)
    .where(eq(forumThreads.id, threadId));
  if (!thread) return;
  const base = thread.publishedAt ?? thread.createdAt;
  const lastActivityAt = stats.latest && stats.latest > base ? stats.latest : base;
  await tx
    .update(forumThreads)
    .set({ replyCount: Number(stats.replies), lastActivityAt })
    .where(eq(forumThreads.id, threadId));
}

/** First publication of a thread: XP/coins once per thread + the "Conversation Starter" badge. */
async function rewardThread(tx: Database, thread: Pick<Thread, "id" | "authorId">): Promise<void> {
  await award(thread.authorId, REWARDS.forum_post, "forum_post", {
    db: tx,
    refType: FORUM_THREAD_TYPE,
    refId: thread.id,
    once: true,
  });
  await awardBadge(thread.authorId, "first-forum-post", { db: tx });
}

async function rewardReply(tx: Database, post: Pick<Post, "id" | "authorId">): Promise<void> {
  await award(post.authorId, REWARDS.forum_reply, "forum_reply", {
    db: tx,
    refType: FORUM_POST_TYPE,
    refId: post.id,
    once: true,
  });
  await awardBadge(post.authorId, "first-forum-post", { db: tx });
}

/** Tell the thread author about a newly published reply — never about their own reply or action. */
async function notifyThreadAuthor(tx: Database, thread: Thread, post: Post, actorId: string): Promise<void> {
  if (thread.deletedAt || thread.authorId === post.authorId || thread.authorId === actorId) return;
  const replier = await loadAccount(post.authorId, tx);
  await notify(
    thread.authorId,
    {
      type: "forum_reply",
      title: `New reply to “${truncate(thread.title, 80)}”`,
      body: replier ? `${replier.displayName} (@${replier.username}) joined your discussion.` : "Someone joined your discussion.",
      href: replyHref(thread.id, post.id),
      emoji: "speech-balloon",
    },
    { db: tx },
  );
}

// ---------------------------------------------------------------------------------------------
// Threads
// ---------------------------------------------------------------------------------------------

export async function createThread(viewer: Actor, input: unknown) {
  const data = validated(threadInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx, { posting: true });
    const [category] = await tx.select().from(forumCategories).where(eq(forumCategories.slug, data.category)).limit(1);
    if (!category || RETIRED_CATEGORIES.includes(category.slug)) throw new UserFacingError("Choose a category for your discussion.");
    if (!canStartThreadIn(actor, category)) {
      throw new UserFacingError(`Only the advisor and student leaders start discussions in ${category.name}.`);
    }
    const screening = await screenContent(actor, `${data.title}\n${data.body}`, { db: tx });
    const now = new Date();
    const published = screening.status === "published";
    const [thread] = await tx
      .insert(forumThreads)
      .values({
        categoryId: category.id,
        authorId: actor.id,
        title: data.title,
        body: data.body,
        status: screening.status,
        flags: screening.flags,
        // Staff-only categories start locked; moderators can unlock.
        locked: category.staffOnlyThreads,
        lastActivityAt: now,
        publishedAt: published ? now : null,
      })
      .returning();
    if (published) await rewardThread(tx, thread);
    return { id: thread.id, status: thread.status, categorySlug: category.slug };
  });
}

export async function updateThread(viewer: Actor, input: unknown) {
  const data = validated(threadEditSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx, { posting: true });
    const thread = await lockedThread(tx, data.id);
    if (thread.authorId !== actor.id || thread.deletedAt) throw unavailable();
    if (thread.title === data.title && thread.body === data.body) return { id: thread.id, status: thread.status };
    const screening = await screenContent(actor, `${data.title}\n${data.body}`, { db: tx });
    const status = statusAfterEdit(thread.status, screening.status);
    const now = new Date();
    const firstPublish = status === "published" && !thread.publishedAt;
    const [updated] = await tx
      .update(forumThreads)
      .set({
        title: data.title,
        body: data.body,
        status,
        flags: screening.flags,
        editedAt: now,
        updatedAt: now,
        ...(firstPublish ? { publishedAt: now, lastActivityAt: now } : {}),
      })
      .where(eq(forumThreads.id, thread.id))
      .returning();
    if (firstPublish) await rewardThread(tx, updated);
    return { id: updated.id, status: updated.status };
  });
}

/**
 * The author removes a thread. A published thread that classmates answered keeps its replies and
 * shows a "Removed by the author" placeholder (title and body are cleared); anything else is deleted.
 */
export async function deleteThread(viewer: Actor, input: unknown): Promise<{ removal: Removal; categorySlug: string | null }> {
  const id = validated(forumIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx);
    const thread = await lockedThread(tx, id);
    if (thread.authorId !== actor.id || thread.deletedAt) throw unavailable();
    const [category] = await tx
      .select({ slug: forumCategories.slug })
      .from(forumCategories)
      .where(eq(forumCategories.id, thread.categoryId));
    const [{ replies }] = await tx
      .select({ replies: count() })
      .from(forumPosts)
      .where(and(eq(forumPosts.threadId, id), eq(forumPosts.status, "published"), isNull(forumPosts.deletedAt)));
    const removal: Removal = thread.status === "published" && Number(replies) > 0 ? "placeholder" : "deleted";
    if (removal === "placeholder") {
      const now = new Date();
      await tx
        .update(forumThreads)
        .set({ title: "", body: "", flags: [], pinned: false, deletedAt: now, updatedAt: now })
        .where(eq(forumThreads.id, id));
      await tx.delete(forumReactions).where(and(eq(forumReactions.targetType, "thread"), eq(forumReactions.targetId, id)));
    } else {
      // Cascades to its replies and every reaction in the thread.
      await tx.delete(forumThreads).where(eq(forumThreads.id, id));
    }
    await audit(
      actor.id,
      "forum.thread_deleted",
      { targetType: FORUM_THREAD_TYPE, targetId: id, meta: { removal, status: thread.status, replies: Number(replies) } },
      { db: tx },
    );
    return { removal, categorySlug: category?.slug ?? null };
  });
}

// ---------------------------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------------------------

export async function createReply(viewer: Actor, input: unknown) {
  const data = validated(replyInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx, { posting: true });
    const thread = await lockedThread(tx, data.threadId);
    if (!canView(actor, thread)) throw unavailable();
    const gate = replyGate(thread);
    if (!gate.open) throw new UserFacingError(gate.reason);
    const screening = await screenContent(actor, data.body, { db: tx });
    const now = new Date();
    const published = screening.status === "published";
    const [post] = await tx
      .insert(forumPosts)
      .values({
        threadId: thread.id,
        authorId: actor.id,
        body: data.body,
        status: screening.status,
        flags: screening.flags,
        publishedAt: published ? now : null,
      })
      .returning();
    if (published) {
      await rewardReply(tx, post);
      await notifyThreadAuthor(tx, thread, post, actor.id);
      await refreshThreadStats(tx, thread.id);
    }
    return { id: post.id, status: post.status, threadId: thread.id };
  });
}

export async function updateReply(viewer: Actor, input: unknown) {
  const data = validated(replyEditSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx, { posting: true });
    const { thread, post } = await lockedReply(tx, data.id);
    if (post.authorId !== actor.id || post.deletedAt || thread.deletedAt || !canView(actor, thread)) throw unavailable();
    if (thread.locked) throw new UserFacingError("This discussion is locked, so replies can't be edited.");
    if (post.body === data.body) return { id: post.id, status: post.status, threadId: thread.id };
    const screening = await screenContent(actor, data.body, { db: tx });
    const status = statusAfterEdit(post.status, screening.status);
    const now = new Date();
    const firstPublish = status === "published" && !post.publishedAt;
    const [updated] = await tx
      .update(forumPosts)
      .set({
        body: data.body,
        status,
        flags: screening.flags,
        editedAt: now,
        updatedAt: now,
        ...(firstPublish ? { publishedAt: now } : {}),
      })
      .where(eq(forumPosts.id, post.id))
      .returning();
    if (firstPublish) {
      await rewardReply(tx, updated);
      await notifyThreadAuthor(tx, thread, updated, actor.id);
    }
    if (firstPublish || updated.status !== post.status) await refreshThreadStats(tx, thread.id);
    return { id: updated.id, status: updated.status, threadId: thread.id };
  });
}

/**
 * The author removes a reply. A published reply that later replies follow becomes a
 * "Removed by the author" placeholder (so the conversation still reads in order); otherwise it is
 * deleted. Removing the last reply of a removed thread deletes the thread too.
 */
export async function deleteReply(
  viewer: Actor,
  input: unknown,
): Promise<{ threadId: string; removal: Removal; threadDeleted: boolean }> {
  const id = validated(forumIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx);
    const { thread, post } = await lockedReply(tx, id);
    if (post.authorId !== actor.id || post.deletedAt) throw unavailable();
    const [{ later }] = await tx
      .select({ later: count() })
      .from(forumPosts)
      .where(
        and(
          eq(forumPosts.threadId, thread.id),
          eq(forumPosts.status, "published"),
          isNull(forumPosts.deletedAt),
          sql`(${forumPosts.createdAt}, ${forumPosts.id}) > (select p.created_at, p.id from forum_posts p where p.id = ${post.id})`,
        ),
      );
    const removal: Removal = post.status === "published" && Number(later) > 0 ? "placeholder" : "deleted";
    await tx.delete(forumReactions).where(and(eq(forumReactions.targetType, "post"), eq(forumReactions.targetId, id)));
    if (removal === "placeholder") {
      const now = new Date();
      await tx.update(forumPosts).set({ body: "", flags: [], deletedAt: now, updatedAt: now }).where(eq(forumPosts.id, id));
    } else {
      await tx.delete(forumPosts).where(eq(forumPosts.id, id));
    }
    let threadDeleted = false;
    if (thread.deletedAt) {
      const [{ remaining }] = await tx
        .select({ remaining: count() })
        .from(forumPosts)
        .where(and(eq(forumPosts.threadId, thread.id), isNull(forumPosts.deletedAt)));
      if (Number(remaining) === 0) {
        await tx.delete(forumThreads).where(eq(forumThreads.id, thread.id));
        threadDeleted = true;
      }
    }
    if (!threadDeleted) await refreshThreadStats(tx, thread.id);
    await audit(
      actor.id,
      "forum.post_deleted",
      { targetType: FORUM_POST_TYPE, targetId: id, meta: { threadId: thread.id, removal, status: post.status } },
      { db: tx },
    );
    return { threadId: thread.id, removal, threadDeleted };
  });
}

// ---------------------------------------------------------------------------------------------
// Reactions
// ---------------------------------------------------------------------------------------------

/**
 * Add or remove one of the four reactions (idempotent: `active` is the desired state). Only on
 * published, not-removed posts in a published thread the member can see. Locked threads still take
 * reactions — only replies are closed.
 */
export async function setReaction(viewer: Actor, input: unknown): Promise<{ active: boolean; count: number; threadId: string }> {
  const data = validated(reactionInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx, { posting: true });
    let thread: Thread | undefined;
    let target: { status: ContentStatus; deletedAt: Date | null } | undefined;
    if (data.targetType === "thread") {
      [thread] = await tx.select().from(forumThreads).where(eq(forumThreads.id, data.targetId)).limit(1);
      target = thread;
    } else {
      const [row] = await tx
        .select({ post: forumPosts, thread: forumThreads })
        .from(forumPosts)
        .innerJoin(forumThreads, eq(forumThreads.id, forumPosts.threadId))
        .where(eq(forumPosts.id, data.targetId))
        .limit(1);
      thread = row?.thread;
      target = row?.post;
    }
    if (!thread || !target || !canView(actor, thread)) throw unavailable();
    if (thread.status !== "published" || thread.deletedAt || target.status !== "published" || target.deletedAt) {
      throw new UserFacingError("Reactions open once a post is published.");
    }
    const match = and(
      eq(forumReactions.targetType, data.targetType),
      eq(forumReactions.targetId, data.targetId),
      eq(forumReactions.emoji, data.emoji),
    );
    if (data.active) {
      await tx
        .insert(forumReactions)
        .values({ threadId: thread.id, targetType: data.targetType, targetId: data.targetId, userId: actor.id, emoji: data.emoji })
        .onConflictDoNothing();
    } else {
      await tx.delete(forumReactions).where(and(match, eq(forumReactions.userId, actor.id)));
    }
    const [{ total }] = await tx.select({ total: count() }).from(forumReactions).where(match);
    return { active: data.active, count: Number(total), threadId: thread.id };
  });
}

// ---------------------------------------------------------------------------------------------
// Moderator tools
// ---------------------------------------------------------------------------------------------

export async function setThreadPinned(viewer: Actor, input: unknown): Promise<{ id: string; pinned: boolean }> {
  const data = validated(pinInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx);
    const thread = await lockedThread(tx, data.id);
    assertForumModerator(actor, thread.authorId);
    if (thread.deletedAt) throw unavailable();
    if (thread.pinned !== data.pinned) {
      await tx.update(forumThreads).set({ pinned: data.pinned, updatedAt: new Date() }).where(eq(forumThreads.id, thread.id));
      await audit(
        actor.id,
        data.pinned ? "forum.thread_pinned" : "forum.thread_unpinned",
        { targetType: FORUM_THREAD_TYPE, targetId: thread.id },
        { db: tx },
      );
    }
    return { id: thread.id, pinned: data.pinned };
  });
}

export async function setThreadLocked(viewer: Actor, input: unknown): Promise<{ id: string; locked: boolean }> {
  const data = validated(lockInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireForumActor(viewer, tx);
    const thread = await lockedThread(tx, data.id);
    assertForumModerator(actor, thread.authorId);
    if (thread.deletedAt) throw unavailable();
    if (thread.locked !== data.locked) {
      await tx.update(forumThreads).set({ locked: data.locked, updatedAt: new Date() }).where(eq(forumThreads.id, thread.id));
      await audit(
        actor.id,
        data.locked ? "forum.thread_locked" : "forum.thread_unlocked",
        { targetType: FORUM_THREAD_TYPE, targetId: thread.id },
        { db: tx },
      );
    }
    return { id: thread.id, locked: data.locked };
  });
}

/**
 * `ModerationSource.setStatus` for threads. Only updates this table (plus first-publication rewards);
 * `setContentStatus()` in `@/lib/moderation/queue` adds the audit entry and the author notification.
 * Re-checks the actor so a student leader can never moderate their own thread.
 */
export async function moderateThread(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  validated(forumIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireForumActor({ id: actorId }, tx);
    const thread = await lockedThread(tx, id);
    assertForumModerator(actor, thread.authorId);
    assertSameVersion(expectedVersion, contentVersion(thread.title, thread.body));
    const now = new Date();
    const firstPublish = status === "published" && !thread.publishedAt && !thread.deletedAt;
    await tx
      .update(forumThreads)
      .set({ status, updatedAt: now, ...(firstPublish ? { publishedAt: now, lastActivityAt: now } : {}) })
      .where(eq(forumThreads.id, id));
    if (firstPublish) await rewardThread(tx, thread);
  });
}

/** `ModerationSource.setStatus` for replies (see `moderateThread`). Approving notifies the thread author once. */
export async function moderatePost(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  validated(forumIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireForumActor({ id: actorId }, tx);
    const { thread, post } = await lockedReply(tx, id);
    assertForumModerator(actor, post.authorId);
    assertSameVersion(expectedVersion, contentVersion(post.body));
    const now = new Date();
    const firstPublish = status === "published" && !post.publishedAt && !post.deletedAt;
    await tx
      .update(forumPosts)
      .set({ status, updatedAt: now, ...(firstPublish ? { publishedAt: now } : {}) })
      .where(eq(forumPosts.id, id));
    if (firstPublish) {
      await rewardReply(tx, post);
      await notifyThreadAuthor(tx, thread, post, actor.id);
    }
    await refreshThreadStats(tx, thread.id);
  });
}
