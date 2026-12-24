import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { auditLog, ledger, notifications, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { listQueue, setContentStatus } from "@/lib/moderation/queue";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { DEMO_WELCOME, FORUM_CATEGORIES } from "../content";
import { moderationSources } from "../moderation";
import {
  createReply,
  createThread,
  deleteReply,
  deleteThread,
  moderateThread,
  setReaction,
  setThreadLocked,
  setThreadPinned,
  updateReply,
  updateThread,
} from "../mutations";
import {
  countPendingForReview,
  getRecentDiscussions,
  getThread,
  listCategories,
  listCategoryThreads,
  listPostableCategories,
  listReplies,
  searchThreads,
} from "../queries";
import { forumCategories, forumPosts, forumReactions, forumThreads } from "../schema";
import { seed } from "../seed";

const t = setupTestDb();
const sources = { sources: moderationSources };

beforeEach(async () => {
  await setTestSetting(t.db, "premoderation", false);
  await t.db.insert(forumCategories).values([
    { slug: "lounge", name: "Lounge", description: "Friendly chat", emoji: "hot-beverage", tone: "teal", sort: 10 },
    { slug: "club-desk", name: "Club desk", description: "From the leaders", emoji: "megaphone", tone: "coral", sort: 1, staffOnlyThreads: true },
  ]);
});

const threadInput = (changes: Record<string, unknown> = {}) => ({
  category: "lounge",
  title: "What helps you feel calm before a speech?",
  body: "I get nervous before speaking. What do you do to feel calm and ready?",
  ...changes,
});

async function categoryId(slug: string) {
  const [row] = await t.db.select({ id: forumCategories.id }).from(forumCategories).where(eq(forumCategories.slug, slug));
  return row.id;
}

const rewards = (userId: string, reason: string) =>
  t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));

const replyNotifications = (userId: string) =>
  t.db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, "forum_reply")));

async function publishedThread(author: SessionUser, changes: Record<string, unknown> = {}) {
  const thread = await createThread(author, threadInput(changes));
  expect(thread.status).toBe("published");
  return thread;
}

describe("visibility", () => {
  it("shows a pre-moderated thread only to its author and moderators", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const author = await createTestUser(t.db);
    const classmate = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const guest = await createTestUser(t.db, { role: "guest" });
    const thread = await createThread(author, threadInput());
    expect(thread.status).toBe("pending");

    const lounge = await categoryId("lounge");
    expect((await getThread(author, thread.id))?.status).toBe("pending");
    expect(await getThread(leader, thread.id)).not.toBeNull();
    expect(await getThread(classmate, thread.id)).toBeNull();
    expect(await getThread(guest, thread.id)).toBeNull();
    expect((await listCategoryThreads(author, lounge)).threads).toHaveLength(1);
    expect((await listCategoryThreads(classmate, lounge)).threads).toHaveLength(0);
    expect((await listCategoryThreads(leader, lounge)).threads).toHaveLength(1);
    const counts = await listCategories(classmate);
    expect(counts.find((category) => category.slug === "lounge")).toMatchObject({ threadCount: 0, latest: null });

    // Search and the hub widget are published-only, even for the author.
    expect((await searchThreads(author, "nervous")).total).toBe(0);
    expect(await getRecentDiscussions(author)).toHaveLength(0);
  });

  it("keeps pending replies private and out of the reply count", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db);
    const classmate = await createTestUser(t.db);
    const thread = await publishedThread(author);
    await setTestSetting(t.db, "premoderation", true);
    const reply = await createReply(replier, { threadId: thread.id, body: "Deep breaths and a sip of water help me." });
    expect(reply.status).toBe("pending");
    expect((await listReplies(replier, thread.id)).replies.map((item) => item.id)).toEqual([reply.id]);
    expect((await listReplies(classmate, thread.id)).replies).toHaveLength(0);
    expect((await listReplies(author, thread.id)).replies).toHaveLength(0);
    expect((await getThread(author, thread.id))?.replyCount).toBe(0);
    expect(await replyNotifications(author.id)).toHaveLength(0);
  });

  it("hides moderated content from members but not from its author", async () => {
    const author = await createTestUser(t.db);
    const classmate = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const thread = await publishedThread(author);
    await setContentStatus(leader, "forum_thread", thread.id, "hidden", "Off-topic", sources);
    expect(await getThread(classmate, thread.id)).toBeNull();
    expect((await getThread(author, thread.id))?.status).toBe("hidden");
    expect((await searchThreads(classmate, "calm")).total).toBe(0);
    const [entry] = await t.db.select().from(auditLog).where(eq(auditLog.action, "content.status_changed"));
    expect(entry).toMatchObject({ actorId: leader.id, targetType: "forum_thread", targetId: thread.id });
  });
});

describe("permissions", () => {
  it("blocks guests, consent-pending and banned accounts from posting and reacting", async () => {
    const author = await createTestUser(t.db);
    const thread = await publishedThread(author);
    for (const options of [{ role: "guest" as const }, { consentStatus: "pending" as const }, { banned: true }]) {
      const actor = await createTestUser(t.db, options);
      await expect(createThread(actor, threadInput())).rejects.toThrow();
      await expect(createReply(actor, { threadId: thread.id, body: "Hello!" })).rejects.toThrow();
      await expect(
        setReaction(actor, { targetType: "thread", targetId: thread.id, emoji: "thumbs-up", active: true }),
      ).rejects.toThrow();
    }
    const pending = await createTestUser(t.db, { consentStatus: "pending" });
    await expect(createThread(pending, threadInput())).rejects.toThrow("parent");
    expect(await t.db.select().from(forumThreads)).toHaveLength(1);
    expect(await t.db.select().from(forumPosts)).toHaveLength(0);
  });

  it("reloads the account, so a stale session can't post after consent is revoked", async () => {
    const author = await createTestUser(t.db);
    const thread = await publishedThread(author);
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, author.id));
    await expect(updateThread(author, { id: thread.id, title: "New title here", body: "A brand new body text." })).rejects.toThrow(
      "parent",
    );
    // Removing your own words is always allowed.
    await deleteThread(author, thread.id);
    expect(await t.db.select().from(forumThreads)).toHaveLength(0);
  });

  it("lets only staff start threads in staff-only categories, which start locked", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    await expect(createThread(member, threadInput({ category: "club-desk" }))).rejects.toThrow("Only the advisor");
    expect((await listPostableCategories(member)).map((category) => category.slug)).toEqual(["lounge"]);
    expect((await listPostableCategories(leader)).map((category) => category.slug)).toEqual(["club-desk", "lounge"]);

    const announcement = await createThread(leader, threadInput({ category: "club-desk", title: "Meeting moved to the library" }));
    const detail = await getThread(member, announcement.id);
    expect(detail).toMatchObject({ status: "published", locked: true });
    await expect(createReply(member, { threadId: announcement.id, body: "Thanks!" })).rejects.toThrow("locked");
    // Reactions still work on locked threads.
    const reaction = await setReaction(member, { targetType: "thread", targetId: announcement.id, emoji: "party-popper", active: true });
    expect(reaction).toMatchObject({ active: true, count: 1 });
  });

  it("keeps the retired Announcements board readable but takes no new threads there", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const [board] = await t.db.insert(forumCategories).values({ slug: "announcements", name: "Announcements", sort: 0, staffOnlyThreads: true }).returning();
    const slugs = async () => (await listCategories(leader)).map((category) => category.slug);
    expect(await slugs()).toEqual(["club-desk", "lounge"]);
    await expect(createThread(leader, threadInput({ category: "announcements" }))).rejects.toThrow("Choose a category");

    await t.db.insert(forumThreads).values({ categoryId: board.id, authorId: leader.id, title: "Old news", body: "Still here.", status: "published" });
    expect(await slugs()).toEqual(["announcements", "club-desk", "lounge"]);
    expect((await listPostableCategories(leader)).map((category) => category.slug)).toEqual(["club-desk", "lounge"]);
  });

  it("closes replies on locked, pending and removed threads", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const thread = await publishedThread(author);
    await setThreadLocked(admin, { id: thread.id, locked: true });
    await expect(createReply(replier, { threadId: thread.id, body: "Late reply" })).rejects.toThrow("locked");
    await expect(createReply(admin, { threadId: thread.id, body: "Staff reply" })).rejects.toThrow("locked");
    await setThreadLocked(admin, { id: thread.id, locked: false });
    await createReply(replier, { threadId: thread.id, body: "Now it works." });

    await setTestSetting(t.db, "premoderation", true);
    const pendingThread = await createThread(author, threadInput({ title: "Pending thread" }));
    await expect(createReply(author, { threadId: pendingThread.id, body: "Bump" })).rejects.toThrow("approves");
    await expect(createReply(replier, { threadId: pendingThread.id, body: "Hi" })).rejects.toThrow("isn't available");
  });

  it("keeps other members out of edits and deletes", async () => {
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const thread = await publishedThread(author);
    const reply = await createReply(author, { threadId: thread.id, body: "Adding a detail." });
    for (const actor of [other, leader]) {
      await expect(updateThread(actor, { id: thread.id, title: "Hijacked title", body: "Hijacked body text" })).rejects.toThrow(
        "isn't available",
      );
      await expect(deleteThread(actor, thread.id)).rejects.toThrow("isn't available");
      await expect(updateReply(actor, { id: reply.id, body: "Changed" })).rejects.toThrow("isn't available");
      await expect(deleteReply(actor, reply.id)).rejects.toThrow("isn't available");
    }
  });

  it("never lets a student leader moderate their own post — only the advisor", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const otherLeader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    await setTestSetting(t.db, "premoderation", true);
    const flagged = await createThread(leader, threadInput({ body: "Text me at 425-555-0123 if you want to practice." }));
    expect(flagged.status).toBe("pending");

    await expect(setContentStatus(leader, "forum_thread", flagged.id, "published", undefined, sources)).rejects.toThrow(
      "own posts",
    );
    await expect(moderateThread(flagged.id, "published", leader.id)).rejects.toThrow("own posts");
    await expect(setThreadPinned(leader, { id: flagged.id, pinned: true })).rejects.toThrow("own posts");
    await expect(setThreadLocked(leader, { id: flagged.id, locked: true })).rejects.toThrow("own posts");
    expect((await listQueue(leader, sources)).map((item) => item.id)).not.toContain(flagged.id);
    expect((await listQueue(otherLeader, sources)).map((item) => item.id)).toContain(flagged.id);

    const ownAdminThread = await createThread(admin, threadInput({ title: "Advisor note" }));
    await setThreadPinned(admin, { id: ownAdminThread.id, pinned: true });
    await setContentStatus(admin, "forum_thread", ownAdminThread.id, "hidden", undefined, sources);
    expect((await getThread(admin, ownAdminThread.id))).toMatchObject({ pinned: true, status: "hidden" });

    const member = await createTestUser(t.db);
    await expect(setThreadPinned(member, { id: ownAdminThread.id, pinned: false })).rejects.toThrow("Only moderators");
  });
});

describe("moderation sources", () => {
  it("brings hidden text back only after a moderator read it, whatever its author edits meanwhile", async () => {
    const author = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const thread = await publishedThread(author);
    const [threads] = moderationSources;
    const { title } = threadInput();
    await setContentStatus(leader, "forum_thread", thread.id, "hidden", undefined, sources);
    expect(await updateThread(author, { id: thread.id, title, body: "A first rewrite of my question about nerves." })).toMatchObject({ status: "pending" });
    const read = (await threads.getItem(thread.id))!.version;
    expect(await updateThread(author, { id: thread.id, title, body: "A second rewrite of my question about nerves." })).toMatchObject({ status: "pending" });

    // The edit landed between the queue's first check and the lock on the row.
    await expect(threads.setStatus(thread.id, "published", leader.id, undefined, read)).rejects.toThrow("changed this after you opened it");
    const latest = (await threads.getItem(thread.id))!.version;
    await threads.setStatus(thread.id, "published", leader.id, undefined, latest);
    expect((await getThread(author, thread.id))?.status).toBe("published");
  });

  it("lists pending threads and replies with their real authors and context links", async () => {
    const author = await createTestUser(t.db, { displayName: "Maya R." });
    const thread = await publishedThread(author);
    await setTestSetting(t.db, "premoderation", true);
    const reply = await createReply(author, { threadId: thread.id, body: "One more idea." });
    const [threads, posts] = moderationSources;
    expect(await threads.countPending()).toBe(0);
    expect(await posts.countPending()).toBe(1);
    const [item] = await posts.listPending();
    expect(item).toMatchObject({
      id: reply.id,
      type: "forum_post",
      authorId: author.id,
      authorName: "Maya R.",
      status: "pending",
      href: `/forum/t/${thread.id}?post=${reply.id}#post-${reply.id}`,
    });
    expect(await threads.getItem(thread.id)).toMatchObject({ authorId: author.id, status: "published", href: `/forum/t/${thread.id}` });
  });

  it("counts waiting posts for moderators like the shared queue does", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    await createThread(member, threadInput());
    await createThread(leader, threadInput({ body: "Call me at 425-555-0123 to practice together." }));
    expect(await countPendingForReview(member)).toBe(0);
    expect(await countPendingForReview(leader)).toBe(1);
    expect(await countPendingForReview(admin)).toBe(2);
  });
});

describe("rewards and notifications", () => {
  it("rewards a thread once, on first publication, with the first-post badge", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const author = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const thread = await createThread(author, threadInput());
    expect(await rewards(author.id, "forum_post")).toHaveLength(0);

    await setContentStatus(leader, "forum_thread", thread.id, "published", undefined, sources);
    await setContentStatus(leader, "forum_thread", thread.id, "hidden", undefined, sources);
    await setContentStatus(leader, "forum_thread", thread.id, "published", undefined, sources);
    await updateThread(author, { id: thread.id, title: "Calm before a speech", body: "Edited body with more detail." });
    const rows = await rewards(author.id, "forum_post");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 3, refType: "forum_thread", refId: thread.id });
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.userId, author.id));
    expect(badges.map((badge) => badge.badgeId)).toContain("first-forum-post");
  });

  it("notifies the thread author about each new published reply, never about their own", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db, { displayName: "Leo K." });
    const thread = await publishedThread(author);

    await createReply(author, { threadId: thread.id, body: "Adding my own thought." });
    expect(await replyNotifications(author.id)).toHaveLength(0);

    const reply = await createReply(replier, { threadId: thread.id, body: "I picture the audience as friends." });
    const [notice] = await replyNotifications(author.id);
    expect(notice).toMatchObject({ href: `/forum/t/${thread.id}?post=${reply.id}#post-${reply.id}` });
    expect(notice.body).toContain("Leo K.");
    expect(await replyNotifications(replier.id)).toHaveLength(0);
    expect(await rewards(replier.id, "forum_reply")).toHaveLength(1);
    expect((await getThread(author, thread.id))?.replyCount).toBe(2);
  });

  it("rewards and notifies a pre-moderated reply once, when a moderator approves it", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const thread = await publishedThread(author);
    await setTestSetting(t.db, "premoderation", true);
    const reply = await createReply(replier, { threadId: thread.id, body: "Practice in front of a mirror!" });
    expect(await rewards(replier.id, "forum_reply")).toHaveLength(0);

    await setContentStatus(leader, "forum_post", reply.id, "published", undefined, sources);
    await setContentStatus(leader, "forum_post", reply.id, "hidden", undefined, sources);
    expect((await getThread(author, thread.id))?.replyCount).toBe(0);
    await setContentStatus(leader, "forum_post", reply.id, "published", undefined, sources);

    expect(await rewards(replier.id, "forum_reply")).toHaveLength(1);
    expect(await replyNotifications(author.id)).toHaveLength(1);
    expect((await getThread(author, thread.id))?.replyCount).toBe(1);
  });

  it("doesn't notify a moderator who approves a reply in their own thread", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const replier = await createTestUser(t.db);
    const thread = await publishedThread(admin);
    await setTestSetting(t.db, "premoderation", true);
    const reply = await createReply(replier, { threadId: thread.id, body: "Great question!" });
    await setContentStatus(admin, "forum_post", reply.id, "published", undefined, sources);
    expect(await replyNotifications(admin.id)).toHaveLength(0);
  });
});

describe("removing posts", () => {
  it("deletes a thread without replies and leaves a placeholder when classmates replied", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db);
    const lonely = await publishedThread(author, { title: "Nobody answered yet" });
    expect(await deleteThread(author, lonely.id)).toMatchObject({ removal: "deleted", categorySlug: "lounge" });
    expect(await getThread(author, lonely.id)).toBeNull();

    const busy = await publishedThread(author);
    await createReply(replier, { threadId: busy.id, body: "Here's my answer." });
    await setReaction(replier, { targetType: "thread", targetId: busy.id, emoji: "thumbs-up", active: true });
    expect(await deleteThread(author, busy.id)).toMatchObject({ removal: "placeholder" });
    const removed = await getThread(replier, busy.id);
    expect(removed).toMatchObject({ title: "", body: "", author: null });
    expect(removed?.deletedAt).toBeInstanceOf(Date);
    expect((await listReplies(replier, busy.id)).replies).toHaveLength(1);
    const [row] = await t.db.select().from(forumThreads).where(eq(forumThreads.id, busy.id));
    expect(row).toMatchObject({ title: "", body: "" });
    expect(await t.db.select().from(forumReactions)).toHaveLength(0);
    await expect(createReply(replier, { threadId: busy.id, body: "Anyone?" })).rejects.toThrow("removed");
    expect((await searchThreads(replier, "answer")).total).toBe(0);

    // When the last reply goes too, the empty shell is deleted.
    const [reply] = (await listReplies(replier, busy.id)).replies;
    expect(await deleteReply(replier, reply.id)).toMatchObject({ threadDeleted: true });
    expect(await t.db.select().from(forumThreads).where(eq(forumThreads.id, busy.id))).toHaveLength(0);
  });

  it("keeps the conversation in order when a middle reply is removed", async () => {
    const author = await createTestUser(t.db);
    const first = await createTestUser(t.db);
    const second = await createTestUser(t.db);
    const thread = await publishedThread(author);
    const middle = await createReply(first, { threadId: thread.id, body: "First reply" });
    const last = await createReply(second, { threadId: thread.id, body: "Second reply" });

    expect(await deleteReply(first, middle.id)).toMatchObject({ removal: "placeholder" });
    expect(await deleteReply(second, last.id)).toMatchObject({ removal: "deleted" });
    const { replies } = await listReplies(author, thread.id);
    expect(replies).toHaveLength(1);
    expect(replies[0]).toMatchObject({ id: middle.id, deleted: true, body: "", author: null });
    expect((await getThread(author, thread.id))?.replyCount).toBe(0);
    await expect(updateReply(first, { id: middle.id, body: "Back again" })).rejects.toThrow("isn't available");
    const audits = await t.db.select().from(auditLog).where(eq(auditLog.action, "forum.post_deleted"));
    expect(audits).toHaveLength(2);
  });
});

describe("reactions", () => {
  it("toggles idempotently and reports counts with the viewer's own reactions", async () => {
    const author = await createTestUser(t.db);
    const fans = [await createTestUser(t.db), await createTestUser(t.db)];
    const thread = await publishedThread(author);
    const target = { targetType: "thread" as const, targetId: thread.id, emoji: "light-bulb" as const };
    for (const fan of fans) await setReaction(fan, { ...target, active: true });
    expect(await setReaction(fans[0], { ...target, active: true })).toMatchObject({ active: true, count: 2 });
    expect((await getThread(fans[0], thread.id))?.reactions).toMatchObject({ mine: ["light-bulb"], counts: { "light-bulb": 2 } });
    expect((await getThread(author, thread.id))?.reactions.mine).toEqual([]);
    expect(await setReaction(fans[0], { ...target, active: false })).toMatchObject({ active: false, count: 1 });
    expect(await setReaction(fans[0], { ...target, active: false })).toMatchObject({ active: false, count: 1 });
    await expect(setReaction(fans[0], { ...target, emoji: "fire", active: true })).rejects.toThrow();
  });

  it("only allows reactions on published posts the member can see", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const pending = await createThread(author, threadInput());
    await expect(
      setReaction(author, { targetType: "thread", targetId: pending.id, emoji: "thumbs-up", active: true }),
    ).rejects.toThrow("published");
    await expect(
      setReaction(other, { targetType: "thread", targetId: pending.id, emoji: "thumbs-up", active: true }),
    ).rejects.toThrow("isn't available");
  });
});

describe("search", () => {
  it("matches titles, bodies and replies literally and snippets the reply that matched", async () => {
    const author = await createTestUser(t.db);
    const replier = await createTestUser(t.db);
    const thread = await publishedThread(author, { title: "Ideas for the food drive", body: "Where should we put the collection boxes?" });
    await createReply(replier, { threadId: thread.id, body: "The library lobby gets lots of visitors on weekends." });
    await publishedThread(author, { title: "100% ready for Tuesday", body: "Who else practiced their speech twice this week?" });

    const byReply = await searchThreads(replier, "LIBRARY");
    expect(byReply.results).toHaveLength(1);
    expect(byReply.results[0]).toMatchObject({ id: thread.id, snippetSource: "reply" });
    expect(byReply.results[0].snippet).toContain("library lobby");

    expect((await searchThreads(replier, "100%")).total).toBe(1);
    // Wildcards are literal: "%" only finds the title that really contains a percent sign.
    expect((await searchThreads(replier, "%")).total).toBe(1);
    expect((await searchThreads(replier, "_")).total).toBe(0);
    expect((await searchThreads(replier, "boxes")).results[0]).toMatchObject({ snippetSource: "discussion" });
    expect((await searchThreads(replier, "food", { categoryId: await categoryId("club-desk") })).total).toBe(0);
  });
});

describe("seed", () => {
  it("creates the categories and the dev welcome thread once", async () => {
    await t.db.delete(forumCategories);
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const context = {
      db: t.db,
      env: "development" as const,
      adminId: admin.id,
      demo: { leaderId: leader.id, memberId: member.id },
      log: () => {},
    };
    await seed(context);
    await seed(context);
    const categories = await t.db.select().from(forumCategories);
    expect(categories).toHaveLength(FORUM_CATEGORIES.length);
    expect(categories.map((category) => category.slug)).not.toContain("announcements");
    const threads = await t.db.select().from(forumThreads);
    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({ id: DEMO_WELCOME.threadId, authorId: leader.id, status: "published", replyCount: 1 });
    expect(await t.db.select().from(forumPosts)).toHaveLength(1);

    await t.db.delete(forumThreads);
    await seed({ ...context, env: "production" });
    expect(await t.db.select().from(forumThreads)).toHaveLength(0);
  });
});
