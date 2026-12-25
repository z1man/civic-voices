import "server-only";
import { and, desc, eq, inArray, ne, not, sql, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { reports, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can, rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { notify, notifyMany } from "@/lib/notifications";
import { truncate } from "@/lib/text";
import { MODERATION_SOURCES, getModerationSource } from "@/modules/moderation-sources";
import { createReport, type NewReport } from "./index";
import { CONTENT_STATUS_LABELS, REPORT_REASONS, type ContentStatus, type ModerationItem, type ModerationSource, type ReportSnapshot } from "./types";
import { assertSameVersion } from "./version";

/**
 * Admin moderation queue + reports, built on every module's `ModerationSource`
 * (`src/modules/moderation-sources.ts`). Every function takes the acting user and requires
 * `content.moderate`; status changes and report resolutions are audited.
 *
 * Conflicts of interest: the advisor (admin) can handle everything. Other moderators (student
 * leaders) never see or act on their own content, reports about themselves, reports about their
 * content, or reports whose author can't be verified — those go to the advisor only. Leaders also
 * never learn who filed a report.
 */

/** What the rules below need to know about a moderator. */
type Moderator = Pick<SessionUser, "id" | "role">;

function assertModerator(actor: SessionUser): void {
  if (!can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
}

/** Only the advisor may moderate anything, including items that involve themselves. */
function isUnrestricted(actor: Moderator): boolean {
  return actor.role === "admin";
}

const OWN_CONTENT_MESSAGE = "You can't moderate your own posts — the advisor will review them.";
const ABOUT_YOU_MESSAGE = "This report involves you or something you posted, so the advisor will handle it.";

/** Every function accepts `sources` to override the registry (handy in tests). */
type SourceOpts = { sources?: readonly ModerationSource[] };

function findSource(type: string, opts: SourceOpts): ModerationSource | undefined {
  return opts.sources ? opts.sources.find((s) => s.type === type) : getModerationSource(type);
}

function sourceFor(type: string, opts: SourceOpts): ModerationSource {
  const source = findSource(type, opts);
  if (!source) throw new UserFacingError(`Unknown content type "${type}".`);
  return source;
}

/** A restricted moderator wrote this item, or it is about their work. */
function isOwnItem(actor: Moderator, item: { authorId: string | null; subjectId?: string } | null | undefined): boolean {
  return !isUnrestricted(actor) && !!item && (item.authorId === actor.id || item.subjectId === actor.id);
}

type ReportTarget = { targetType: string; targetId: string };

/** What we know about a reported item: the item (null if deleted) or why it couldn't be loaded. */
type TargetInfo = { source?: ModerationSource; item: ModerationItem | null; lookup: "ok" | "unknown_type" | "error" };

const targetKey = (t: ReportTarget) => `${t.targetType}\u0000${t.targetId}`;

async function loadTargets(targets: readonly ReportTarget[], opts: SourceOpts): Promise<Map<string, TargetInfo>> {
  const infos = new Map<string, TargetInfo>();
  const unique = [...new Map(targets.map((t) => [targetKey(t), t])).values()];
  await Promise.all(
    unique.map(async (target) => {
      if (target.targetType === "user") {
        infos.set(targetKey(target), { item: null, lookup: "ok" });
        return;
      }
      const source = findSource(target.targetType, opts);
      if (!source) {
        infos.set(targetKey(target), { item: null, lookup: "unknown_type" });
        return;
      }
      try {
        infos.set(targetKey(target), { source, item: await source.getItem(target.targetId), lookup: "ok" });
      } catch (error) {
        console.error(`[moderation] getItem failed for ${target.targetType}`, error);
        infos.set(targetKey(target), { source, item: null, lookup: "error" });
      }
    }),
  );
  return infos;
}

/**
 * May this moderator handle a report on `target`? Restricted moderators can't handle reports about
 * themselves or their content — and when authorship can't be verified (unregistered type, lookup error, or a
 * deleted item without a snapshot) the report goes to the advisor.
 */
function canHandleReport(
  actor: Moderator,
  target: ReportTarget & { snapshot: Pick<ReportSnapshot, "authorId" | "subjectId"> | null },
  info: TargetInfo | undefined,
): boolean {
  if (isUnrestricted(actor)) return true;
  if (target.targetType === "user") return target.targetId !== actor.id;
  if (!info || info.lookup !== "ok") return false;
  if (info.item) return !isOwnItem(actor, info.item);
  return !!target.snapshot?.authorId && !isOwnItem(actor, target.snapshot);
}

const textOf = (item: ModerationItem) => item.fullText ?? item.excerpt;

/**
 * File a report with a copy of what it is about, so changing or deleting the item later doesn't hide it from moderators.
 * The report comes first: some sources only show an item that was taken back while a report about it is open.
 * Notifies the moderators who can handle it, so a leader never hears of a report about their own posts.
 */
export async function fileReport(input: NewReport, opts: SourceOpts & { db?: Database } = {}): Promise<{ id: string; duplicate: boolean }> {
  const database = opts.db ?? defaultDb;
  const report = await createReport(input, { db: database });
  if (report.duplicate) return report;
  const info = (await loadTargets([input], opts)).get(targetKey(input));
  const item = info?.item;
  const snapshot: ReportSnapshot | null = item
    ? { title: item.title, text: textOf(item), authorId: item.authorId, authorName: item.authorName, subjectId: item.subjectId }
    : null;
  if (snapshot) await database.update(reports).set({ snapshot }).where(eq(reports.id, report.id));

  const moderators = await database
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(and(inArray(user.role, rolesWith("content.moderate")), eq(user.banned, false)));
  await notifyMany(
    moderators.filter((person) => person.id !== input.reporterId && canHandleReport(person, { ...input, snapshot }, info)).map((person) => person.id),
    { type: "report", title: "New report to review", body: reasonLabel(input.reason), href: "/admin/reports", emoji: "triangular-flag" },
    { db: database },
  );
  return report;
}

/** The reported words, when the item has changed or is gone since. */
function originalOf({ status, snapshot }: { status: ReportStatus; snapshot: ReportSnapshot | null }, item: ModerationItem | null | undefined): ReportSnapshot | null {
  if (status !== "open" || !snapshot || (item && item.title === snapshot.title && textOf(item) === snapshot.text)) return null;
  return snapshot;
}

/** Closing a report clears the reported words. The ids stay: leaders never see reports about their own posts. */
const withoutWords = sql<ReportSnapshot | null>`${reports.snapshot} || '{"title":"","text":"","authorName":""}'::jsonb`;

/** SQL: hide reports about the actor's own account from restricted moderators. */
function notAboutActor(actor: SessionUser): SQL | undefined {
  if (isUnrestricted(actor)) return undefined;
  return not(and(eq(reports.targetType, "user"), eq(reports.targetId, actor.id))!);
}

export type QueueOptions = SourceOpts & { limit?: number; types?: string[] };

/** Pending items across all sources (or `types`), oldest first. Leaders don't see their own items. */
export async function listQueue(actor: SessionUser, opts: QueueOptions = {}): Promise<ModerationItem[]> {
  assertModerator(actor);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  // Over-fetch for restricted moderators so excluding their own items doesn't leave the page short.
  const perSource = isUnrestricted(actor) ? limit : Math.min(limit * 2, 400);
  const sources = (opts.sources ?? MODERATION_SOURCES).filter((s) => !opts.types || opts.types.includes(s.type));
  const lists = await Promise.all(
    sources.map(async (source) => {
      try {
        return await source.listPending(perSource);
      } catch (error) {
        console.error(`[moderation] listPending failed for ${source.type}`, error);
        return [];
      }
    }),
  );
  return lists
    .flat()
    .filter((item) => !isOwnItem(actor, item))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(0, limit);
}

export type QueueCount = { total: number; bySource: { type: string; label: string; count: number }[] };

/** Pending counts per source (nav badges, admin overview) — consistent with what `listQueue` shows the actor. */
export async function countQueue(actor: SessionUser, opts: SourceOpts = {}): Promise<QueueCount> {
  assertModerator(actor);
  const sources = opts.sources ?? MODERATION_SOURCES;
  const bySource = await Promise.all(
    sources.map(async (source) => {
      let count = 0;
      try {
        count = await source.countPending();
        if (!isUnrestricted(actor) && count > 0) {
          const pending = await source.listPending(Math.min(count, 500));
          count = Math.max(0, count - pending.filter((item) => isOwnItem(actor, item)).length);
        }
      } catch (error) {
        console.error(`[moderation] countPending failed for ${source.type}`, error);
      }
      return { type: source.type, label: source.label, count };
    }),
  );
  return { total: bySource.reduce((sum, s) => sum + s.count, 0), bySource };
}

/** What the author is told. Authors can open and edit their own items in every module, whatever the status. */
function authorMessage(status: ContentStatus, source: ModerationSource, item: ModerationItem): { title: string; body: string; emoji: string } | null {
  if (status === "published") {
    const { title, body } = source.approvedNotice ?? { title: "Your post is live", body: "A moderator approved it — thanks for sharing!" };
    const name = truncate(item.title, 100);
    return { title, body: name ? `${name.includes("“") ? name : `“${name}”`} · ${body}` : body, emoji: "check-mark" };
  }
  if (status === "rejected") {
    return {
      title: `Not approved: ${truncate(item.title, 100)}`,
      body: "A moderator didn't approve it. Read the community guidelines, then open it to make changes: it will be reviewed again. You can also ask a club leader what to change.",
      emoji: "speech-balloon",
    };
  }
  return null;
}

/**
 * Approve / hide / reject one item (calls the module's `setStatus`), notify the author for
 * approve/reject, and audit. Returns the updated item (or null if the source can't load it).
 * Student leaders can't change the status of their own items. Pass `expectedVersion` (the item's `version` when the
 * moderator read it) for every approval that comes from a person: it is refused if the text changed since.
 */
export async function setContentStatus(
  actor: SessionUser,
  type: string,
  id: string,
  status: ContentStatus,
  note?: string,
  opts: SourceOpts & { db?: Database; notifyAuthor?: boolean; expectedVersion?: string } = {},
): Promise<ModerationItem | null> {
  assertModerator(actor);
  const source = sourceFor(type, opts);
  const before = await source.getItem(id);
  if (!before) throw new UserFacingError("That item no longer exists.");
  if (isOwnItem(actor, before)) throw new UserFacingError(OWN_CONTENT_MESSAGE);
  // Only approvals depend on the text; hiding always works.
  const expectedVersion = status === "published" && before.version !== undefined ? opts.expectedVersion : undefined;
  assertSameVersion(expectedVersion, before.version ?? "");
  // Snapshot first: a source may hand back an object that setStatus mutates.
  const { status: previousStatus, authorId, href } = before;
  const message = authorMessage(status, source, before);
  await source.setStatus(id, status, actor.id, note?.trim().slice(0, 500) || undefined, expectedVersion);
  await audit(
    actor.id,
    "content.status_changed",
    { targetType: type, targetId: id, meta: { from: previousStatus, to: status, note: note?.slice(0, 500) } },
    { db: opts.db },
  );
  if (opts.notifyAuthor !== false && message && previousStatus !== status && authorId && authorId !== actor.id) {
    await notify(
      authorId,
      // Blog posts link to their review page, which writers can't open.
      { type: "moderation", ...message, href: href.startsWith("/admin/") ? undefined : href },
      { db: opts.db },
    );
  }
  return source.getItem(id);
}

export type ReportStatus = "open" | "resolved" | "dismissed";

export type ReportView = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  reasonLabel: string;
  details: string | null;
  status: ReportStatus;
  createdAt: Date;
  resolvedAt: Date | null;
  resolution: string | null;
  /** Who filed it — advisor only. Null for student leaders (reports are confidential) or deleted accounts. */
  reporter: { id: string; username: string; displayName: string } | null;
  resolvedBy: { id: string; displayName: string } | null;
  /** The reported item (any status), or null if deleted / unknown type. */
  item: ModerationItem | null;
  /** What it said when it was reported, if it was changed or deleted since. Only while the report is open. */
  original: ReportSnapshot | null;
  /** Label of the content type, e.g. "Forum replies". */
  sourceLabel: string | null;
  /** How many open reports exist for the same item. */
  openReportsForItem: number;
};

const reasonLabel = (reason: string) => REPORT_REASONS.find((r) => r.id === reason)?.label ?? reason;

/**
 * Reports for the admin Reports page (default: open, newest first). Student leaders don't get
 * reports about themselves or their content, and never see reporter identities.
 */
export async function listReports(
  actor: SessionUser,
  filters: { status?: ReportStatus | "all"; limit?: number } = {},
  opts: SourceOpts & { db?: Database } = {},
): Promise<ReportView[]> {
  assertModerator(actor);
  const database = opts.db ?? defaultDb;
  const unrestricted = isUnrestricted(actor);
  const status = filters.status ?? "open";
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const rows = await database
    .select({
      id: reports.id,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      details: reports.details,
      snapshot: reports.snapshot,
      status: reports.status,
      createdAt: reports.createdAt,
      resolvedAt: reports.resolvedAt,
      resolution: reports.resolution,
      resolvedById: reports.resolvedBy,
      reporterId: user.id,
      reporterUsername: user.username,
      reporterName: user.name,
    })
    .from(reports)
    .leftJoin(user, eq(user.id, reports.reporterId))
    .where(and(status === "all" ? undefined : eq(reports.status, status), notAboutActor(actor)))
    .orderBy(desc(reports.createdAt))
    // Over-fetch for leaders: some rows are filtered out below once items are loaded.
    .limit(unrestricted ? limit : Math.min(limit * 2, 400));

  const targets = await loadTargets(rows, opts);
  const visible = rows.filter((row) => canHandleReport(actor, row, targets.get(targetKey(row)))).slice(0, limit);

  const resolverIds = [...new Set(visible.map((r) => r.resolvedById).filter((v): v is string => !!v))];
  const resolvers = resolverIds.length
    ? await database.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, resolverIds))
    : [];
  const openCounts = visible.length
    ? await database
        .select({ targetType: reports.targetType, targetId: reports.targetId, count: sql<number>`count(*)::int` })
        .from(reports)
        .where(and(eq(reports.status, "open"), inArray(reports.targetId, [...new Set(visible.map((r) => r.targetId))])))
        .groupBy(reports.targetType, reports.targetId)
    : [];

  return visible.map((row): ReportView => {
    const info = targets.get(targetKey(row));
    const resolver = resolvers.find((r) => r.id === row.resolvedById);
    return {
      id: row.id,
      targetType: row.targetType,
      targetId: row.targetId,
      reason: row.reason,
      reasonLabel: reasonLabel(row.reason),
      details: row.details,
      status: row.status,
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt,
      resolution: row.resolution,
      reporter:
        unrestricted && row.reporterId
          ? { id: row.reporterId, username: row.reporterUsername ?? "", displayName: row.reporterName ?? "" }
          : null,
      resolvedBy: resolver ? { id: resolver.id, displayName: resolver.name } : null,
      item: info?.item ?? null,
      original: originalOf(row, info?.item),
      sourceLabel: info?.source?.label ?? null,
      openReportsForItem: openCounts.find((c) => c.targetType === row.targetType && c.targetId === row.targetId)?.count ?? 0,
    };
  });
}

/** Number of open reports the actor can handle (nav badges) — consistent with `listReports`. */
export async function countOpenReports(actor: SessionUser, opts: SourceOpts & { db?: Database } = {}): Promise<number> {
  assertModerator(actor);
  const database = opts.db ?? defaultDb;
  if (isUnrestricted(actor)) {
    const [row] = await database.select({ count: sql<number>`count(*)::int` }).from(reports).where(eq(reports.status, "open"));
    return Number(row?.count ?? 0);
  }
  const rows = await database
    .select({
      targetType: reports.targetType,
      targetId: reports.targetId,
      snapshot: sql<{ authorId: string; subjectId?: string } | null>`${reports.snapshot} - 'text' - 'title'`,
    })
    .from(reports)
    .where(and(eq(reports.status, "open"), notAboutActor(actor)))
    .limit(1000);
  const targets = await loadTargets(rows, opts);
  return rows.filter((row) => canHandleReport(actor, row, targets.get(targetKey(row)))).length;
}

/**
 * Resolve or dismiss a report. With `contentStatus` (e.g. "hidden"), also changes the reported
 * item's status and closes every other open report on the same item. Audited. Student leaders
 * can't handle reports about themselves or their own content. Closing a report clears its copy of the reported words.
 */
export async function resolveReport(
  actor: SessionUser,
  reportId: string,
  input: { outcome: "resolved" | "dismissed"; note?: string; contentStatus?: ContentStatus },
  opts: SourceOpts & { db?: Database } = {},
): Promise<void> {
  assertModerator(actor);
  const database = opts.db ?? defaultDb;
  const [report] = await database.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  if (!report) throw new UserFacingError("That report no longer exists.");
  if (!isUnrestricted(actor)) {
    const targets = await loadTargets([report], opts);
    if (!canHandleReport(actor, report, targets.get(targetKey(report)))) throw new UserFacingError(ABOUT_YOU_MESSAGE);
  }
  const note = input.note?.trim().slice(0, 500) || null;

  if (input.contentStatus) {
    await setContentStatus(actor, report.targetType, report.targetId, input.contentStatus, note ?? undefined, { db: opts.db, sources: opts.sources });
  }

  const now = new Date();
  await database
    .update(reports)
    .set({ status: input.outcome, resolvedBy: actor.id, resolvedAt: now, resolution: note, snapshot: withoutWords })
    .where(eq(reports.id, reportId));
  if (input.contentStatus) {
    const label = CONTENT_STATUS_LABELS[input.contentStatus];
    await database
      .update(reports)
      .set({ status: input.outcome, resolvedBy: actor.id, resolvedAt: now, resolution: note ?? `Item marked "${label}"`, snapshot: withoutWords })
      .where(
        and(
          eq(reports.targetType, report.targetType),
          eq(reports.targetId, report.targetId),
          eq(reports.status, "open"),
          ne(reports.id, reportId),
        ),
      );
  }
  await audit(
    actor.id,
    `report.${input.outcome}`,
    { targetType: "report", targetId: reportId, meta: { itemType: report.targetType, itemId: report.targetId, contentStatus: input.contentStatus, note } },
    { db: opts.db },
  );
}
