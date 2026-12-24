import "server-only";
import { and, eq, inArray, isNotNull, isNull, lte, notInArray, or, type SQL } from "drizzle-orm";
import { db, type Database } from "@/db";
import { notifications, siteSettings, user } from "@/db/schema";
import { audit } from "@/lib/audit";
import { notifyMany } from "@/lib/notifications";
import { getSetting, setSetting, SETTING_SCHEMAS, type Announcement as SiteBanner } from "@/lib/settings";
import { truncate } from "@/lib/text";
import { audienceRoles } from "./access";
import { CATEGORY_META, NOTIFICATION_TYPE, type AnnouncementAudience } from "./constants";
import { announcementsPosts as posts, type AnnouncementRow } from "./schema";
import { announcementPath, bannerState, canBeBanner, isBannerOf, momentLabel, phaseOf, summaryOf } from "./service";
import { audienceWhere, liveWhere } from "./visibility";

/**
 * There is no job runner. Pages that members and staff open often call `runAnnouncementDispatch`, which does what
 * came due since the last visit: it sends the one-time notification of posts that went live, takes back the
 * notifications of posts that ended, and takes down a site banner whose post is over.
 */

export type DispatchResult = { posts: number; notified: number };

type NoticeSource = Pick<AnnouncementRow, "slug" | "title" | "summary" | "body" | "category">;
type Claimed = NoticeSource & Pick<AnnouncementRow, "id" | "audience" | "editedBy" | "publishAt">;

/** What the bell shows for a post. */
function noticeText(post: NoticeSource) {
  return { title: post.title, body: summaryOf(post, 160), emoji: CATEGORY_META[post.category].emoji };
}

/** The notifications these posts sent. */
function noticesOf(slugs: readonly string[]): SQL {
  return and(eq(notifications.type, NOTIFICATION_TYPE), inArray(notifications.href, slugs.map(announcementPath)))!;
}

/**
 * Claim live posts nobody was told about yet and notify their audience, all in the caller's transaction. The
 * `notified_at is null` update locks each row: of two concurrent calls the second one waits, sees the claim and
 * skips the post. If anything fails, claim and notifications roll back together.
 *
 * The writer hears about it like everyone else. Only the person who put it out is skipped: `edited_by`, who published
 * or last scheduled it. When that isn't on record, nobody is.
 */
export async function claimAndNotify(tx: Database, now: Date, postId?: string): Promise<{ post: Claimed; notified: number }[]> {
  const claimed: Claimed[] = await tx
    .update(posts)
    .set({ notifiedAt: now })
    .where(and(liveWhere(now), isNull(posts.notifiedAt), postId ? eq(posts.id, postId) : undefined))
    .returning({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      summary: posts.summary,
      body: posts.body,
      category: posts.category,
      audience: posts.audience,
      editedBy: posts.editedBy,
      publishAt: posts.publishAt,
    });
  claimed.sort((a, b) => (a.publishAt?.getTime() ?? 0) - (b.publishAt?.getTime() ?? 0));

  const results: { post: Claimed; notified: number }[] = [];
  for (const post of claimed) {
    const recipients = await tx.select({ id: user.id }).from(user).where(audienceWhere(post.audience, now, post.editedBy));
    const notified = await notifyMany(
      recipients.map((row) => row.id),
      { type: NOTIFICATION_TYPE, href: announcementPath(post.slug), ...noticeText(post) },
      { db: tx },
    );
    await tx.update(posts).set({ notifiedCount: notified }).where(eq(posts.id, post.id));
    results.push({ post, notified });
  }
  return results;
}

/** Give notifications that are already out the post's new text, so a corrected room or a removed name doesn't linger in the bell. */
export async function updateNotices(tx: Database, post: NoticeSource): Promise<void> {
  await tx.update(notifications).set(noticeText(post)).where(noticesOf([post.slug]));
}

/**
 * Take a post's notification out of the bell of everyone who can't open the post anymore, so nobody keeps reading
 * its title and summary there. With an audience, people in it keep theirs.
 */
export async function retractNotices(tx: Database, slugs: readonly string[], keepFor?: AnnouncementAudience): Promise<void> {
  if (slugs.length === 0) return;
  const outsiders = keepFor ? tx.select({ id: user.id }).from(user).where(notInArray(user.role, [...audienceRoles(keepFor)])) : null;
  await tx.delete(notifications).where(and(noticesOf(slugs), outsiders ? inArray(notifications.userId, outsiders) : undefined));
}

/** Ended, but its notifications are still out there. */
function overWhere(now: Date): SQL {
  return and(eq(posts.status, "published"), lte(posts.expiresAt, now), isNotNull(posts.notifiedAt), isNull(posts.closedAt))!;
}

/**
 * Send the one-time notification for every post that has gone live, and take back the ones of posts that have
 * ended. Safe to call on every page view.
 */
export async function dispatchDueAnnouncements(now: Date = new Date()): Promise<DispatchResult> {
  // One cheap read in the usual case (nothing is due), so pages don't open a transaction for it.
  const [due] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(or(and(liveWhere(now), isNull(posts.notifiedAt)), overWhere(now)))
    .limit(1);
  if (!due) return { posts: 0, notified: 0 };

  return db.transaction(async (tx) => {
    const ended = await tx.update(posts).set({ closedAt: now }).where(overWhere(now)).returning({ slug: posts.slug });
    await retractNotices(tx, ended.map((post) => post.slug));
    const results = await claimAndNotify(tx, now);
    for (const { post, notified } of results) {
      await audit(null, "announcement.notified", { targetType: "announcement", targetId: post.id, meta: { title: post.title, notified } }, { db: tx });
    }
    return { posts: results.length, notified: results.reduce((sum, result) => sum + result.notified, 0) };
  });
}

// ---------------------------------------------------------------------------------------------
// Site banner
// ---------------------------------------------------------------------------------------------

/** The current banner, read and locked, so two requests never change it at the same time. */
export async function lockBanner(tx: Database): Promise<SiteBanner | null> {
  const [row] = await tx.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, "announcement")).for("update");
  const parsed = SETTING_SCHEMAS.announcement.safeParse(row?.value ?? null);
  return parsed.success ? parsed.data : null;
}

/**
 * Take the banner down when it still shows this post. Used when the post is over, taken down or no longer for
 * every member: a banner must never point at a page its readers can't open. Returns true when it came down.
 */
export async function clearBannerOf(
  tx: Database,
  post: { id: string; slug: string; title: string },
  actorId: string | null,
  reason: "removed" | "expired" | "archived" | "audience",
): Promise<boolean> {
  if (!isBannerOf(await lockBanner(tx), post.slug)) return false;
  await setSetting("announcement", null, actorId, { db: tx });
  await audit(actorId, "announcement.banner_removed", { targetType: "announcement", targetId: post.id, meta: { title: post.title, reason } }, { db: tx });
  return true;
}

/** The announcement a banner links to, or null when it links somewhere else. */
async function postBehind(banner: SiteBanner | null): Promise<AnnouncementRow | null> {
  const slug = /^\/announcements\/([a-z0-9-]+)$/.exec(banner?.href ?? "")?.[1];
  if (!slug) return null;
  const [post] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  return post ?? null;
}

/** Take the banner down once the announcement behind it is over. One that waits for its announcement stays. */
export async function retireBanner(now: Date = new Date()): Promise<boolean> {
  const post = await postBehind(await getSetting("announcement"));
  return post && bannerState(post, now) === "over" ? db.transaction((tx) => clearBannerOf(tx, post, null, "expired")) : false;
}

/**
 * The banner to show right now: null while its announcement isn't out yet, and once it has ended, even if no page has
 * retired it. For the members' layout, which reads the setting itself.
 */
export async function currentBanner(banner: SiteBanner | null, now: Date = new Date()): Promise<SiteBanner | null> {
  const post = await postBehind(banner);
  return post && bannerState(post, now) !== "up" ? null : banner;
}

/** Why members don't see this banner right now, for Settings. Null when they do. A `waiting` one appears by itself. */
export async function hiddenBannerNote(banner: SiteBanner | null, now: Date = new Date()): Promise<{ waiting: boolean; text: string } | null> {
  const post = await postBehind(banner);
  const state = post && bannerState(post, now);
  if (!post || state === "up") return null;
  const title = `“${truncate(post.title, 80)}”`;
  if (state === "over") {
    return { waiting: false, text: canBeBanner(post.audience) ? `${title} isn't up anymore, so members can't open it.` : `Only student leaders and the advisor can open ${title}.` };
  }
  const when = phaseOf(post, now) === "scheduled" && post.publishAt ? `when ${title} goes live: ${momentLabel(post.publishAt, now)}, Pacific time` : `once ${title} is published`;
  return { waiting: true, text: `It appears by itself ${when}.` };
}

/**
 * What pages call: everything that came due, without ever failing the page. A problem is logged, and the next
 * visit tries again because the claims rolled back.
 */
export async function runAnnouncementDispatch(now: Date = new Date()): Promise<void> {
  try {
    await dispatchDueAnnouncements(now);
    await retireBanner(now);
  } catch (error) {
    console.error("[announcements] Could not catch up on due announcements", error);
  }
}
