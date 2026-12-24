import "server-only";
import { and, asc, count, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { reports, user } from "@/db/schema";
import type { ContentStatus, ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { WRITING_REVIEW_TYPE, WRITING_SHARE_TYPE } from "./constants";
import { reviewFingerprint, shareFingerprint } from "./fingerprint";
import { reviewHasWords, setReviewStatus, setShareStatus } from "./mutations";
import { writingDrafts, writingReviews, writingVersions } from "./schema";
import { isWritingId, readerHref } from "./service";

function safeLimit(limit = 50): number {
  return Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50;
}

/** The version of a piece that is out for feedback right now and waits for a decision. */
const waiting = and(
  eq(writingDrafts.stage, "sharing"),
  eq(writingDrafts.shareStatus, "pending"),
  eq(writingVersions.number, writingDrafts.sharedVersion),
);

const shareColumns = {
  id: writingVersions.id,
  draftId: writingDrafts.id,
  number: writingVersions.number,
  title: writingVersions.title,
  body: writingVersions.body,
  focus: writingVersions.focus,
  firstSharedAt: writingVersions.sharedAt,
  authorId: writingDrafts.authorId,
  authorName: user.name,
  stage: writingDrafts.stage,
  sharedVersion: writingDrafts.sharedVersion,
  shareStatus: writingDrafts.shareStatus,
  sharedAt: writingDrafts.sharedAt,
  flags: writingDrafts.flags,
};

function shares() {
  return db
    .select(shareColumns)
    .from(writingVersions)
    .innerJoin(writingDrafts, eq(writingDrafts.id, writingVersions.draftId))
    .innerJoin(user, eq(user.id, writingDrafts.authorId))
    .$dynamic();
}
type ShareRow = Awaited<ReturnType<typeof shares>>[number];

function toShareItem(row: ShareRow): ModerationItem {
  const current = row.stage === "sharing" && row.sharedVersion === row.number;
  const status: ContentStatus = current && row.shareStatus ? row.shareStatus : "hidden";
  const fullText = `${row.focus ? `The writer asks readers: ${row.focus}\n\n` : ""}${row.body}`;
  return {
    id: row.id,
    type: WRITING_SHARE_TYPE,
    title: row.title,
    excerpt: fullText.slice(0, 500),
    fullText,
    version: shareFingerprint(row),
    authorId: row.authorId,
    authorName: row.authorName,
    createdAt: (current ? row.sharedAt : row.firstSharedAt) ?? new Date(0),
    status,
    href: `${readerHref(row.draftId)}${current ? "" : `?version=${row.number}`}`,
    flags: current ? row.flags : [],
  };
}

/**
 * A shared version by its id. A version that was never shared, or that the writer took back, stays private: moderators
 * only get it while someone's report about it is open.
 */
async function getShare(id: string): Promise<ModerationItem | null> {
  if (!isWritingId(id)) return null;
  const [row] = await shares().where(eq(writingVersions.id, id)).limit(1);
  if (!row || row.firstSharedAt === null) return null;
  if (row.stage !== "sharing" || row.sharedVersion !== row.number) {
    const [report] = await db
      .select({ id: reports.id })
      .from(reports)
      .where(and(eq(reports.targetType, WRITING_SHARE_TYPE), eq(reports.targetId, id), eq(reports.status, "open")))
      .limit(1);
    if (!report) return null;
  }
  return toShareItem(row);
}

const reviewer = alias(user, "reviewer");

async function reviewItems(where: ReturnType<typeof eq>, limit: number): Promise<ModerationItem[]> {
  const rows = await db
    .select({
      id: writingReviews.id,
      draftId: writingReviews.draftId,
      glow: writingReviews.glow,
      grow: writingReviews.grow,
      question: writingReviews.question,
      authorId: writingReviews.reviewerId,
      authorName: reviewer.name,
      // Student leaders never handle feedback about their own piece.
      subjectId: writingDrafts.authorId,
      createdAt: writingReviews.createdAt,
      status: writingReviews.status,
      flags: writingReviews.flags,
      // The title of the version that was reviewed, never the private draft's current title.
      pieceTitle: writingVersions.title,
    })
    .from(writingReviews)
    .innerJoin(reviewer, eq(reviewer.id, writingReviews.reviewerId))
    .innerJoin(writingDrafts, eq(writingDrafts.id, writingReviews.draftId))
    .leftJoin(writingVersions, and(eq(writingVersions.draftId, writingReviews.draftId), eq(writingVersions.number, writingReviews.version)))
    .where(and(where, reviewHasWords))
    .orderBy(asc(writingReviews.createdAt))
    .limit(limit);
  return rows.map(({ draftId, glow, grow, question, pieceTitle, ...row }) => {
    const fullText = `Glow: ${glow}\nGrow: ${grow}\nQuestion: ${question}`;
    return {
      ...row,
      type: WRITING_REVIEW_TYPE,
      title: pieceTitle ? `Feedback on “${pieceTitle}”` : "Feedback on a member's piece",
      excerpt: fullText.slice(0, 500),
      fullText,
      version: reviewFingerprint({ glow, grow, question }),
      href: `${readerHref(draftId)}#review-${row.id}`,
    };
  });
}

/**
 * Writing Lab content in the shared moderation queue and reports, always with the real author id. A shared piece is
 * identified by its frozen version, so a decision is always about the exact text the moderator read. Registered in
 * `src/modules/moderation-sources.ts`.
 */
export const moderationSources: ModerationSource[] = [
  {
    type: WRITING_SHARE_TYPE,
    label: "Shared drafts",
    approvedNotice: {
      title: "Your draft is with readers",
      body: "Club members can read this version in the Writing Lab and give you feedback. It isn't public, and you can take it back anytime.",
    },
    listPending: async (limit) => (await shares().where(waiting).orderBy(asc(writingDrafts.sharedAt)).limit(safeLimit(limit))).map(toShareItem),
    countPending: async () => {
      const [row] = await db
        .select({ value: count() })
        .from(writingDrafts)
        .where(and(eq(writingDrafts.stage, "sharing"), eq(writingDrafts.shareStatus, "pending")));
      return Number(row?.value ?? 0);
    },
    getItem: getShare,
    setStatus: (id, status, actorId, _note, expectedVersion) => setShareStatus(id, status, actorId, expectedVersion),
  },
  {
    type: WRITING_REVIEW_TYPE,
    label: "Writing feedback",
    approvedNotice: {
      title: "Your feedback was delivered",
      body: "The writer can read it now. Other members can't. Thank you for helping someone's writing grow!",
    },
    listPending: (limit) => reviewItems(eq(writingReviews.status, "pending"), safeLimit(limit)),
    countPending: async () => {
      const [row] = await db.select({ value: count() }).from(writingReviews).where(eq(writingReviews.status, "pending"));
      return Number(row?.value ?? 0);
    },
    getItem: async (id) => (isWritingId(id) ? ((await reviewItems(eq(writingReviews.id, id), 1))[0] ?? null) : null),
    setStatus: (id, status, actorId, _note, expectedVersion) => setReviewStatus(id, status, actorId, expectedVersion),
  },
];
