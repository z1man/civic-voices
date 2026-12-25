import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { auditLog, ledger, notifications, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { createReport } from "@/lib/moderation";
import { fileReport, listReports, resolveReport, setContentStatus } from "@/lib/moderation/queue";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { moderationSources } from "../moderation";
import {
  createBlogDraft,
  deletePost,
  FlaggedContentError,
  publishPost,
  requestTakedown,
  reviewPost,
  savePostDraft,
  submitPost,
  unpublishPost,
  updatePublishedPost,
  withdrawPost,
} from "../mutations";
import {
  countReviewPosts,
  getBlogHubSummary,
  getMyPost,
  getPublishedPost,
  getReviewPost,
  listMorePosts,
  listMyPosts,
  listPublicPostsPage,
  listPublicTopics,
  listPublishedPosts,
  listReviewPosts,
} from "../queries";
import { blogPosts } from "../schema";

const t = setupTestDb();
beforeEach(async () => {
  await setTestSetting(t.db, "premoderation", false);
});

const BODY = "Our first meeting was full of ideas about speaking up for our community. ".repeat(4);
const CONTRACT_KEYS = ["slug", "title", "excerpt", "coverEmoji", "tone", "tags", "authorName", "publishedAt", "readingMinutes"];
const sources = { sources: moderationSources };

const postInput = (changes: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  title: "Notes from our first meeting",
  excerpt: "",
  body: BODY,
  coverEmoji: "newspaper",
  tone: "teal",
  tags: ["meeting-recap"],
  ...changes,
});

/** Draft → submit → publish by `reviewer`. */
async function publishedPost(author: SessionUser, reviewer: SessionUser, changes: Record<string, unknown> = {}) {
  const input = postInput(changes);
  await submitPost(author, input);
  const { slug } = await publishPost(reviewer, { id: input.id, acknowledgeFlags: true });
  return { id: input.id, slug, input };
}

const notificationsFor = (userId: string, type: string) =>
  t.db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type)));

describe("publishing what the reviewer read", () => {
  it("refuses a version the writer changed after the review page loaded (withdrawn, rewritten, resubmitted)", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const input = postInput();
    await submitPost(member, input);
    const seen = (await getReviewPost(leader, input.id))!.updatedAt.toISOString();

    await withdrawPost(member, input.id);
    await new Promise((resolve) => setTimeout(resolve, 5)); // the resubmission lands in a later millisecond
    await submitPost(member, { ...input, body: `${BODY}\n\nA new ending the reviewer never read.` });
    await expect(publishPost(leader, { id: input.id, version: seen })).rejects.toThrow("changed this after you opened it");
    expect(await listPublishedPosts()).toHaveLength(0);

    const latest = (await getReviewPost(leader, input.id))!.updatedAt.toISOString();
    await expect(publishPost(leader, { id: input.id, version: latest })).resolves.toMatchObject({ id: input.id });
  });
});

describe("the review workflow", () => {
  it("goes draft → review → changes requested → resubmitted → published, with notifications and one reward", async () => {
    const member = await createTestUser(t.db, { displayName: "Maya R.", username: "maya_private_handle" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const input = postInput();

    expect(await savePostDraft(member, input)).toMatchObject({ id: input.id, status: "draft", flags: [] });
    expect(await savePostDraft(member, { ...input, title: "Notes from our first club meeting" })).toMatchObject({ status: "draft" });
    expect(await t.db.select().from(blogPosts)).toHaveLength(1);

    await submitPost(member, input);
    const reviewNotes = await t.db.select().from(notifications).where(eq(notifications.type, "blog_review"));
    expect(reviewNotes.map((n) => n.userId).sort()).toEqual([leader.id, admin.id].sort());
    expect(reviewNotes[0].href).toBe(`/admin/blog/${input.id}`);
    await expect(savePostDraft(member, input)).rejects.toThrow("waiting for review");

    await reviewPost(leader, { id: input.id, decision: "changes_requested", note: "Add one example from the meeting, please." });
    expect((await getMyPost(member, input.id))?.reviewNote).toBe("Add one example from the meeting, please.");
    expect(await notificationsFor(member.id, "blog_changes_requested")).toHaveLength(1);

    const revised = { ...input, body: `${BODY}\n\nFor example, we practiced one-minute speeches.` };
    await savePostDraft(member, revised);
    await submitPost(member, revised);
    const { slug } = await publishPost(admin, { id: input.id });
    expect(slug).toBe("notes-from-our-first-meeting");

    const [published] = await notificationsFor(member.id, "blog_published");
    expect(published.href).toBe(`/blog/${slug}`);
    const list = await listPublishedPosts();
    expect(list).toHaveLength(1);
    expect(Object.keys(list[0]).sort()).toEqual([...CONTRACT_KEYS].sort());
    expect(list[0]).toMatchObject({ slug, authorName: "Maya R.", tags: ["Meeting recap"], tone: "teal", coverEmoji: "newspaper" });
    expect(JSON.stringify(list)).not.toContain("maya_private_handle");
    const post = await getPublishedPost(slug);
    expect(post?.body).toContain("one-minute speeches");
    expect(JSON.stringify(post)).not.toContain("maya_private_handle");

    // Unpublish → back with the writer; republishing keeps the slug and never rewards twice.
    await unpublishPost(admin, { id: input.id, note: "" });
    expect(await getPublishedPost(slug)).toBeNull();
    // No words in the reviewer's name that they never wrote.
    expect(await getMyPost(member, input.id)).toMatchObject({ status: "changes_requested", reviewNote: null });
    await submitPost(member, revised);
    expect((await publishPost(leader, { id: input.id })).slug).toBe(slug);

    const xp = await t.db
      .select()
      .from(ledger)
      .where(and(eq(ledger.userId, member.id), eq(ledger.reason, "blog_published"), eq(ledger.currency, "xp")));
    expect(xp).toHaveLength(1);
    expect(xp[0]).toMatchObject({ refType: "blog_post", refId: input.id, amount: 50 });
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.userId, member.id));
    expect(badges.map((b) => b.badgeId)).toContain("published-author");

    const actions = (await t.db.select().from(auditLog)).map((entry) => entry.action);
    expect(actions).toEqual(expect.arrayContaining(["blog.changes_requested", "blog.published", "blog.unpublished"]));
  });

  it("lets authors withdraw, decline is final, and keeps slugs unique", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const input = postInput();
    await submitPost(member, input);
    await withdrawPost(member, input.id);
    expect((await getMyPost(member, input.id))?.status).toBe("draft");
    await expect(withdrawPost(member, input.id)).rejects.toThrow("Only posts waiting");

    await submitPost(member, input);
    await reviewPost(leader, { id: input.id, decision: "declined", note: "This one repeats last week's recap." });
    await expect(savePostDraft(member, input)).rejects.toThrow("wasn't published");
    await expect(publishPost(leader, { id: input.id })).rejects.toThrow("Only posts waiting");
    await deletePost(member, input.id);
    expect(await getMyPost(member, input.id)).toBeNull();

    const first = await publishedPost(member, leader);
    const second = await publishedPost(member, leader);
    expect(first.slug).toBe("notes-from-our-first-meeting");
    expect(second.slug).toBe("notes-from-our-first-meeting-2");
  });

  it("requires enough text and a real note", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    await expect(submitPost(member, postInput({ body: "Too short." }))).rejects.toThrow("Write a little more");
    const input = postInput();
    await submitPost(member, input);
    await expect(reviewPost(leader, { id: input.id, decision: "changes_requested", note: "Nope" })).rejects.toThrow("kind note");
  });
});

describe("privacy", () => {
  it("keeps drafts private to their writer and public lists free of unpublished or hidden posts", async () => {
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const draft = postInput({ title: "My secret draft" });
    await savePostDraft(author, draft);

    expect(await getMyPost(other, draft.id)).toBeNull();
    expect(await getMyPost(leader, draft.id)).toBeNull();
    expect(await getReviewPost(leader, draft.id)).toBeNull();
    expect(await listMyPosts(other)).toEqual([]);
    for (const filter of ["in_review", "changes_requested", "published", "declined"] as const) {
      expect(await listReviewPosts(leader, filter)).toEqual([]);
    }
    await expect(savePostDraft(other, { ...draft, title: "Taken over" })).rejects.toThrow("isn't available");
    await expect(submitPost(other, draft)).rejects.toThrow("isn't available");
    await expect(deletePost(other, draft.id)).rejects.toThrow("isn't available");

    const inReview = postInput({ title: "Waiting for a reviewer" });
    await submitPost(author, inReview);
    expect(await getReviewPost(leader, inReview.id)).not.toBeNull();
    expect(await getReviewPost(other, inReview.id)).toBeNull();
    expect(await listReviewPosts(other, "in_review")).toEqual([]);

    const live = await publishedPost(author, leader, { title: "Live and then hidden" });
    expect(await listPublishedPosts()).toHaveLength(1);
    await t.db.update(blogPosts).set({ moderationStatus: "hidden" }).where(eq(blogPosts.id, live.id));
    expect(await listPublishedPosts()).toEqual([]);
    expect(await getPublishedPost(live.slug)).toBeNull();
    expect((await listPublicPostsPage()).total).toBe(0);
    expect(await listPublicTopics()).toEqual({ total: 0, topics: [] });
    expect(await getPublishedPost("../etc/passwd")).toBeNull();
  });

  it("filters, pages and suggests public posts", async () => {
    const author = await createTestUser(t.db, { displayName: "Ava T." });
    const leader = await createTestUser(t.db, { role: "leader" });
    const a = await publishedPost(author, leader, { title: "A writing tip", tags: ["writing", "tips"] });
    const b = await publishedPost(author, leader, { title: "A civics idea", tags: ["civics"] });

    const writing = await listPublicPostsPage({ tag: "writing" });
    expect(writing.tag).toEqual({ id: "writing", label: "Writing" });
    expect(writing.posts.map((p) => p.slug)).toEqual([a.slug]);
    expect((await listPublicPostsPage({ tag: "not-a-topic" })).posts).toEqual([]);
    expect(await listPublishedPosts({ tag: "Tips & how-tos" })).toHaveLength(1);
    expect(await listPublishedPosts({ tag: "nope" })).toEqual([]);
    expect(await listPublishedPosts({ limit: 1 })).toHaveLength(1);
    expect((await listPublicTopics()).topics).toEqual([
      { id: "writing", label: "Writing", count: 1 },
      { id: "civics", label: "Civics", count: 1 },
      { id: "tips", label: "Tips & how-tos", count: 1 },
    ]);
    expect((await listMorePosts(a.slug)).map((p) => p.slug)).toEqual([b.slug]);
  });
});

describe("permissions", () => {
  it("blocks guests, consent-pending and banned accounts from writing", async () => {
    for (const options of [{ role: "guest" as const }, { consentStatus: "pending" as const }, { banned: true }]) {
      const account = await createTestUser(t.db, options);
      await expect(savePostDraft(account, postInput())).rejects.toThrow();
      await expect(submitPost(account, postInput())).rejects.toThrow();
    }
    const pending = await createTestUser(t.db, { consentStatus: "pending" });
    await expect(savePostDraft(pending, postInput())).rejects.toThrow("parent");
    expect(await t.db.select().from(blogPosts)).toHaveLength(0);
  });

  it("won't publish a writer whose parent permission is pending again", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const input = postInput();
    await submitPost(member, input);
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, member.id));
    await expect(publishPost(leader, { id: input.id })).rejects.toThrow("can't publish right now");
    await withdrawPost(member, input.id); // writers can still pull their own post back
  });

  it("lets only reviewers decide, and never on their own posts — except the advisor", async () => {
    const member = await createTestUser(t.db);
    const otherMember = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });

    const memberPost = postInput();
    await submitPost(member, memberPost);
    await expect(publishPost(otherMember, { id: memberPost.id })).rejects.toThrow("Only student leaders");
    await expect(publishPost(member, { id: memberPost.id })).rejects.toThrow("Only student leaders");

    const leaderPost = postInput({ title: "A leader's own post" });
    await submitPost(leader, leaderPost);
    // Reviewers hear about every submission except their own.
    expect(await notificationsFor(leader.id, "blog_review")).toHaveLength(1);
    expect(await notificationsFor(admin.id, "blog_review")).toHaveLength(2);
    await expect(publishPost(leader, { id: leaderPost.id })).rejects.toThrow("You wrote this post");
    await expect(reviewPost(leader, { id: leaderPost.id, decision: "declined", note: "Declining my own post?" })).rejects.toThrow(
      "You wrote this post",
    );
    const leaderCounts = await countReviewPosts(leader);
    expect(leaderCounts).toMatchObject({ in_review: 2, actionable: 1 });
    expect((await getReviewPost(leader, leaderPost.id))?.canReview).toBe(false);

    const secondLeader = await createTestUser(t.db, { role: "leader" });
    const { slug } = await publishPost(secondLeader, { id: leaderPost.id });
    await expect(unpublishPost(leader, { id: leaderPost.id })).rejects.toThrow("You wrote this post");
    await expect(updatePublishedPost(leader, { ...leaderPost, title: "Edited by me" })).rejects.toThrow("You wrote this post");
    expect(await getPublishedPost(slug)).not.toBeNull();

    const adminPost = postInput({ title: "Advisor update" });
    await submitPost(admin, adminPost);
    await expect(publishPost(admin, { id: adminPost.id })).resolves.toMatchObject({ slug: "advisor-update" });
  });

  it("lets authors delete only unpublished posts and ask for a takedown once", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const live = await publishedPost(member, leader);

    await expect(deletePost(member, live.id)).rejects.toThrow("live on the blog");
    expect(await requestTakedown(member, live.id)).toEqual({ alreadyRequested: false });
    expect(await requestTakedown(member, live.id)).toEqual({ alreadyRequested: true });
    expect(await notificationsFor(admin.id, "blog_takedown")).toHaveLength(1);
    expect(await notificationsFor(leader.id, "blog_takedown")).toHaveLength(1);
    expect((await countReviewPosts(admin)).takedownRequests).toBe(1);

    const classmate = await createTestUser(t.db);
    const report = { reporterId: classmate.id, targetType: "blog_post", targetId: live.id, reason: "unkind" as const };
    await fileReport(report, { ...sources, db: t.db });

    expect(await unpublishPost(admin, { id: live.id, note: "Thank you for telling us." })).toMatchObject({ asked: true });
    const back = await getMyPost(member, live.id);
    expect(back).toMatchObject({ status: "draft", reviewNote: "Thank you for telling us.", takedownRequestedAt: null });
    // It's private again, also for the reviewer who took it down and for whoever handles the report: they see what was reported,
    // not what the writer adds now.
    expect(await getReviewPost(admin, live.id)).toBeNull();
    await savePostDraft(member, { ...live.input, title: "My private thoughts" });
    const [open] = await listReports(leader, {}, { ...sources, db: t.db });
    expect(open).toMatchObject({ item: null, original: { title: "Notes from our first meeting" } });
    await expect(setContentStatus(leader, "blog_post", live.id, "published", undefined, { ...sources, db: t.db })).rejects.toThrow("no longer exists");
    await deletePost(member, live.id);
    expect(await t.db.select().from(blogPosts)).toHaveLength(0);
  });
});

describe("automatic checks", () => {
  it("shows flags to reviewers and needs a confirmation before a flagged post goes public", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const input = postInput({ body: `${BODY} Call me at 425-555-0123 after school.` });
    const saved = await savePostDraft(member, input);
    expect(saved.flags).toEqual(["phone"]);
    await submitPost(member, input);
    const review = await getReviewPost(leader, input.id);
    expect(review).toMatchObject({ flags: ["phone"], moderationStatus: "pending" });

    await expect(publishPost(leader, { id: input.id })).rejects.toBeInstanceOf(FlaggedContentError);
    await publishPost(leader, { id: input.id, acknowledgeFlags: true });
    expect((await getReviewPost(leader, input.id))?.moderationStatus).toBe("published");
    expect(await listPublishedPosts()).toHaveLength(1);
  });

  it("re-checks reviewer edits to a live post and keeps its slug", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const live = await publishedPost(member, leader);
    await expect(updatePublishedPost(member, { ...live.input, title: "Author edit" })).rejects.toThrow("Only student leaders");
    await expect(updatePublishedPost(leader, { ...live.input, body: `${BODY} Email me: kid@example.com` })).rejects.toBeInstanceOf(
      FlaggedContentError,
    );
    await updatePublishedPost(leader, { ...live.input, title: "Notes from our very first meeting" });
    const post = await getPublishedPost(live.slug);
    expect(post?.title).toBe("Notes from our very first meeting");
    expect(await notificationsFor(member.id, "blog_edited")).toHaveLength(1);
  });
});

describe("moderation source and reports", () => {
  it("hides a reported post through the shared tools and restores it", async () => {
    const member = await createTestUser(t.db, { displayName: "Maya R." });
    const reader = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const live = await publishedPost(member, leader);
    const [source] = moderationSources;

    expect(await source.listPending()).toEqual([]);
    expect(await source.countPending()).toBe(0);
    expect(await source.getItem("not-a-uuid")).toBeNull();
    expect(await source.getItem(live.id)).toMatchObject({
      type: "blog_post",
      authorId: member.id,
      authorName: "Maya R.",
      status: "published",
      href: `/admin/blog/${live.id}`,
    });

    const report = await createReport({ reporterId: reader.id, targetType: "blog_post", targetId: live.id, reason: "personal-info" });
    await resolveReport(leader, report.id, { outcome: "resolved", contentStatus: "hidden" }, sources);
    expect((await source.getItem(live.id))?.status).toBe("hidden");
    expect(await getPublishedPost(live.slug)).toBeNull();
    expect((await getReviewPost(admin, live.id))?.status).toBe("published");

    await setContentStatus(admin, "blog_post", live.id, "published", undefined, { ...sources, notifyAuthor: false });
    expect(await getPublishedPost(live.slug)).not.toBeNull();
    await expect(source.setStatus(live.id, "hidden", reader.id)).rejects.toThrow("Only moderators");
  });

  it("restores only the text the moderator read, and reports keep the whole post", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const live = await publishedPost(member, leader, { excerpt: "What we talked about." });
    const [source] = moderationSources;
    await setContentStatus(leader, "blog_post", live.id, "hidden", undefined, sources);
    const read = (await source.getItem(live.id))!;
    expect(read.fullText).toBe(`What we talked about.\n\n${BODY.trim()}`);

    await t.db.update(blogPosts).set({ body: `${BODY} More.`, updatedAt: new Date(Date.now() + 1000) }).where(eq(blogPosts.id, live.id));
    await expect(setContentStatus(leader, "blog_post", live.id, "published", undefined, { ...sources, expectedVersion: read.version })).rejects.toThrow("changed this after");
    await expect(source.setStatus(live.id, "published", leader.id, undefined, read.version)).rejects.toThrow("changed this after");
    expect(await getPublishedPost(live.slug)).toBeNull();
  });

  it("never lets a student leader moderate their own post", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const live = await publishedPost(leader, admin);
    await expect(setContentStatus(leader, "blog_post", live.id, "hidden", undefined, sources)).rejects.toThrow("your own");
    await expect(moderationSources[0].setStatus(live.id, "hidden", leader.id)).rejects.toThrow("You wrote this post");
    expect(await getPublishedPost(live.slug)).not.toBeNull();
  });

  it("sends a hidden post back through review when its writer resubmits", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const live = await publishedPost(member, leader);
    await setContentStatus(admin, "blog_post", live.id, "hidden", "Shares a schedule", sources);
    await unpublishPost(admin, { id: live.id, note: "Please remove the practice schedule." });
    await submitPost(member, live.input);
    expect((await getReviewPost(leader, live.id))?.moderationStatus).toBe("pending");
    await publishPost(leader, { id: live.id });
    expect(await getPublishedPost(live.slug)).not.toBeNull();
  });
});

describe("other modules", () => {
  it("createBlogDraft makes a private Writing Lab draft for writers only", async () => {
    const member = await createTestUser(t.db);
    const { id, href } = await createBlogDraft({
      authorId: member.id,
      title: "From the Writing Lab",
      body: "A finished piece.",
      tags: ["writing", "made-up"],
      source: "writing_lab",
      sourceRef: "draft-123",
    });
    expect(href).toBe(`/studio/blog/${id}`);
    expect(await getMyPost(member, id)).toMatchObject({ status: "draft", tags: ["writing"], coverEmoji: "writing-hand", tone: "berry", source: "writing_lab" });

    const pending = await createTestUser(t.db, { consentStatus: "pending" });
    await expect(createBlogDraft({ authorId: pending.id, title: "Hello there", body: "", source: "writing_lab" })).rejects.toThrow("parent");
    await expect(createBlogDraft({ authorId: crypto.randomUUID(), title: "Hello there", body: "", source: "studio" })).rejects.toThrow();
  });

  it("summarizes drafts for the hub and falls back to the newest post", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    expect(await getBlogHubSummary(member)).toMatchObject({ drafts: 0, inReview: 0, latestDraft: null, latestPost: null, canWrite: true });

    const live = await publishedPost(leader, await createTestUser(t.db, { role: "admin" }), { title: "Club news" });
    const draft = postInput({ title: "Still drafting" });
    await savePostDraft(member, draft);
    const sent = postInput({ title: "Sent back" });
    await submitPost(member, sent);
    await reviewPost(leader, { id: sent.id, decision: "changes_requested", note: "Add a closing sentence, please." });
    await submitPost(member, postInput({ title: "Waiting" }));

    const summary = await getBlogHubSummary(member);
    expect(summary).toMatchObject({ drafts: 2, changesRequested: 1, inReview: 1 });
    expect(summary.latestDraft?.id).toBe(sent.id);
    expect(summary.latestPost?.slug).toBe(live.slug);

    const guest = await createTestUser(t.db, { role: "guest" });
    expect(await getBlogHubSummary(guest)).toMatchObject({ canWrite: false, drafts: 0 });
  });
});
