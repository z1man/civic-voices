import "server-only";
import { and, eq, inArray, or, type AnyColumn, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { reports } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { getSetting } from "@/lib/settings";
import { checkText, type TextFlag } from "./filter";
import { CONTENT_STATUSES, REPORT_REASONS, type ContentStatus, type ReportReason } from "./types";

export { checkText, hasProfanity, TEXT_FLAG_LABELS, type TextCheck, type TextFlag } from "./filter";
export * from "./types";

type Poster = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;

/**
 * Throw a friendly `UserFacingError` unless the user may post UGC (`content.post`): guests,
 * banned accounts, and under-13 members awaiting parental consent cannot post.
 */
export function assertCanPost(user: Poster | null | undefined): asserts user is Poster {
  if (can(user, "content.post")) return;
  if (!user) throw new UserFacingError("Please sign in to post.");
  if (user.banned) throw new UserFacingError("Your account can't post right now. Please talk to the club advisor.");
  if (user.consentStatus === "pending") {
    throw new UserFacingError(
      "You can post once the club advisor confirms your parent's permission. You can still learn and practice in the meantime.",
    );
  }
  throw new UserFacingError("Your account can read and learn, but can't post.");
}

export type Screening = {
  status: ContentStatus;
  /** Automatic flags to store/show in the moderation queue (empty when clean). */
  flags: TextFlag[];
};

/**
 * Decide the initial moderation status for new UGC and return the filter flags:
 * 1. throws `UserFacingError` if the user can't post (`assertCanPost`)
 * 2. flagged by the word / personal-info filter → "pending" (even for leaders)
 * 3. admin / leader → "published"
 * 4. the `premoderation` setting is on → "pending" for members and alumni
 * 5. otherwise "published"
 */
export async function screenContent(user: Poster, text: string, opts: { db?: Database } = {}): Promise<Screening> {
  assertCanPost(user);
  const check = checkText(text);
  if (!check.ok) return { status: "pending", flags: check.flags };
  if (user.role === "admin" || user.role === "leader") return { status: "published", flags: [] };
  if ((user.role === "member" || user.role === "alumni") && (await getSetting("premoderation", { db: opts.db }))) {
    return { status: "pending", flags: [] };
  }
  return { status: "published", flags: [] };
}

/**
 * Initial `status` for new UGC (see `screenContent` for the rules). Pass all user-written text
 * (title + body) as `text`.
 *
 * ```ts
 * const status = await initialStatusFor(user, `${title}\n${body}`);
 * await db.insert(forumThreads).values({ authorId: user.id, title, body, status });
 * ```
 */
export async function initialStatusFor(user: Poster, text: string, opts: { db?: Database } = {}): Promise<ContentStatus> {
  return (await screenContent(user, text, opts)).status;
}

/**
 * Statuses `viewer` may see for one item written by `authorId`: moderators see everything,
 * authors see all of their own items (with a status badge), everyone else sees only "published".
 */
export function visibleStatuses(viewer: Poster | null | undefined, authorId: string | null | undefined): ContentStatus[] {
  if (can(viewer, "content.moderate")) return [...CONTENT_STATUSES];
  if (viewer && !viewer.banned && authorId && viewer.id === authorId) return [...CONTENT_STATUSES];
  return ["published"];
}

/** True if `viewer` may see an item with this status/author. */
export function canView(viewer: Poster | null | undefined, item: { status: ContentStatus; authorId: string | null }): boolean {
  return visibleStatuses(viewer, item.authorId).includes(item.status);
}

/**
 * SQL filter for list queries with the same rules as `visibleStatuses`:
 * `.where(and(eq(t.threadId, id), visibilityWhere(viewer, { status: t.status, authorId: t.authorId })))`.
 * Returns `undefined` (no filter) for moderators.
 */
export function visibilityWhere(
  viewer: Poster | null | undefined,
  columns: { status: AnyColumn; authorId: AnyColumn },
): SQL | undefined {
  if (can(viewer, "content.moderate")) return undefined;
  const published = eq(columns.status, "published");
  if (viewer && !viewer.banned) return or(published, eq(columns.authorId, viewer.id));
  return published;
}

export type NewReport = {
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: ReportReason;
  details?: string;
};

export function isReportReason(value: string): value is ReportReason {
  return REPORT_REASONS.some((r) => r.id === value);
}

/**
 * File a confidential report. If the same reporter already has an open report on the same item,
 * that report is returned instead of creating a duplicate. (The action adds auth + rate limits; `fileReport` in
 * `queue.ts` adds a copy of what was reported.)
 */
export async function createReport(input: NewReport, opts: { db?: Database } = {}): Promise<{ id: string; duplicate: boolean }> {
  const database = opts.db ?? defaultDb;
  const [existing] = await database
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, input.reporterId),
        eq(reports.targetType, input.targetType),
        eq(reports.targetId, input.targetId),
        inArray(reports.status, ["open"]),
      ),
    )
    .limit(1);
  if (existing) return { id: existing.id, duplicate: true };
  const [row] = await database
    .insert(reports)
    .values({
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details?.trim().slice(0, 1000) || null,
    })
    .returning({ id: reports.id });
  return { id: row.id, duplicate: false };
}
