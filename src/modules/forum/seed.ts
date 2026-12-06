import { eq } from "drizzle-orm";
import type { SeedContext } from "@/lib/seed/types";
import { DEMO_WELCOME, FORUM_CATEGORIES } from "./content";
import { forumCategories, forumPosts, forumReactions, forumThreads } from "./schema";

/**
 * Idempotent forum seed. Every environment: the seven categories (by slug — existing rows are never
 * overwritten). Development with demo accounts: a welcome thread in Introductions by leader_demo with
 * one reply from member_demo.
 */
export async function seed({ db, env, demo, log }: SeedContext): Promise<void> {
  const inserted = await db
    .insert(forumCategories)
    .values(FORUM_CATEGORIES.map((category) => ({ ...category })))
    .onConflictDoNothing({ target: forumCategories.slug })
    .returning({ slug: forumCategories.slug });
  log(`${FORUM_CATEGORIES.length} forum categories ready (${inserted.length} new).`);

  const leaderId = demo.leaderId;
  const memberId = demo.memberId;
  if (env !== "development" || !leaderId || !memberId) return;

  const [introductions] = await db
    .select({ id: forumCategories.id })
    .from(forumCategories)
    .where(eq(forumCategories.slug, "introductions"))
    .limit(1);
  const [existing] = await db
    .select({ id: forumThreads.id })
    .from(forumThreads)
    .where(eq(forumThreads.id, DEMO_WELCOME.threadId))
    .limit(1);
  if (!introductions || existing) return;

  const startedAt = new Date(Date.now() - 2 * 3_600_000);
  const repliedAt = new Date(Date.now() - 45 * 60_000);
  await db.transaction(async (tx) => {
    await tx.insert(forumThreads).values({
      id: DEMO_WELCOME.threadId,
      categoryId: introductions.id,
      authorId: leaderId,
      title: DEMO_WELCOME.title,
      body: DEMO_WELCOME.body,
      status: "published",
      replyCount: 1,
      publishedAt: startedAt,
      lastActivityAt: repliedAt,
      createdAt: startedAt,
      updatedAt: startedAt,
    });
    await tx.insert(forumPosts).values({
      id: DEMO_WELCOME.replyId,
      threadId: DEMO_WELCOME.threadId,
      authorId: memberId,
      body: DEMO_WELCOME.reply,
      status: "published",
      publishedAt: repliedAt,
      createdAt: repliedAt,
      updatedAt: repliedAt,
    });
    await tx
      .insert(forumReactions)
      .values({
        threadId: DEMO_WELCOME.threadId,
        targetType: "thread",
        targetId: DEMO_WELCOME.threadId,
        userId: memberId,
        emoji: "party-popper",
      })
      .onConflictDoNothing();
  });
  log("Forum demo: welcome thread by leader_demo with a reply from member_demo.");
}
