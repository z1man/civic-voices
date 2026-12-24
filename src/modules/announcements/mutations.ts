import "server-only";
import { and, count, eq, isNotNull, isNull, like, max, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { CLUB } from "@/config/club";
import { db, type Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { addDays } from "@/lib/dates";
import { checkText, TEXT_FLAG_LABELS } from "@/lib/moderation";
import { listNotifications, markRead } from "@/lib/notifications";
import { setSetting, type Announcement as SiteBanner } from "@/lib/settings";
import { plural, slugify } from "@/lib/text";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { uniqueSlug } from "@/modules/blog/service";
import { assertCanManage, canDelete, requirePublisher, requireReader } from "./access";
import { ANNOUNCEMENT_LIMITS, CONFLICT, NOTIFICATION_TYPE, type AnnouncementPhase } from "./constants";
import { claimAndNotify, clearBannerOf, lockBanner, retractNotices, updateNotices } from "./dispatch";
import { announcementsPosts as posts, announcementsReads as reads, type AnnouncementRow } from "./schema";
import { announcementPath, bannerFor, canBeBanner, clubInstant, hasBeenLive, isBannerOf, phaseOf, restoredPhase, safeLink, textMark } from "./service";
import { announcementInputSchema, announcementRefSchema, confirmSchema, pinSchema, publishSchema, type AnnouncementFields } from "./validation";
import { audienceWhere, countedRead, visibleTo } from "./visibility";

/**
 * Announcement write services. Every function validates its input, reloads the acting account, authorizes and
 * works in one transaction with the post locked. Server Actions (`actions.ts`) add rate limits and revalidation;
 * DB tests call these directly. Staff actions are audited.
 */

type Viewer = Pick<SessionUser, "id">;
type Opts = { now?: Date };

const unavailable = () => new UserFacingError("That announcement isn't available anymore.");

/** A failure that belongs to one form field (the editor shows it there). */
export class FieldError extends UserFacingError {
  readonly field: string;
  constructor(field: string, message: string) {
    super(message);
    this.name = "FieldError";
    this.field = field;
  }
}

/**
 * People confirmed the old text while it was being changed, and the person saving had no choice about that on screen.
 * Nothing is saved until they say whether everyone should confirm again.
 */
export class ConfirmedMeanwhile extends UserFacingError {
  readonly confirmed: number;
  constructor(confirmed: number) {
    super(`${plural(confirmed, "person", "people")} confirmed the earlier text while you were editing. Should everyone confirm again?`);
    this.name = "ConfirmedMeanwhile";
    this.confirmed = confirmed;
  }
}

function validated<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    throw new FieldError(String(issue?.path[0] ?? ""), issue?.message ?? "Please check the form.");
  }
  return parsed.data;
}

async function lockPost(tx: Database, id: string): Promise<AnnouncementRow | null> {
  const [post] = await tx.select().from(posts).where(eq(posts.id, id)).for("update");
  return post ?? null;
}

// ---------------------------------------------------------------------------------------------
// What staff may write
// ---------------------------------------------------------------------------------------------

/**
 * Members, families and search engines read this text, so flagged language and contact details are refused.
 * Street addresses are fine (an event may be at a public venue), and so is the advisor's published email.
 */
function assertCleanText(field: string, label: string, text: string): void {
  if (!text) return;
  const flags = checkText(text.replaceAll(CLUB.advisor.email, "")).flags.filter((flag) => flag !== "address");
  if (flags.includes("profanity")) throw new FieldError(field, `Please reword the ${label}: our filter flagged some of its language.`);
  if (flags.length > 0) {
    const kinds = flags.map((flag) => TEXT_FLAG_LABELS[flag].toLowerCase()).join(", ");
    throw new FieldError(field, `Please take personal contact details (${kinds}) out of the ${label}. Use the link button for a web page.`);
  }
}

function assertCleanPost(post: { title: string; summary: string; body: string; linkLabel?: string | null }): void {
  assertCleanText("title", "title", post.title);
  assertCleanText("summary", "summary", post.summary);
  assertCleanText("body", "announcement", post.body);
  assertCleanText("linkLabel", "button text", post.linkLabel ?? "");
}

function assertWithinReach(field: string, date: Date, now: Date): void {
  const limit = clubDateTime(addDays(clubDayKey(now), ANNOUNCEMENT_LIMITS.daysAhead + 1), "00:00");
  if (date.getTime() >= limit.getTime()) throw new FieldError(field, "Pick a date within the next year.");
}

/** Publish and expiry instants for the chosen intent, checked against each other and the clock. */
function resolveDates(data: AnnouncementFields, existing: AnnouncementRow | null, live: boolean, now: Date) {
  const planned = clubInstant(data.publishDate, data.publishTime);
  const publishAt = live ? existing!.publishAt : data.intent === "publish" ? now : planned;
  if (data.intent === "schedule" && !live) {
    if (!publishAt || publishAt.getTime() <= now.getTime()) {
      throw new FieldError("publishTime", "That time has already passed. Pick a later one, or publish it now.");
    }
    assertWithinReach("publishDate", publishAt, now);
  }

  const expiresAt = data.expires ? clubInstant(data.expiresDate, data.expiresTime) : null;
  if (expiresAt) {
    // A typo in an expired post can be fixed without moving its end date.
    const unchanged = existing?.expiresAt?.getTime() === expiresAt.getTime();
    if (data.intent !== "draft" && !(live && unchanged) && expiresAt.getTime() <= now.getTime()) {
      throw new FieldError("expiresTime", "That time has already passed, so nobody would see it. Pick a later one.");
    }
    if (publishAt && data.intent !== "draft" && expiresAt.getTime() <= publishAt.getTime()) {
      throw new FieldError("expiresTime", "It has to come down after it goes live.");
    }
    assertWithinReach("expiresDate", expiresAt, now);
  }
  return { publishAt, expiresAt };
}

/** A free slug for the title. After two lost races for it (`attempt` > 1), a short random suffix settles the matter. */
async function pickSlug(tx: Database, title: string, id: string, attempt: number): Promise<string> {
  const base = slugify(title, "announcement");
  const rows = await tx
    .select({ slug: posts.slug })
    .from(posts)
    .where(and(ne(posts.id, id), or(eq(posts.slug, base), like(posts.slug, `${base}-%`))));
  const slug = uniqueSlug(base, new Set(rows.map((row) => row.slug)));
  return attempt > 1 ? `${slug}-${crypto.randomUUID().slice(0, 6)}` : slug;
}

/**
 * Keep the site banner in step with its post: same title and address, and gone when members can't open the post. Words
 * or a style the advisor changed in Settings stay as they are.
 */
async function syncBanner(tx: Database, before: AnnouncementRow, after: AnnouncementRow, actorId: string): Promise<boolean> {
  if (!canBeBanner(after.audience)) return clearBannerOf(tx, before, actorId, "audience");
  if (before.title === after.title && before.category === after.category && before.slug === after.slug) return false;
  const banner = await lockBanner(tx);
  if (!banner || !isBannerOf(banner, before.slug)) return false;
  const [was, is] = [bannerFor(before), bannerFor(after)];
  const next = { href: is.href, text: banner.text === was.text ? is.text : banner.text, tone: banner.tone === was.tone ? is.tone : banner.tone };
  if (next.href === banner.href && next.text === banner.text && next.tone === banner.tone) return false;
  await setSetting("announcement", next, actorId, { db: tx });
  return true;
}

// ---------------------------------------------------------------------------------------------
// Staff: write, schedule, publish
// ---------------------------------------------------------------------------------------------

export type SavedAnnouncement = {
  id: string;
  slug: string;
  version: number;
  phase: AnnouncementPhase;
  publishAt: Date | null;
  /** First save of a new post. */
  created: boolean;
  /** How many people the one-time notification just reached (null when none went out now). */
  notified: number | null;
  /** Everyone was asked to confirm again. */
  askedAgain: boolean;
  /** The site banner changed too, so every members page needs a refresh. */
  bannerChanged: boolean;
};

const READER_FIELDS = ["title", "summary", "body", "category", "linkUrl", "linkLabel"] as const;
const SETTING_FIELDS = ["audience", "expiresAt", "pinned", "needsAck"] as const;
/** What has to match for a save to be the previous one, sent again. */
const SAME_SAVE = [...READER_FIELDS, ...SETTING_FIELDS, "status", "publishAt"] as const;

/** Names of the fields that differ, for the audit log and the "Updated" date. */
function changedFields(before: AnnouncementRow, after: AnnouncementRow, fields: readonly (keyof AnnouncementRow)[]): string[] {
  const value = (row: AnnouncementRow, field: keyof AnnouncementRow) => {
    const raw = row[field];
    return raw instanceof Date ? raw.getTime() : raw;
  };
  return fields.filter((field) => value(before, field) !== value(after, field));
}

/**
 * From this moment on confirmations count again: always after the latest read record. The caller holds the post's lock
 * and confirming waits for it, so an answer to the earlier text can't slip in between.
 */
async function askAgainFrom(tx: Database, postId: string, now: Date): Promise<Date> {
  const [row] = await tx.select({ last: max(reads.readAt) }).from(reads).where(eq(reads.postId, postId));
  return row?.last && row.last >= now ? new Date(row.last.getTime() + 1) : now;
}

/** Confirmations that count right now, as staff see them. The caller holds the post's lock, so none can come in between. */
async function confirmedSoFar(tx: Database, post: AnnouncementRow, now: Date): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(reads)
    .innerJoin(posts, countedRead())
    .innerJoin(user, eq(user.id, reads.userId))
    .where(and(eq(posts.id, post.id), isNotNull(reads.acknowledgedAt), audienceWhere(post.audience, now, post.authorId)));
  return row?.n ?? 0;
}

/**
 * Create or change a post (see `announcementInputSchema` for the intents). The id comes from the form, so sending the
 * first save twice makes one draft. Every save names the version it started from (0 for a new post).
 */
export async function saveAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<SavedAnnouncement> {
  const data = validated(announcementInputSchema, input);
  const now = opts.now ?? new Date();
  assertCleanPost(data);

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.transaction((tx) => save(tx, viewer, data, now, attempt));
    } catch (error) {
      // Another post took the slug a moment ago, or this same first save arrived twice. The next try sees the winner.
      if (attempt < 3 && isUniqueViolation(error)) continue;
      throw error;
    }
  }
}

async function save(tx: Database, viewer: Viewer, data: AnnouncementFields, now: Date, attempt: number): Promise<SavedAnnouncement> {
  const actor = await requirePublisher(viewer, tx, { writesText: true });
  const existing = await lockPost(tx, data.id);
  if (!existing && data.version > 0) throw unavailable();
  assertCanManage(actor, data.audience, ...(existing ? [existing.audience] : []));
  // One version behind their own last save can be that same save sent again, because its answer got lost. It is accepted
  // when nothing differs (below). A second tab with other text, or anyone else's newer version, is a conflict.
  const behind = existing ? existing.version - data.version : 0;
  if (existing && behind !== 0 && !(behind === 1 && existing.editedBy === actor.id)) throw new UserFacingError(CONFLICT);

  const phase = existing ? phaseOf(existing, now) : "draft";
  if (phase === "archived") throw new UserFacingError("This announcement is archived. Restore it before you edit it.");
  // A scheduled post may go live while someone edits it; then every save changes the live post in place.
  const live = phase === "live" || phase === "expired";
  if (live && data.intent === "draft") throw new UserFacingError("It's already live, so it can't go back to drafts. Take it down from its page instead.");
  if (!live && data.intent === "save") throw new UserFacingError("Choose Save draft, Schedule, or Publish now.");

  const { publishAt, expiresAt } = resolveDates(data, existing, live, now);
  const linkUrl = data.linkUrl ? safeLink(data.linkUrl) : null;
  const values = {
    title: data.title,
    summary: data.summary,
    body: data.body,
    category: data.category,
    audience: data.audience,
    status: data.intent === "draft" ? ("draft" as const) : ("published" as const),
    publishAt,
    expiresAt,
    pinned: data.pinned,
    needsAck: data.needsAck,
    linkUrl,
    linkLabel: linkUrl ? data.linkLabel || null : null,
    slug: existing && hasBeenLive(existing, now) ? existing.slug : await pickSlug(tx, data.title, data.id, attempt),
  };

  let post: AnnouncementRow;
  let textChanges: string[] = [];
  let changed: string[] = [];
  let askedAgain = false;
  if (existing) {
    const next = { ...existing, ...values };
    textChanges = changedFields(existing, next, READER_FIELDS);
    changed = [...textChanges, ...changedFields(existing, next, SETTING_FIELDS)];
    if (behind === 1 && changedFields(existing, next, SAME_SAVE).length > 0) throw new UserFacingError(CONFLICT);
    if (live && data.needsAck && data.confirmAgain === undefined && textChanges.length > 0) {
      const confirmed = await confirmedSoFar(tx, next, now);
      if (confirmed > 0) throw new ConfirmedMeanwhile(confirmed);
    }
    // The same save sent again asks only if the first one didn't: people may have confirmed the new text since.
    const alreadyAsked = behind === 1 && existing.confirmSince !== null && existing.confirmSince >= existing.updatedAt;
    askedAgain = data.needsAck && data.confirmAgain === true && !alreadyAsked;
    [post] = await tx
      .update(posts)
      .set({
        ...values,
        confirmSince: askedAgain ? await askAgainFrom(tx, existing.id, now) : existing.confirmSince,
        editedBy: actor.id,
        editedAt: live && textChanges.length > 0 ? now : existing.editedAt,
        closedAt: null,
        version: existing.version + 1,
        updatedAt: now,
      })
      .where(eq(posts.id, existing.id))
      .returning();
  } else {
    [post] = await tx.insert(posts).values({ id: data.id, authorId: actor.id, editedBy: actor.id, ...values, createdAt: now, updatedAt: now }).returning();
  }

  const bannerChanged = existing ? await syncBanner(tx, existing, post, actor.id) : false;
  if (existing && live) {
    if (textChanges.length > 0) await updateNotices(tx, post);
    if (existing.audience !== post.audience) await retractNotices(tx, [post.slug], post.audience);
  }
  const [sent] = phaseOf(post, now) === "live" && !post.notifiedAt ? await claimAndNotify(tx, now, post.id) : [];
  const notified = sent ? sent.notified : null;

  const meta = { title: post.title, audience: post.audience, ...(askedAgain ? { confirmAgain: true } : {}) };
  const log = (action: string, extra: Record<string, unknown> = {}) =>
    audit(actor.id, action, { targetType: "announcement", targetId: post.id, meta: { ...meta, ...extra } }, { db: tx });
  if (live) await log("announcement.edited", { changed, ...(notified === null ? {} : { notified }) });
  else if (data.intent === "publish") await log("announcement.published", { notified: notified ?? 0 });
  else if (data.intent === "schedule") await log("announcement.scheduled", { publishAt: post.publishAt?.toISOString() });
  else if (!existing) await log("announcement.drafted");
  else if (phase === "scheduled") await log("announcement.unscheduled");

  return {
    id: post.id,
    slug: post.slug,
    version: post.version,
    phase: phaseOf(post, now),
    publishAt: post.publishAt,
    created: !existing,
    notified,
    askedAgain,
    bannerChanged,
  };
}

/** Publish a draft or a scheduled post right away, exactly as shown on its page (same version). */
export async function publishAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<SavedAnnouncement> {
  const data = validated(publishSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const actor = await requirePublisher(viewer, tx, { writesText: true });
    const post = await lockPost(tx, data.id);
    if (!post) throw unavailable();
    assertCanManage(actor, post.audience);
    const phase = phaseOf(post, now);
    if (phase === "archived") throw new UserFacingError("This announcement is archived. Restore it first.");
    if (phase !== "draft" && phase !== "scheduled") throw new UserFacingError("This announcement is already published.");
    if (post.version !== data.version) throw new UserFacingError(CONFLICT);
    if (!post.body.trim()) throw new UserFacingError("Write the announcement before you publish it.");
    if (post.expiresAt && post.expiresAt.getTime() <= now.getTime()) {
      throw new UserFacingError("Its end date has already passed, so nobody would see it. Edit the date first.");
    }
    assertCleanPost(post);

    const [updated] = await tx
      .update(posts)
      .set({ status: "published", publishAt: now, editedBy: actor.id, version: post.version + 1, updatedAt: now })
      .where(eq(posts.id, post.id))
      .returning();
    const [sent] = updated.notifiedAt ? [] : await claimAndNotify(tx, now, post.id);
    const notified = sent ? sent.notified : null;
    await audit(
      actor.id,
      "announcement.published",
      { targetType: "announcement", targetId: post.id, meta: { title: post.title, audience: post.audience, notified: notified ?? 0 } },
      { db: tx },
    );
    return { id: post.id, slug: post.slug, version: updated.version, phase: "live", publishAt: now, created: false, notified, askedAgain: false, bannerChanged: false };
  });
}

/** Lock a post the actor may change, for the one-click staff actions below. */
async function managedPost(tx: Database, viewer: Viewer, id: string): Promise<{ actor: SessionUser; post: AnnouncementRow }> {
  const actor = await requirePublisher(viewer, tx);
  const post = await lockPost(tx, id);
  if (!post) throw unavailable();
  assertCanManage(actor, post.audience);
  return { actor, post };
}

export type AnnouncementChange = { id: string; slug: string; title: string; bannerChanged: boolean };

const change = (post: AnnouncementRow, bannerChanged = false): AnnouncementChange => ({ id: post.id, slug: post.slug, title: post.title, bannerChanged });

const staffTarget = (post: AnnouncementRow, meta: Record<string, unknown> = {}) => ({
  targetType: "announcement",
  targetId: post.id,
  meta: { title: post.title, audience: post.audience, ...meta },
});

/** Take a scheduled post off the schedule. The date stays on the draft as a suggestion. */
export async function unscheduleAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    const phase = phaseOf(post, now);
    if (phase === "live" || phase === "expired") throw new UserFacingError("It has already gone live. Take it down instead.");
    if (phase !== "scheduled") throw new UserFacingError("This announcement isn't scheduled.");
    await tx.update(posts).set({ status: "draft", editedBy: actor.id, version: post.version + 1, updatedAt: now }).where(eq(posts.id, id));
    await audit(actor.id, "announcement.unscheduled", staffTarget(post), { db: tx });
    return change(post);
  });
}

/** Take a live or expired post off the notice board, the news page, the site banner and out of everyone's bell. */
export async function archiveAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    const phase = phaseOf(post, now);
    if (phase === "archived") throw new UserFacingError("This announcement is already archived.");
    if (phase !== "live" && phase !== "expired") throw new UserFacingError("Only published announcements can be taken down.");
    await tx.update(posts).set({ status: "archived", editedBy: actor.id, version: post.version + 1, updatedAt: now }).where(eq(posts.id, id));
    await retractNotices(tx, [post.slug]);
    const bannerChanged = await clearBannerOf(tx, post, actor.id, "archived");
    await audit(actor.id, "announcement.archived", staffTarget(post), { db: tx });
    return change(post, bannerChanged);
  });
}

/**
 * Undo a takedown: the post is back where it was, with its original date. When its end date has passed it comes
 * back as a draft instead, without that date.
 */
export async function restoreAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange & { phase: "live" | "draft" }> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    if (post.status !== "archived") throw new UserFacingError("This announcement isn't archived.");
    const phase = restoredPhase(post, now);
    await tx
      .update(posts)
      .set({
        ...(phase === "live" ? { status: "published" as const } : { status: "draft" as const, expiresAt: null }),
        closedAt: null,
        editedBy: actor.id,
        version: post.version + 1,
        updatedAt: now,
      })
      .where(eq(posts.id, id));
    // Only reaches people if the post was taken down before anyone was notified.
    if (phase === "live" && !post.notifiedAt) await claimAndNotify(tx, now, id);
    await audit(actor.id, "announcement.restored", staffTarget(post, { to: phase }), { db: tx });
    return { ...change(post), phase };
  });
}

/** Delete a draft or an archived post for good, with its read records (see `canDelete`). */
export async function deleteAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    const phase = phaseOf(post, now);
    if (phase !== "draft" && phase !== "archived") {
      throw new UserFacingError(phase === "scheduled" ? "Move it back to drafts before you delete it." : "Take it down before you delete it.");
    }
    const seen = hasBeenLive(post, now);
    if (!canDelete(actor, post, seen)) {
      throw new UserFacingError(
        seen
          ? `This announcement has been out, so only ${CLUB.advisor.name} can delete it for good.`
          : `You can delete drafts you wrote. Ask the writer or ${CLUB.advisor.name} to delete this one.`,
      );
    }
    await tx.delete(posts).where(eq(posts.id, id));
    const bannerChanged = await clearBannerOf(tx, post, actor.id, "removed");
    await audit(actor.id, "announcement.deleted", staffTarget(post), { db: tx });
    return change(post, bannerChanged);
  });
}

/** Keep a post at the top of the notice board, or let it move down with the others. */
export async function setAnnouncementPinned(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange & { pinned: boolean }> {
  const { id, pinned } = validated(pinSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    if (post.status === "archived") throw new UserFacingError("This announcement is archived. Restore it before you pin it.");
    if (post.pinned !== pinned) {
      await tx.update(posts).set({ pinned, editedBy: actor.id, version: post.version + 1, updatedAt: now }).where(eq(posts.id, id));
      await audit(actor.id, pinned ? "announcement.pinned" : "announcement.unpinned", staffTarget(post), { db: tx });
    }
    return { ...change(post), pinned };
  });
}

// ---------------------------------------------------------------------------------------------
// Site banner (`settings.manage`)
// ---------------------------------------------------------------------------------------------

function assertBannerAccess(actor: SessionUser): void {
  if (!can(actor, "settings.manage")) throw new UserFacingError(`Only ${CLUB.advisor.name} can change the site banner.`);
}

/** Show a live post's title at the top of every members page. Replaces whatever banner is up. */
export async function showAnnouncementBanner(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<AnnouncementChange & { banner: SiteBanner }> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    assertBannerAccess(actor);
    if (phaseOf(post, now) !== "live") throw new UserFacingError("Only an announcement that is live can be the site banner.");
    if (!canBeBanner(post.audience)) throw new UserFacingError("Every member sees the site banner, so a leaders-only announcement can't be shown there.");
    await lockBanner(tx);
    const banner = bannerFor(post);
    await setSetting("announcement", banner, actor.id, { db: tx });
    await audit(actor.id, "announcement.banner_shown", staffTarget(post), { db: tx });
    return { ...change(post, true), banner };
  });
}

/** Take the banner down if it is still this post's. */
export async function removeAnnouncementBanner(viewer: Viewer, input: unknown): Promise<AnnouncementChange> {
  const { id } = validated(announcementRefSchema, input);
  return db.transaction(async (tx) => {
    const { actor, post } = await managedPost(tx, viewer, id);
    assertBannerAccess(actor);
    return change(post, await clearBannerOf(tx, post, actor.id, "removed"));
  });
}

// ---------------------------------------------------------------------------------------------
// Readers
// ---------------------------------------------------------------------------------------------

/** Clear the bell notice for posts the member has now read (only their own, through the shared service). */
async function clearNotices(tx: Database, userId: string, paths: ReadonlySet<string>): Promise<void> {
  const unread = await listNotifications(userId, { unreadOnly: true, limit: 100, db: tx });
  for (const notice of unread) {
    if (notice.type === NOTIFICATION_TYPE && notice.href && paths.has(notice.href)) await markRead(userId, notice.id, { db: tx });
  }
}

/** A post they can open right now. The shared lock waits for a save in progress, which may ask everyone to confirm again. */
async function visiblePost(tx: Database, reader: SessionUser, id: string, now: Date) {
  const [post] = await tx
    .select({
      id: posts.id,
      slug: posts.slug,
      needsAck: posts.needsAck,
      publishAt: posts.publishAt,
      editedAt: posts.editedAt,
      confirmSince: posts.confirmSince,
    })
    .from(posts)
    .where(and(eq(posts.id, id), visibleTo(reader, now)))
    .limit(1)
    .for("share");
  if (!post) throw unavailable();
  return post;
}

const later = (a: Date, b: Date | null) => (b && b > a ? b : a);

/**
 * Remember that they opened these posts. A record that doesn't count anymore (see `countedRead`) starts over: read now,
 * not confirmed. Returns for how many posts something changed.
 */
async function recordReads(tx: Database, userId: string, opened: readonly { id: string; confirmSince: Date | null }[], now: Date): Promise<number> {
  const rows = await tx
    .insert(reads)
    .values(opened.map((post) => ({ postId: post.id, userId, readAt: later(now, post.confirmSince) })))
    .onConflictDoUpdate({
      target: [reads.postId, reads.userId],
      set: { readAt: sql`excluded.read_at`, acknowledgedAt: null },
      setWhere: sql`${reads.readAt} < (select ${posts.confirmSince} from ${posts} where ${posts.id} = ${reads.postId})`,
    })
    .returning({ id: reads.id });
  return rows.length;
}

/** Remember that the member opened a post. Opening it again changes nothing. */
export async function markAnnouncementRead(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; changed: boolean }> {
  const { id } = validated(announcementRefSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const reader = await requireReader(viewer, tx);
    const post = await visiblePost(tx, reader, id, now);
    const changed = (await recordReads(tx, reader.id, [post], now)) > 0;
    if (changed) await clearNotices(tx, reader.id, new Set([announcementPath(post.slug)]));
    return { slug: post.slug, changed };
  });
}

/**
 * "I've read this". The first confirmation counts; repeating it keeps the original time. `seen` says which text they had
 * on screen: when it has changed since, nothing is confirmed (`acknowledgedAt` null).
 */
export async function acknowledgeAnnouncement(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ slug: string; acknowledgedAt: Date | null }> {
  const { id, seen } = validated(confirmSchema, input);
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const reader = await requireReader(viewer, tx);
    const post = await visiblePost(tx, reader, id, now);
    if (!post.needsAck) throw new UserFacingError("This announcement doesn't need a confirmation.");
    if (seen !== undefined && seen !== textMark(post)) return { slug: post.slug, acknowledgedAt: null };

    await recordReads(tx, reader.id, [post], now);
    const mine = and(eq(reads.postId, post.id), eq(reads.userId, reader.id));
    await tx.update(reads).set({ acknowledgedAt: later(now, post.confirmSince) }).where(and(mine, isNull(reads.acknowledgedAt)));
    const [row] = await tx.select({ acknowledgedAt: reads.acknowledgedAt }).from(reads).where(mine).limit(1);
    await clearNotices(tx, reader.id, new Set([announcementPath(post.slug)]));
    return { slug: post.slug, acknowledgedAt: row.acknowledgedAt };
  });
}

/** Mark everything on the member's notice board as read. Confirmations stay open: those need a person to read. */
export async function markAllAnnouncementsRead(viewer: Viewer, opts: Opts = {}): Promise<{ marked: number }> {
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const reader = await requireReader(viewer, tx);
    const unopened = await tx
      .select({ id: posts.id, slug: posts.slug, authorId: posts.authorId, confirmSince: posts.confirmSince })
      .from(posts)
      .leftJoin(reads, countedRead(reader.id))
      .where(and(visibleTo(reader, now), isNull(reads.id)));
    if (unopened.length === 0) return { marked: 0 };
    await recordReads(tx, reader.id, unopened, now);
    await clearNotices(tx, reader.id, new Set(unopened.map((post) => announcementPath(post.slug))));
    // Their own posts never show as unread, so they don't count here either.
    return { marked: unopened.filter((post) => post.authorId !== reader.id).length };
  });
}
