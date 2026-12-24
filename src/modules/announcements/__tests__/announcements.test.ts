import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { GET as newsFeed } from "@/app/(site)/news/feed.xml/route";
import { CLUB } from "@/config/club";
import { auditLog, notifications, user } from "@/db/schema";
import { banUser, deleteUser, setConsentStatus, setUserRole } from "@/lib/auth/admin";
import type { SessionUser } from "@/lib/auth/types";
import { addDays } from "@/lib/dates";
import { parseSearchQuery } from "@/lib/search/types";
import { getSetting } from "@/lib/settings";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { CONFLICT } from "../constants";
import { currentBanner, dispatchDueAnnouncements, hiddenBannerNote, runAnnouncementDispatch } from "../dispatch";
import {
  acknowledgeAnnouncement,
  archiveAnnouncement,
  deleteAnnouncement,
  markAllAnnouncementsRead,
  markAnnouncementRead,
  publishAnnouncement,
  removeAnnouncementBanner,
  restoreAnnouncement,
  saveAnnouncement,
  setAnnouncementPinned,
  showAnnouncementBanner,
  unscheduleAnnouncement,
} from "../mutations";
import {
  countUnreadAnnouncements,
  getAudienceReach,
  getHubAnnouncements,
  getNotice,
  getNoticeBoard,
  getPublicNews,
  getPublicNewsPage,
  getStaffAnnouncement,
  listMoreNews,
  listPublicNews,
  listPublicNewsEntries,
  listStaffAnnouncements,
} from "../queries";
import { announcementsPosts, announcementsReads } from "../schema";
import { searchSources } from "../search";
import { seed } from "../seed";
import { textMark } from "../service";

const t = setupTestDb();

const NOW = new Date();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const from = (offset: number) => new Date(NOW.getTime() + offset);
const today = clubDayKey(NOW);

type NewPost = Partial<typeof announcementsPosts.$inferInsert>;

/** A stored post, live for members since an hour ago unless told otherwise (nobody has been notified yet). */
async function addPost(slug: string, changes: NewPost = {}) {
  const [row] = await t.db
    .insert(announcementsPosts)
    .values({ slug, title: `Lantern ${slug}`, body: "Bring a lantern.", status: "published", publishAt: from(-HOUR), ...changes })
    .returning();
  return row;
}

const form = (changes: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  version: 0,
  intent: "publish",
  title: "Room change this week",
  summary: "",
  body: "We meet in the library this week.",
  category: "news",
  audience: "members",
  ...changes,
});

/** The stored post as the editor would send it back. */
function edit(row: { id: string; version: number; title: string; body: string; audience: string }, changes: Record<string, unknown> = {}) {
  return form({ id: row.id, version: row.version, intent: "save", title: row.title, body: row.body, audience: row.audience, ...changes });
}

const stored = async (id: string) => (await t.db.select().from(announcementsPosts).where(eq(announcementsPosts.id, id)))[0];
const noticesOf = (userId: string) => t.db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, "announcement")));
const auditActions = async () => (await t.db.select({ action: auditLog.action }).from(auditLog)).map((row) => row.action);
const slugs = (rows: { slug: string }[]) => rows.map((row) => row.slug).sort();

async function people() {
  const [guest, member, alumni, leader, admin] = await Promise.all(
    (["guest", "member", "alumni", "leader", "admin"] as const).map((role) => createTestUser(t.db, { role })),
  );
  return { guest, member, alumni, leader, admin };
}

/** Every way a signed-in reader can come across a post. */
async function everythingSeenBy(viewer: SessionUser, all: readonly string[]) {
  const board = await getNoticeBoard(viewer, { now: NOW });
  const direct = (await Promise.all(all.map((slug) => getNotice(viewer, slug, NOW)))).flatMap((notice) => (notice ? [notice] : []));
  const found = await searchSources[0].search(viewer, parseSearchQuery("lantern")!, 50);
  return {
    board: slugs([...board.pinned, ...board.latest]),
    total: board.total,
    direct: slugs(direct),
    neighbours: direct.flatMap((notice) => [notice.newer?.slug, notice.older?.slug]).filter((slug) => slug !== undefined),
    search: found.map((result) => result.href.replace("/announcements/", "")).sort(),
    unread: await countUnreadAnnouncements(viewer, NOW),
    hub: (await getHubAnnouncements(viewer, NOW)).map((notice) => notice.slug),
  };
}

describe("who sees what", () => {
  const HIDDEN: Record<string, NewPost> = {
    draft: { status: "draft", publishAt: from(-HOUR) },
    scheduled: { publishAt: from(HOUR) },
    expired: { expiresAt: from(-60_000) },
    archived: { status: "archived" },
  };
  const LIVE = { "live-public": "public", "live-members": "members", "live-leaders": "leaders" } as const;

  async function addEverything() {
    for (const [slug, audience] of Object.entries(LIVE)) await addPost(slug, { audience });
    for (const [slug, changes] of Object.entries(HIDDEN)) {
      for (const audience of ["public", "members", "leaders"] as const) await addPost(`${slug}-${audience}`, { ...changes, audience, pinned: true });
    }
    return slugs(await t.db.select({ slug: announcementsPosts.slug }).from(announcementsPosts));
  }

  it("shows each reader only live posts for their audience, on every path", async () => {
    const all = await addEverything();
    const { guest, member, alumni, leader, admin } = await people();
    const waiting = await createTestUser(t.db, { ageBand: "under13" });
    expect(waiting.consentStatus).toBe("pending");

    for (const [viewer, expected] of [
      [guest, ["live-members", "live-public"]],
      [member, ["live-members", "live-public"]],
      [waiting, ["live-members", "live-public"]],
      [alumni, ["live-members", "live-public"]],
      [leader, ["live-leaders", "live-members", "live-public"]],
      [admin, ["live-leaders", "live-members", "live-public"]],
    ] as const) {
      const seen = await everythingSeenBy(viewer, all);
      expect(seen.board, viewer.role).toEqual(expected);
      expect(seen.direct, viewer.role).toEqual(expected);
      expect(seen.search, viewer.role).toEqual(expected);
      expect([seen.total, seen.unread, seen.hub.length], viewer.role).toEqual([expected.length, expected.length, expected.length]);
      expect(seen.neighbours.every((slug) => slug !== undefined && (expected as readonly string[]).includes(slug)), viewer.role).toBe(true);
    }
  });

  it("shows visitors only live public posts: list, link, more news, RSS and sitemap", async () => {
    const all = await addEverything();
    expect(slugs(await listPublicNews({ now: NOW }))).toEqual(["live-public"]);
    expect(await getPublicNewsPage({ now: NOW })).toMatchObject({ total: 1, totalPages: 1 });
    expect(slugs(await listPublicNewsEntries(NOW))).toEqual(["live-public"]);
    expect(slugs(await listMoreNews("something-else", 12, NOW))).toEqual(["live-public"]);
    const direct = await Promise.all(all.map((slug) => getPublicNews(slug, NOW)));
    expect(slugs(direct.flatMap((news) => (news ? [news] : [])))).toEqual(["live-public"]);

    const xml = await (await newsFeed()).text();
    expect(xml.match(/<item>/g)).toHaveLength(1);
    expect(xml).toContain("/news/live-public");
  });

  it("switches exactly at the publish and expiry times", async () => {
    const { member } = await people();
    await addPost("timed", { audience: "public", publishAt: from(HOUR), expiresAt: from(2 * HOUR) });
    const visibleAt = async (now: Date) => [!!(await getNotice(member, "timed", now)), !!(await getPublicNews("timed", now))];
    expect(await visibleAt(from(HOUR - 1))).toEqual([false, false]);
    expect(await visibleAt(from(HOUR))).toEqual([true, true]);
    expect(await visibleAt(from(2 * HOUR - 1))).toEqual([true, true]);
    expect(await visibleAt(from(2 * HOUR))).toEqual([false, false]);
  });

  it("never tells the public who wrote or read a post", async () => {
    const admin = await createTestUser(t.db, { role: "admin", displayName: "Zelda Quill", username: "zq_private" });
    const reader = await createTestUser(t.db, { displayName: "Rowan Fern", username: "rf_private" });
    const saved = await saveAnnouncement(admin, form({ audience: "public", needsAck: true }));
    await acknowledgeAnnouncement(reader, { id: saved.id });

    const news = await getPublicNews(saved.slug);
    expect(Object.keys(news!).sort()).toEqual(
      ["body", "category", "linkLabel", "linkUrl", "ownSummary", "pinned", "publishedAt", "slug", "summary", "title", "updatedAt"].sort(),
    );
    const everything = JSON.stringify([news, await listPublicNews(), await listMoreNews("x"), await (await newsFeed()).text()]);
    for (const secret of ["Zelda", "zq_private", "Rowan", "rf_private", admin.id, reader.id, saved.id]) expect(everything).not.toContain(secret);
    expect(everything).toContain(CLUB.name);
  });

  it("puts pinned posts first, then the newest, and filters by category", async () => {
    const { member } = await people();
    await addPost("old-pinned", { pinned: true, publishAt: from(-9 * DAY) });
    await addPost("newest", { publishAt: from(-HOUR), category: "deadline" });
    await addPost("older", { publishAt: from(-2 * DAY) });
    const board = await getNoticeBoard(member, { now: NOW });
    expect([board.pinned.map((n) => n.slug), board.latest.map((n) => n.slug)]).toEqual([["old-pinned"], ["newest", "older"]]);
    const deadlines = await getNoticeBoard(member, { category: "deadline", now: NOW });
    expect([deadlines.pinned, deadlines.latest.map((n) => n.slug), deadlines.total]).toEqual([[], ["newest"], 3]);

    const middle = await getNotice(member, "older", NOW);
    expect([middle?.newer?.slug, middle?.older?.slug]).toEqual(["newest", "old-pinned"]);
  });
});

describe("the one-time notification", () => {
  it("goes out once when a scheduled post goes live, even when two requests arrive together", async () => {
    const { guest, member, alumni, leader, admin } = await people();
    const paused = await createTestUser(t.db, { banned: true });
    const pauseOver = await createTestUser(t.db, { banned: true });
    await t.db.update(user).set({ banExpires: from(-DAY) }).where(eq(user.id, pauseOver.id));
    const post = await addPost("spring-news", { publishAt: from(HOUR), authorId: leader.id, editedBy: admin.id, summary: "All the dates." });

    expect(await dispatchDueAnnouncements(NOW)).toEqual({ posts: 0, notified: 0 });
    expect(await t.db.select().from(notifications)).toHaveLength(0);

    const later = from(HOUR);
    const results = await Promise.all([dispatchDueAnnouncements(later), dispatchDueAnnouncements(later), dispatchDueAnnouncements(later)]);
    expect(results.reduce((sum, result) => sum + result.posts, 0)).toBe(1);
    expect(await dispatchDueAnnouncements(from(2 * HOUR))).toEqual({ posts: 0, notified: 0 });

    for (const reader of [guest, member, alumni, leader, pauseOver]) {
      const notices = await noticesOf(reader.id);
      expect(notices, reader.role).toHaveLength(1);
      expect(notices[0]).toMatchObject({ title: "Lantern spring-news", body: "All the dates.", href: "/announcements/spring-news" });
    }
    expect(await noticesOf(admin.id)).toHaveLength(0); // scheduled it (the leader only wrote it)
    expect(await noticesOf(paused.id)).toHaveLength(0);
    expect(await stored(post.id)).toMatchObject({ notifiedAt: later, notifiedCount: 5, version: 1 });
    expect((await auditActions()).filter((action) => action === "announcement.notified")).toHaveLength(1);
  });

  it("reaches leaders only for a leaders' post, and nobody for posts that aren't live", async () => {
    const { guest, member, alumni, leader, admin } = await people();
    await addPost("planning", { audience: "leaders", authorId: admin.id }); // no record of who scheduled it: nobody is skipped
    await addPost("draft", { status: "draft" });
    await addPost("over-before-anyone-came", { expiresAt: from(-1000) });
    await addPost("taken-down", { status: "archived" });
    expect(await dispatchDueAnnouncements(NOW)).toEqual({ posts: 1, notified: 2 });
    for (const staff of [leader, admin]) expect(await noticesOf(staff.id)).toHaveLength(1);
    for (const other of [guest, member, alumni]) expect(await noticesOf(other.id)).toHaveLength(0);
  });

  it("tells the writer when someone else puts their draft out, and never the person who did", async () => {
    const { member, leader, admin } = await people();
    const received = async () => (await Promise.all([leader, admin, member].map((person) => noticesOf(person.id)))).map((notices) => notices.length);

    const draft = await saveAnnouncement(leader, form({ intent: "draft" }));
    const promised = (await getAudienceReach(admin, admin.id)).members.total;
    expect((await publishAnnouncement(admin, { id: draft.id, version: draft.version })).notified).toBe(promised);
    expect(await received()).toEqual([1, 0, 1]);

    const other = await saveAnnouncement(leader, form({ intent: "draft", title: "Second draft" }));
    const planned = { publishDate: addDays(today, 1), publishTime: "08:00" };
    const { publishAt } = await saveAnnouncement(admin, edit(await stored(other.id), { intent: "schedule", ...planned }));
    expect((await getStaffAnnouncement(leader, other.id))?.editorId).toBe(admin.id);
    expect(await dispatchDueAnnouncements(publishAt!)).toEqual({ posts: 1, notified: promised });
    expect(await received()).toEqual([2, 0, 2]);

    // Their own post never counts as unread, but opening it clears their notice like anyone else's.
    const waiting = async () => (await noticesOf(leader.id)).filter((notice) => !notice.readAt).map((notice) => notice.title);
    expect(await countUnreadAnnouncements(leader, publishAt!)).toBe(0);
    expect(await getNotice(leader, draft.slug)).toMatchObject({ unread: false, opened: false });
    await markAnnouncementRead(leader, { id: draft.id });
    expect(await waiting()).toEqual(["Second draft"]);
    expect(await markAllAnnouncementsRead(leader, { now: publishAt! })).toEqual({ marked: 0 });
    expect(await waiting()).toEqual([]);
  });

  it("is sent by Publish now, and never again for edits, takedowns or restores", async () => {
    const { member, leader } = await people();
    const saved = await saveAnnouncement(leader, form());
    expect(saved).toMatchObject({ phase: "live", created: true, notified: 4 });
    const again = await saveAnnouncement(leader, edit(await stored(saved.id), { title: "Room change: the library", summary: "Bring your folder." }));
    expect(again.notified).toBeNull();
    const notices = await noticesOf(member.id);
    expect(notices).toMatchObject([{ title: "Room change: the library", body: "Bring your folder." }]); // corrected in place
    await archiveAnnouncement(leader, { id: saved.id });
    expect(await restoreAnnouncement(leader, { id: saved.id })).toMatchObject({ phase: "live" });
    expect(await dispatchDueAnnouncements(from(HOUR))).toEqual({ posts: 0, notified: 0 });
    expect(await noticesOf(member.id)).toHaveLength(0); // taken back with the takedown, never sent again
  });

  it("is taken back from everyone who can't open the post anymore, and from nobody else", async () => {
    const { member, leader, admin } = await people();
    const ending = { expires: true, expiresDate: addDays(today, 1), expiresTime: "12:00" };
    const post = await saveAnnouncement(leader, form(ending));
    await saveAnnouncement(leader, form({ title: "Something else" }));
    const titles = async (person: SessionUser) => (await noticesOf(person.id)).map((notice) => notice.title).sort();
    expect(await titles(member)).toEqual(["Room change this week", "Something else"]);

    await saveAnnouncement(leader, edit(await stored(post.id), { ...ending, audience: "leaders" }));
    expect(await titles(member)).toEqual(["Something else"]);
    expect(await titles(admin)).toEqual(["Room change this week", "Something else"]);

    await dispatchDueAnnouncements(from(2 * DAY));
    expect(await titles(admin)).toEqual(["Something else"]);
    expect((await stored(post.id)).closedAt).toEqual(from(2 * DAY));
  });

  it("rolls the claim back when the notifications can't be stored, so the next visit retries", async () => {
    const { member } = await people();
    await addPost("important");
    await t.db.execute("alter table notifications add constraint refuse_all check (title = 'never')");
    await expect(dispatchDueAnnouncements(NOW)).rejects.toThrow();
    await t.db.execute("alter table notifications drop constraint refuse_all");
    expect(await dispatchDueAnnouncements(NOW)).toMatchObject({ posts: 1 });
    expect(await noticesOf(member.id)).toHaveLength(1);
  });
});

describe("who may write", () => {
  const denied = "Only student leaders and the advisor";

  it("refuses everyone who isn't staff right now, whatever their session says", async () => {
    const { guest, member, alumni, leader } = await people();
    const paused = await createTestUser(t.db, { role: "leader", banned: true });
    const waiting = await createTestUser(t.db, { role: "leader", ageBand: "under13" });
    const post = await addPost("a-post");
    for (const outsider of [guest, member, alumni]) {
      await expect(saveAnnouncement(outsider, form())).rejects.toThrow(denied);
      await expect(archiveAnnouncement(outsider, { id: post.id })).rejects.toThrow(denied);
      await expect(listStaffAnnouncements(outsider, { view: "published" })).rejects.toThrow(denied);
    }
    await expect(saveAnnouncement(paused, form())).rejects.toThrow("sign in again");
    await expect(saveAnnouncement(waiting, form({ intent: "draft" }))).rejects.toThrow("parent's permission");
    await expect(publishAnnouncement(waiting, { id: post.id, version: 1 })).rejects.toThrow("parent's permission");

    await t.db.update(user).set({ role: "member" }).where(eq(user.id, leader.id));
    await expect(saveAnnouncement(leader, form())).rejects.toThrow(denied); // stale session: still says "leader"
    expect(await t.db.select().from(announcementsPosts)).toHaveLength(1);
  });

  it("keeps public news for the advisor: setting it, publishing it and changing it", async () => {
    const { leader, admin } = await people();
    const advisorOnly = `only ${CLUB.advisor.name} can post or change it`;
    for (const intent of ["draft", "publish"]) await expect(saveAnnouncement(leader, form({ intent, audience: "public" }))).rejects.toThrow(advisorOnly);

    const own = await saveAnnouncement(leader, form({ intent: "draft" }));
    await expect(saveAnnouncement(leader, edit(await stored(own.id), { intent: "draft", audience: "public" }))).rejects.toThrow(advisorOnly);

    const draft = await saveAnnouncement(admin, form({ intent: "draft", audience: "public" }));
    await expect(publishAnnouncement(leader, { id: draft.id, version: draft.version })).rejects.toThrow(advisorOnly);
    await expect(saveAnnouncement(leader, edit(await stored(draft.id), { intent: "publish", audience: "members" }))).rejects.toThrow(advisorOnly);

    const { version } = await publishAnnouncement(admin, { id: draft.id, version: draft.version });
    await expect(saveAnnouncement(leader, edit(await stored(draft.id), { version }))).rejects.toThrow(advisorOnly);
    for (const action of [archiveAnnouncement, deleteAnnouncement, restoreAnnouncement, unscheduleAnnouncement]) {
      await expect(action(leader, { id: draft.id })).rejects.toThrow(advisorOnly);
    }
    await expect(setAnnouncementPinned(leader, { id: draft.id, pinned: true })).rejects.toThrow(advisorOnly);
    expect(await stored(draft.id)).toMatchObject({ status: "published", audience: "public", pinned: false });
    expect((await getStaffAnnouncement(leader, draft.id))?.canManage).toBe(false);
  });

  it("lets writers delete their own unseen drafts, and only the advisor delete posts that were out", async () => {
    const { leader, admin } = await people();
    const other = await createTestUser(t.db, { role: "leader" });
    const draft = await saveAnnouncement(leader, form({ intent: "draft" }));
    await expect(deleteAnnouncement(other, { id: draft.id })).rejects.toThrow("drafts you wrote");
    await deleteAnnouncement(leader, { id: draft.id });

    const live = await saveAnnouncement(leader, form());
    await expect(deleteAnnouncement(admin, { id: live.id })).rejects.toThrow("Take it down");
    await archiveAnnouncement(leader, { id: live.id });
    await expect(deleteAnnouncement(leader, { id: live.id })).rejects.toThrow(`only ${CLUB.advisor.name}`);
    await deleteAnnouncement(admin, { id: live.id });
    expect(await t.db.select().from(announcementsPosts)).toHaveLength(0);
  });
});

describe("writing", () => {
  const tomorrow = { publishDate: addDays(today, 1), publishTime: "08:00" };

  it("refuses a save based on an older version and keeps the newer text", async () => {
    const { leader, admin } = await people();
    const first = form({ intent: "draft" });
    await saveAnnouncement(leader, first);
    expect(await saveAnnouncement(leader, first)).toMatchObject({ created: false, version: 2 }); // the same first save, sent twice
    const opened = await stored(first.id);

    // A second tab on the same new post also starts from "not saved yet". Its other text is refused, not stored.
    const twoTabs = form({ intent: "draft", title: "Written in the first tab" });
    await saveAnnouncement(leader, twoTabs);
    await expect(saveAnnouncement(leader, { ...twoTabs, title: "Written in the second tab" })).rejects.toThrow(CONFLICT);
    expect(await stored(twoTabs.id)).toMatchObject({ title: "Written in the first tab", version: 1 });
    await deleteAnnouncement(leader, { id: twoTabs.id });
    const planned = form({ intent: "schedule", ...tomorrow, title: "Planned" });
    await saveAnnouncement(leader, planned);
    await expect(saveAnnouncement(leader, { ...planned, intent: "draft" })).rejects.toThrow(CONFLICT); // same words, but it would leave the schedule
    await t.db.delete(announcementsPosts).where(eq(announcementsPosts.id, planned.id));
    const out = form({ title: "Out already" });
    expect([(await saveAnnouncement(leader, out)).notified, (await saveAnnouncement(leader, out)).notified]).toEqual([4, null]); // a lost answer to Publish now
    await t.db.delete(announcementsPosts).where(eq(announcementsPosts.id, out.id));

    await saveAnnouncement(admin, edit(opened, { intent: "draft", title: "The advisor's title" }));
    await expect(saveAnnouncement(leader, edit(opened, { intent: "draft", title: "The leader's title" }))).rejects.toThrow(CONFLICT);
    await expect(publishAnnouncement(leader, { id: opened.id, version: opened.version })).rejects.toThrow(CONFLICT);
    expect(await stored(first.id)).toMatchObject({ title: "The advisor's title", status: "draft", version: 3 });
    expect(await t.db.select().from(announcementsPosts)).toHaveLength(1);
  });

  it("schedules in club time, and can be taken off the schedule until it is live", async () => {
    const { leader } = await people();
    const saved = await saveAnnouncement(leader, form({ intent: "schedule", ...tomorrow }));
    expect(saved).toMatchObject({ phase: "scheduled", notified: null, publishAt: clubDateTime(tomorrow.publishDate, "08:00") });
    await unscheduleAnnouncement(leader, { id: saved.id });
    expect(await stored(saved.id)).toMatchObject({ status: "draft", publishAt: saved.publishAt });

    const again = await saveAnnouncement(leader, edit(await stored(saved.id), { intent: "schedule", ...tomorrow }));
    const afterwards = new Date(again.publishAt!.getTime() + 1000);
    await expect(unscheduleAnnouncement(leader, { id: saved.id }, { now: afterwards })).rejects.toThrow("already gone live");
    // Saving an editor that was opened before it went live changes the live post and keeps its date.
    const late = await saveAnnouncement(leader, edit(await stored(saved.id), { intent: "schedule", ...tomorrow, title: "Better title" }), { now: afterwards });
    expect(late).toMatchObject({ phase: "live", publishAt: again.publishAt, notified: 4 });
  });

  it("refuses dates that have passed, are out of order or are more than a year away", async () => {
    const { leader } = await people();
    const refused = (changes: Record<string, unknown>) => expect(saveAnnouncement(leader, form(changes))).rejects;
    await refused({ intent: "schedule", publishDate: addDays(today, -1), publishTime: "08:00" }).toMatchObject({ field: "publishTime" });
    await refused({ intent: "schedule", publishDate: addDays(today, 400), publishTime: "08:00" }).toMatchObject({ field: "publishDate" });
    await refused({ expires: true, expiresDate: addDays(today, -1), expiresTime: "23:59" }).toMatchObject({ field: "expiresTime" });
    await refused({ intent: "schedule", publishDate: addDays(today, 3), publishTime: "08:00", expires: true, expiresDate: addDays(today, 2), expiresTime: "23:59" }).toMatchObject({ field: "expiresTime" });
    expect(await t.db.select().from(announcementsPosts)).toHaveLength(0);
  });

  it("refuses flagged text and unsafe links on their own field, but allows the advisor's published email", async () => {
    const { leader } = await people();
    const refused = (changes: Record<string, unknown>) => expect(saveAnnouncement(leader, form(changes))).rejects;
    await refused({ body: "Call 425-555-0123 to sign up." }).toMatchObject({ field: "body", message: expect.stringContaining("phone number") });
    await refused({ summary: "Write to maya@example.com" }).toMatchObject({ field: "summary" });
    await refused({ title: "This is bullshit" }).toMatchObject({ field: "title" });
    await refused({ linkUrl: "https://example.org", linkLabel: "Text 425-555-0123" }).toMatchObject({ field: "linkLabel" });
    await refused({ linkUrl: "javascript:alert(1)" }).toMatchObject({ field: "linkUrl" });
    await refused({ body: "[Sign up](http://example.org)" }).toMatchObject({ field: "body" });
    const saved = await saveAnnouncement(leader, form({ body: `Questions? Write to ${CLUB.advisor.email}.`, linkUrl: " https://www.kcls.org " }));
    expect(await stored(saved.id)).toMatchObject({ linkUrl: "https://www.kcls.org/", linkLabel: null });
  });

  it("gives every post its own link, which follows the title only until the post is out", async () => {
    const { leader } = await people();
    const [first, second] = [await saveAnnouncement(leader, form({ intent: "draft" })), await saveAnnouncement(leader, form({ intent: "draft" }))];
    expect([first.slug, second.slug]).toEqual(["room-change-this-week", "room-change-this-week-2"]);

    const renamed = await saveAnnouncement(leader, edit(await stored(second.id), { intent: "publish", title: "Library week" }));
    expect(renamed.slug).toBe("library-week");
    const later = await saveAnnouncement(leader, edit(await stored(second.id), { title: "Library week, corrected" }));
    expect(later.slug).toBe("library-week");
    expect((await stored(second.id)).editedAt).not.toBeNull();
    const pinnedOnly = await saveAnnouncement(leader, edit(await stored(second.id), { title: "Library week, corrected", pinned: true }));
    expect(pinnedOnly).toMatchObject({ slug: "library-week", version: 4 });
  });

  it("brings an archived post back as it was, or as a draft once its end date has passed", async () => {
    const { member, leader } = await people();
    const saved = await saveAnnouncement(leader, form({ expires: true, expiresDate: addDays(today, 2), expiresTime: "12:00" }));
    const before = await stored(saved.id);
    await archiveAnnouncement(leader, { id: saved.id });
    expect(await getNotice(member, saved.slug)).toBeNull();
    await expect(saveAnnouncement(leader, edit(await stored(saved.id)))).rejects.toThrow("Restore it before you edit");
    await restoreAnnouncement(leader, { id: saved.id });
    expect((await getNotice(member, saved.slug))?.publishedAt).toEqual(before.publishAt);

    await archiveAnnouncement(leader, { id: saved.id });
    expect(await restoreAnnouncement(leader, { id: saved.id }, { now: from(3 * DAY) })).toMatchObject({ phase: "draft" });
    expect(await stored(saved.id)).toMatchObject({ status: "draft", expiresAt: null, slug: saved.slug });
  });
});

describe("reading and confirming", () => {
  it("tracks each member on their own and clears only their notice", async () => {
    const { member, alumni, leader } = await people();
    const news = await saveAnnouncement(leader, form());
    await saveAnnouncement(leader, form({ title: "Second notice" }));
    expect([await countUnreadAnnouncements(member), await countUnreadAnnouncements(leader)]).toEqual([2, 0]); // the writer has read it

    expect(await markAnnouncementRead(member, { id: news.id })).toMatchObject({ changed: true });
    expect(await markAnnouncementRead(member, { id: news.id })).toMatchObject({ changed: false });
    expect([await countUnreadAnnouncements(member), await countUnreadAnnouncements(alumni)]).toEqual([1, 2]);
    expect((await noticesOf(member.id)).map((notice) => [notice.title, !!notice.readAt]).sort()).toEqual([
      ["Room change this week", true],
      ["Second notice", false],
    ]);
    expect((await noticesOf(alumni.id)).every((notice) => !notice.readAt)).toBe(true);
  });

  it("keeps the first confirmation, and marking everything as read confirms nothing", async () => {
    const { member, leader } = await people();
    const plain = await saveAnnouncement(leader, form());
    const rules = await saveAnnouncement(leader, form({ title: "Safety rules", needsAck: true }));
    expect(await markAllAnnouncementsRead(member)).toEqual({ marked: 2 });
    expect(await markAllAnnouncementsRead(member)).toEqual({ marked: 0 });
    expect(await getNotice(member, rules.slug)).toMatchObject({ unread: false, needsConfirmation: true });
    expect((await getHubAnnouncements(member)).map((notice) => notice.slug)).toEqual([rules.slug]); // still waiting for them
    expect(await getNoticeBoard(member)).toMatchObject({ unread: 0, toConfirm: 1 });

    const first = await acknowledgeAnnouncement(member, { id: rules.id });
    expect(await acknowledgeAnnouncement(member, { id: rules.id }, { now: from(HOUR) })).toEqual(first);
    expect(await getNotice(member, rules.slug)).toMatchObject({ needsConfirmation: false, acknowledgedAt: first.acknowledgedAt });
    expect(await getHubAnnouncements(member)).toEqual([]);
    expect(await getNoticeBoard(member)).toMatchObject({ unread: 0, toConfirm: 0 });
    await expect(acknowledgeAnnouncement(member, { id: plain.id })).rejects.toThrow("doesn't need a confirmation");
  });

  it("keeps confirmations after a small edit, and opens them all again when staff ask for that", async () => {
    const { guest, member, alumni, leader, admin } = await people();
    const post = await saveAnnouncement(leader, form({ title: "Pick-up is at the north gaet", needsAck: true }));
    for (const reader of [guest, member, alumni, admin]) await acknowledgeAnnouncement(reader, { id: post.id });
    const staffSee = async () => {
      const detail = await getStaffAnnouncement(admin, post.id);
      return { ...detail!.stats, missing: detail!.notConfirmed!.length };
    };
    const memberSees = async () => {
      const notice = await getNotice(member, post.slug);
      return { unread: notice!.unread, needsConfirmation: notice!.needsConfirmation };
    };

    const typo = await saveAnnouncement(leader, edit(await stored(post.id), { title: "Pick-up is at the north gate", needsAck: true, confirmAgain: false }));
    expect(typo.askedAgain).toBe(false);
    const northGate = textMark(await stored(post.id));
    expect(await staffSee()).toEqual({ audience: 4, read: 4, acknowledged: 4, missing: 0 });

    const moved = await saveAnnouncement(leader, edit(await stored(post.id), { title: "Pick-up is at the south gate", needsAck: true, confirmAgain: true }));
    expect(moved).toMatchObject({ askedAgain: true, notified: null });
    expect(await staffSee()).toEqual({ audience: 4, read: 0, acknowledged: 0, missing: 4 });
    expect(await memberSees()).toEqual({ unread: true, needsConfirmation: true });
    expect(await getNoticeBoard(member)).toMatchObject({ unread: 1, toConfirm: 1 });
    expect((await getHubAnnouncements(member)).map((notice) => notice.unread)).toEqual([true]);

    // A page that was open before the change still shows the north gate, so its button confirms nothing.
    expect(await acknowledgeAnnouncement(member, { id: post.id, seen: northGate })).toMatchObject({ acknowledgedAt: null });
    // Marking everything as read doesn't bring the earlier confirmation back either.
    expect(await markAllAnnouncementsRead(member)).toEqual({ marked: 1 });
    expect(await memberSees()).toEqual({ unread: false, needsConfirmation: true });

    expect((await acknowledgeAnnouncement(member, { id: post.id, seen: textMark(await stored(post.id)) })).acknowledgedAt).not.toBeNull();
    expect(await memberSees()).toEqual({ unread: false, needsConfirmation: false });
    expect(await staffSee()).toEqual({ audience: 4, read: 1, acknowledged: 1, missing: 3 });
    expect(await noticesOf(member.id)).toHaveLength(1); // still the one notification, with the new title
  });

  it("never counts anyone as having confirmed a text they didn't see", async () => {
    const { guest, member, alumni, leader, admin } = await people();
    const confirmed = async () => (await getStaffAnnouncement(admin, post.id))?.stats?.acknowledged;
    const post = await saveAnnouncement(leader, form({ title: "Pick-up is at the north gate", needsAck: true }));
    const opened = await stored(post.id); // the leader opens the editor: nobody has confirmed, so it offers no choice
    for (const reader of [guest, member, alumni]) await acknowledgeAnnouncement(reader, { id: post.id, seen: textMark(opened) });

    const southGate = edit(opened, { title: "Pick-up is at the south gate", needsAck: true });
    await expect(saveAnnouncement(leader, southGate)).rejects.toMatchObject({ confirmed: 3 });
    expect(await stored(post.id)).toMatchObject({ title: "Pick-up is at the north gate", version: 1 }); // nothing saved until they choose
    expect(await saveAnnouncement(leader, { ...southGate, confirmAgain: true })).toMatchObject({ askedAgain: true });
    expect(await confirmed()).toBe(0);

    // Nobody has confirmed the south gate yet, so the next change needs no choice. A page that still shows it is late.
    const old = textMark(await stored(post.id));
    await saveAnnouncement(leader, edit(await stored(post.id), { title: "Pick-up is at the east gate", needsAck: true }));
    expect(await acknowledgeAnnouncement(member, { id: post.id, seen: old })).toMatchObject({ acknowledgedAt: null });
    expect(await confirmed()).toBe(0);
    await acknowledgeAnnouncement(member, { id: post.id, seen: textMark(await stored(post.id)) });
    // Only new words need an answer: an end date or a pin changes nothing about what they confirmed.
    await saveAnnouncement(leader, edit(await stored(post.id), { needsAck: true, pinned: true }));
    expect(await confirmed()).toBe(1);
  });

  it("keeps the tick of a save sent again after a lost answer, without asking twice", async () => {
    const { member, leader, admin } = await people();
    const confirmed = async () => (await getStaffAnnouncement(admin, post.id))?.stats?.acknowledged;
    const post = await saveAnnouncement(leader, form({ needsAck: true }));
    await acknowledgeAnnouncement(member, { id: post.id });

    const unticked = edit(await stored(post.id), { title: "The other room", needsAck: true, confirmAgain: false });
    await saveAnnouncement(leader, unticked); // saved, but its answer never arrives
    expect(await saveAnnouncement(leader, { ...unticked, confirmAgain: true })).toMatchObject({ askedAgain: true });
    expect(await confirmed()).toBe(0);

    const ticked = edit(await stored(post.id), { title: "The third room", needsAck: true, confirmAgain: true });
    await saveAnnouncement(leader, ticked); // lost again, and someone confirms the new text before the next try
    await acknowledgeAnnouncement(member, { id: post.id });
    expect(await saveAnnouncement(leader, ticked)).toMatchObject({ askedAgain: false });
    expect(await confirmed()).toBe(1);
  });

  it("refuses posts the member can't open", async () => {
    const { member } = await people();
    const paused = await createTestUser(t.db, { banned: true });
    const live = await addPost("live", { needsAck: true });
    for (const changes of [{ audience: "leaders" }, { status: "draft" }, { publishAt: from(HOUR) }, { expiresAt: from(-1000) }] as NewPost[]) {
      const post = await addPost(`hidden-${crypto.randomUUID()}`, { needsAck: true, ...changes });
      await expect(markAnnouncementRead(member, { id: post.id })).rejects.toThrow("isn't available");
      await expect(acknowledgeAnnouncement(member, { id: post.id })).rejects.toThrow("isn't available");
    }
    await expect(acknowledgeAnnouncement(paused, { id: live.id })).rejects.toThrow("sign in again");
    expect(await t.db.select().from(announcementsReads)).toHaveLength(0);
  });

  it("gives staff totals, and names only for confirmations that are missing", async () => {
    const { guest, member, alumni, leader, admin } = await people();
    const paused = await createTestUser(t.db);
    const post = await saveAnnouncement(leader, form({ needsAck: true }));
    await markAnnouncementRead(alumni, { id: post.id });
    await acknowledgeAnnouncement(member, { id: post.id });
    await acknowledgeAnnouncement(paused, { id: post.id });
    await acknowledgeAnnouncement(leader, { id: post.id }); // the writer doesn't count
    await t.db.update(user).set({ banned: true }).where(eq(user.id, paused.id));

    const detail = await getStaffAnnouncement(admin, post.id);
    expect(detail?.stats).toEqual({ audience: 4, read: 2, acknowledged: 1 });
    expect(detail?.notConfirmed?.map((person) => person.username).sort()).toEqual([guest, alumni, admin].map((person) => person.username).sort());
    expect(Object.keys(detail!.notConfirmed![0]).sort()).toEqual(["avatar", "displayName", "role", "username"]); // no "opened it" hint

    const [row] = (await listStaffAnnouncements(leader, { view: "published" })).items;
    expect(row.stats).toEqual({ audience: 4, read: 2, acknowledged: 1 });
    for (const outsider of [member, guest, alumni]) {
      await expect(getStaffAnnouncement(outsider, post.id)).rejects.toThrow("Only student leaders");
      await expect(getAudienceReach(outsider, null)).rejects.toThrow("Only student leaders");
    }
    const asMember = JSON.stringify([await getNotice(member, post.slug), await getNoticeBoard(member)]);
    for (const other of [alumni, guest, admin]) expect(asMember).not.toContain(other.username);
  });

  it("promises exactly the people a notification reaches", async () => {
    const { leader, admin } = await people();
    await createTestUser(t.db, { banned: true });
    const reach = await getAudienceReach(leader, leader.id);
    expect(reach.members).toEqual({ total: 4, byRole: { admin: 1, member: 1, alumni: 1, guest: 1 } });
    expect(reach.leaders).toEqual({ total: 1, byRole: { admin: 1 } });
    expect((await saveAnnouncement(leader, form())).notified).toBe(reach.members.total);
    expect((await saveAnnouncement(leader, form({ audience: "leaders" }))).notified).toBe(reach.leaders.total);
    const fromAdmin = await getAudienceReach(admin, admin.id);
    expect((await saveAnnouncement(admin, form({ audience: "public" }))).notified).toBe(fromAdmin.public.total);
  });
});

describe("the staff list", () => {
  it("sorts posts into the four tabs", async () => {
    const { leader } = await people();
    await addPost("live-1");
    await addPost("soon", { publishAt: from(HOUR) });
    await addPost("later", { publishAt: from(DAY) });
    await addPost("draft-1", { status: "draft", publishAt: null });
    await addPost("expired-1", { expiresAt: from(-1000) });
    await addPost("archived-1", { status: "archived" });
    const view = async (name: "published" | "scheduled" | "drafts" | "archived") => (await listStaffAnnouncements(leader, { view: name, now: NOW })).items.map((post) => post.slug);
    expect(await view("published")).toEqual(["live-1"]);
    expect(await view("scheduled")).toEqual(["soon", "later"]); // the next one first
    expect(await view("drafts")).toEqual(["draft-1"]);
    expect((await view("archived")).sort()).toEqual(["archived-1", "expired-1"]);
    const { counts, items } = await listStaffAnnouncements(leader, { view: "scheduled", now: NOW });
    expect(counts).toEqual({ published: 1, scheduled: 2, drafts: 1, archived: 2 });
    expect(items[0].stats).toBeNull();
  });
});

describe("the site banner", () => {
  const banner = () => getSetting("announcement");

  it("is the advisor's, and only for live posts every member can open", async () => {
    const { leader, admin } = await people();
    const post = await saveAnnouncement(leader, form());
    await expect(showAnnouncementBanner(leader, { id: post.id })).rejects.toThrow("site banner");
    const planning = await saveAnnouncement(leader, form({ audience: "leaders" }));
    await expect(showAnnouncementBanner(admin, { id: planning.id })).rejects.toThrow("leaders-only");
    const draft = await saveAnnouncement(leader, form({ intent: "draft" }));
    await expect(showAnnouncementBanner(admin, { id: draft.id })).rejects.toThrow("live");
    expect(await banner()).toBeNull();

    await showAnnouncementBanner(admin, { id: post.id });
    expect(await banner()).toEqual({ text: "Room change this week", href: `/announcements/${post.slug}`, tone: "info" });
    await expect(removeAnnouncementBanner(leader, { id: post.id })).rejects.toThrow("site banner");
    await removeAnnouncementBanner(admin, { id: post.id });
    expect(await banner()).toBeNull();
  });

  it("follows its post: new title, taken down, leaders only, expired", async () => {
    const { leader, admin } = await people();
    const post = await saveAnnouncement(leader, form({ expires: true, expiresDate: addDays(today, 1), expiresTime: "12:00" }));
    const keepExpiry = { expires: true, expiresDate: addDays(today, 1), expiresTime: "12:00" };
    await showAnnouncementBanner(admin, { id: post.id });
    const renamed = await saveAnnouncement(leader, edit(await stored(post.id), { ...keepExpiry, title: "Room change today" }));
    expect(renamed.bannerChanged).toBe(true);
    expect((await banner())?.text).toBe("Room change today");
    expect(await archiveAnnouncement(leader, { id: post.id })).toMatchObject({ bannerChanged: true });
    expect(await banner()).toBeNull();

    await restoreAnnouncement(leader, { id: post.id });
    await showAnnouncementBanner(admin, { id: post.id });
    await saveAnnouncement(leader, edit(await stored(post.id), { ...keepExpiry, audience: "leaders" }));
    expect(await banner()).toBeNull();

    await saveAnnouncement(leader, edit(await stored(post.id), { ...keepExpiry, audience: "members" }));
    await showAnnouncementBanner(admin, { id: post.id });
    await runAnnouncementDispatch(from(HOUR / 60));
    const showing = await banner();
    expect(await currentBanner(showing, from(HOUR / 60))).toEqual(showing);
    expect([showing !== null, await currentBanner(showing, from(2 * DAY))]).toEqual([true, null]); // over, though no page retired it yet
    await runAnnouncementDispatch(from(2 * DAY));
    expect(await banner()).toBeNull();
  });

  it("waits, hidden, for a post that isn't out yet, and follows it until then", async () => {
    const { leader, admin } = await people();
    const later = { intent: "schedule", publishDate: addDays(today, 1), publishTime: "08:00" };
    const post = await saveAnnouncement(admin, form({ ...later, title: "Open house" }));
    await setTestSetting(t.db, "announcement", { text: "Open house: bring a friend", href: `/announcements/${post.slug}`, tone: "info" });
    expect(await hiddenBannerNote(await banner())).toMatchObject({ waiting: true, text: expect.stringMatching(/“Open house” goes live: .+ at 8:00 AM, Pacific time/) });

    await runAnnouncementDispatch(NOW); // the next visit used to delete it as "expired"
    expect(await currentBanner(await banner(), NOW)).toBeNull();
    // Its address still follows the title, and so does the banner's link.
    const renamed = await saveAnnouncement(admin, edit(await stored(post.id), { ...later, title: "Spring open house" }));
    expect(await banner()).toEqual({ text: "Open house: bring a friend", href: `/announcements/${renamed.slug}`, tone: "info" });

    const afterwards = new Date(renamed.publishAt!.getTime() + 1);
    await runAnnouncementDispatch(afterwards);
    expect(await currentBanner(await banner(), afterwards)).toMatchObject({ text: "Open house: bring a friend" });
    expect(await hiddenBannerNote(await banner(), afterwards)).toBeNull();

    // A link nobody can open is over, not waiting. A deleted draft takes its banner along.
    const planning = await saveAnnouncement(leader, form({ audience: "leaders", title: "Planning" }));
    expect(await hiddenBannerNote({ text: "x", href: `/announcements/${planning.slug}`, tone: "info" })).toMatchObject({ waiting: false });
    const draft = await saveAnnouncement(admin, form({ intent: "draft", title: "Never mind" }));
    await setTestSetting(t.db, "announcement", { text: "Never mind", href: `/announcements/${draft.slug}`, tone: "info" });
    await deleteAnnouncement(admin, { id: draft.id });
    expect(await banner()).toBeNull();
  });

  it("never touches a banner someone wrote in Settings", async () => {
    const { leader, admin } = await people();
    const post = await saveAnnouncement(leader, form());
    // The advisor put the post up, then reworded it in Settings: a leader's new title doesn't undo that.
    const reworded = { text: "New room! Read this first.", href: `/announcements/${post.slug}`, tone: "info" as const };
    await setTestSetting(t.db, "announcement", reworded);
    await saveAnnouncement(leader, edit(await stored(post.id), { title: "Room change today", category: "deadline" }));
    expect(await banner()).toEqual({ ...reworded, tone: "warning" });

    const written = { text: "Snow day", href: "/meetings", tone: "warning" as const };
    await setTestSetting(t.db, "announcement", written);
    expect(await removeAnnouncementBanner(admin, { id: post.id })).toMatchObject({ bannerChanged: false });
    await archiveAnnouncement(leader, { id: post.id });
    await runAnnouncementDispatch(from(DAY));
    expect(await banner()).toEqual(written);
    expect(await currentBanner(written, from(DAY))).toEqual(written);
  });
});

describe("when an account may no longer publish", () => {
  const planned = { intent: "schedule", publishDate: addDays(today, 1), publishTime: "08:00" };
  const TAKE_AWAY = {
    pausing: (admin: SessionUser, id: string) => banUser(admin, id),
    "a new role": (admin: SessionUser, id: string) => setUserRole(admin, id, "member"),
    "withdrawing a parent's permission": (admin: SessionUser, id: string) => setConsentStatus(admin, id, "pending"),
    deleting: (admin: SessionUser, id: string) => deleteUser(admin, id),
  };

  it.each(Object.entries(TAKE_AWAY))("%s moves what it scheduled back to drafts and tells the advisor once", async (_, takeAway) => {
    const { member, leader, admin } = await people();
    const colleague = await createTestUser(t.db, { role: "leader" });
    const live = await saveAnnouncement(leader, form({ title: "Already out" }));
    const own = [await saveAnnouncement(leader, form({ ...planned, title: "First plan" })), await saveAnnouncement(leader, form({ ...planned, title: "Second plan" }))];
    // They wrote this one, but a colleague checked and scheduled it.
    const checked = await saveAnnouncement(leader, form({ intent: "draft", title: "Checked plan" }));
    await saveAnnouncement(colleague, edit(await stored(checked.id), planned));

    await takeAway(admin, leader.id);
    expect((await Promise.all([...own, live, checked].map(({ id }) => stored(id)))).map((post) => post.status)).toEqual(["draft", "draft", "published", "published"]);
    const log = await t.db.select().from(auditLog).where(eq(auditLog.action, "announcement.unscheduled"));
    expect(log.map((entry) => [entry.actorId, entry.targetId]).sort()).toEqual(own.map(({ id }) => [admin.id, id]).sort());
    const told = await t.db.select().from(notifications).where(eq(notifications.type, "announcement_unscheduled"));
    expect(told).toMatchObject([{ userId: admin.id, title: "2 scheduled announcements are drafts again", href: "/admin/announcements?view=drafts" }]);

    expect(await dispatchDueAnnouncements(from(2 * DAY))).toMatchObject({ posts: 1 });
    expect((await noticesOf(member.id)).map((notice) => notice.title).sort()).toEqual(["Already out", "Checked plan"]);
  });

  it("keeps to what the account lost: an advisor who becomes a leader loses public posts only", async () => {
    const { admin } = await people();
    const former = await createTestUser(t.db, { role: "admin" });
    const forFamilies = await saveAnnouncement(former, form({ ...planned, audience: "public" }));
    const forMembers = await saveAnnouncement(former, form(planned));
    await setUserRole(admin, former.id, "leader");
    expect([(await stored(forFamilies.id)).status, (await stored(forMembers.id)).status]).toEqual(["draft", "published"]);
  });
});

describe("the seed", () => {
  it("adds three demo posts once in development and nothing in production", async () => {
    const { leader, admin } = await people();
    const ctx = { db: t.db, adminId: admin.id, demo: { leaderId: leader.id }, log: () => {} };
    await seed({ ...ctx, env: "production" });
    expect(await t.db.select().from(announcementsPosts)).toHaveLength(0);
    await seed({ ...ctx, env: "development" });
    await seed({ ...ctx, env: "development" });
    const { counts } = await listStaffAnnouncements(leader, { view: "published" });
    expect(counts).toEqual({ published: 2, scheduled: 1, drafts: 0, archived: 0 });
    expect(await listPublicNews()).toHaveLength(1);
    await dispatchDueAnnouncements();
    expect(await t.db.select().from(notifications)).toHaveLength(0);
  });
});
