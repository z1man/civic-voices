import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { reports, user } from "@/db/schema";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import { clampPage, excerpt, pageCount } from "@/lib/text";
import { clubWeekKey } from "@/lib/time";
import { canModerateItem, canReadShared, loadWriter, type Viewer } from "./access";
import {
  DRAFTS_PER_PAGE,
  GIVEN_PER_PAGE,
  SHARED_PER_PAGE,
  WRITING_GENRES,
  WRITING_REVIEW_TYPE,
  WRITING_SHARE_TYPE,
  type DraftView,
  type WritingGenre,
  type WritingStage,
} from "./constants";
import { reviewFingerprint, shareFingerprint } from "./fingerprint";
import { reviewHasWords, toSnapshot } from "./mutations";
import { writingDrafts, writingPrompts, writingReviews, writingVersions, type WritingReviewRow, type WritingVersionRow } from "./schema";
import { isWritingId, matchesPrompt, weeklyPromptIndex } from "./service";
import type { DraftSnapshot, VersionText, Writing } from "./types";

// Correlated subqueries spell out table names: in single-table selects Drizzle drops the prefix of interpolated columns.

export type WritingPerson = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

const personColumns = { id: user.id, username: user.username, displayName: user.name, avatar: user.avatar, role: user.role };
type PersonRow = { id: string; username: string; displayName: string; avatar: unknown; role: Role };
const toPerson = (row: PersonRow): WritingPerson => ({ ...row, avatar: toAvatar(row.avatar) });

// ---------------------------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------------------------

export type PromptCard = { id: string; title: string; genre: WritingGenre; prompt: string; wordTarget: number; tips: string[] };

const promptColumns = {
  id: writingPrompts.id,
  title: writingPrompts.title,
  genre: writingPrompts.genre,
  prompt: writingPrompts.prompt,
  wordTarget: writingPrompts.wordTarget,
  tips: writingPrompts.tips,
};

async function activePrompts(): Promise<PromptCard[]> {
  return db.select(promptColumns).from(writingPrompts).where(eq(writingPrompts.active, true)).orderBy(asc(writingPrompts.position));
}

export type PromptList = { prompts: PromptCard[]; counts: Record<WritingGenre | "all", number> };

/** Active prompts that match the search, with how many each genre has. `genre` narrows the list, not the counts. */
export async function listPrompts(filters: { genre?: WritingGenre | null; q?: string } = {}): Promise<PromptList> {
  const matching = (await activePrompts()).filter((prompt) => matchesPrompt(prompt, filters.q ?? ""));
  const counts = { all: matching.length } as PromptList["counts"];
  for (const genre of WRITING_GENRES) counts[genre] = matching.filter((prompt) => prompt.genre === genre).length;
  return { prompts: filters.genre ? matching.filter((prompt) => prompt.genre === filters.genre) : matching, counts };
}

export async function getPrompt(id: string): Promise<PromptCard | null> {
  const [prompt] = await db
    .select(promptColumns)
    .from(writingPrompts)
    .where(and(eq(writingPrompts.id, id), eq(writingPrompts.active, true)));
  return prompt ?? null;
}

/** One prompt for everyone, from Monday to Sunday in club time. */
export async function getPromptOfTheWeek(now: Date = new Date()): Promise<PromptCard | null> {
  const prompts = await activePrompts();
  return prompts[weeklyPromptIndex(prompts.length, clubWeekKey(now))] ?? null;
}

/** The viewer's newest draft for each prompt they started, so a prompt card can offer to continue. */
export async function listStartedPrompts(viewer: Viewer): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: writingDrafts.id, promptId: writingDrafts.promptId })
    .from(writingDrafts)
    .where(eq(writingDrafts.authorId, viewer.id))
    .orderBy(asc(writingDrafts.updatedAt));
  return new Map(rows.flatMap((row) => (row.promptId ? [[row.promptId, row.id] as const] : [])));
}

// ---------------------------------------------------------------------------------------------
// The writer's own work. Every query filters by author: nobody else can read a draft, leaders and the advisor included.
// ---------------------------------------------------------------------------------------------

export type DraftCard = {
  id: string;
  title: string;
  genre: WritingGenre;
  promptTitle: string | null;
  wordCount: number;
  wordTarget: number | null;
  stage: WritingStage;
  /** Only while the piece is with readers. */
  shareStatus: ContentStatus | null;
  /** Approved feedback, and how much of it the writer hasn't opened. */
  reviewCount: number;
  newReviewCount: number;
  onBlog: boolean;
  updatedAt: Date;
  finishedAt: Date | null;
};

const publishedReviews = sql<number>`(select count(*)::int from writing_reviews r where r.draft_id = writing_drafts.id and r.status = 'published')`;
const newReviews = sql<number>`(select count(*)::int from writing_reviews r where r.draft_id = writing_drafts.id and r.status = 'published' and r.seen_at is null)`;

async function selectDraftCards(where: SQL | undefined, order: SQL[], limit: number, offset = 0): Promise<DraftCard[]> {
  const rows = await db
    .select({
      id: writingDrafts.id,
      title: writingDrafts.title,
      genre: writingDrafts.genre,
      promptTitle: writingPrompts.title,
      wordCount: writingDrafts.wordCount,
      wordTarget: writingDrafts.wordTarget,
      stage: writingDrafts.stage,
      shareStatus: writingDrafts.shareStatus,
      reviewCount: publishedReviews,
      newReviewCount: newReviews,
      blogPostId: writingDrafts.blogPostId,
      updatedAt: writingDrafts.updatedAt,
      finishedAt: writingDrafts.finishedAt,
    })
    .from(writingDrafts)
    .leftJoin(writingPrompts, eq(writingPrompts.id, writingDrafts.promptId))
    .where(where)
    .orderBy(...order)
    .limit(limit)
    .offset(offset);
  return rows.map(({ blogPostId, ...row }) => ({
    ...row,
    shareStatus: row.stage === "sharing" ? row.shareStatus : null,
    reviewCount: Number(row.reviewCount),
    newReviewCount: Number(row.newReviewCount),
    onBlog: blogPostId !== null,
  }));
}

export type DraftList = { drafts: DraftCard[]; view: DraftView; counts: Record<DraftView, number>; page: number; totalPages: number };

/** The viewer's own pieces, last edited first. Without a `view`: what's in progress, or the finished ones when nothing is. */
export async function listMyDrafts(viewer: Viewer, params: { view?: DraftView | null; page?: number } = {}): Promise<DraftList> {
  const mine = eq(writingDrafts.authorId, viewer.id);
  const [row] = await db
    .select({ all: count(), finished: sql<number>`(count(*) filter (where ${writingDrafts.stage} = 'finished'))::int` })
    .from(writingDrafts)
    .where(mine);
  const all = Number(row?.all ?? 0);
  const finished = Number(row?.finished ?? 0);
  const counts = { all, finished, active: all - finished };
  const view = params.view ?? (counts.active === 0 && finished > 0 ? "finished" : "active");
  const totalPages = pageCount(counts[view], DRAFTS_PER_PAGE);
  const page = clampPage(params.page ?? 1, totalPages);
  const stage = view === "all" ? undefined : view === "finished" ? eq(writingDrafts.stage, "finished") : ne(writingDrafts.stage, "finished");
  const order = view === "finished" ? [desc(writingDrafts.finishedAt), desc(writingDrafts.id)] : [desc(writingDrafts.updatedAt), desc(writingDrafts.id)];
  const drafts = counts[view] === 0 ? [] : await selectDraftCards(and(mine, stage), order, DRAFTS_PER_PAGE, (page - 1) * DRAFTS_PER_PAGE);
  return { drafts, view, counts, page, totalPages };
}

/** `writing`: the frozen words, so the editor can tell whether there is something new to share. */
export type SharedState = { version: number; status: ContentStatus; flags: string[]; sharedAt: Date; focus: string; writing: Writing };
export type VersionSummary = { number: number; title: string; wordCount: number; note: string; wasShared: boolean; createdAt: Date };
export type ReceivedReview = {
  id: string;
  version: number;
  glow: string;
  grow: string;
  question: string;
  isNew: boolean;
  createdAt: Date;
  reviewer: WritingPerson;
};

export type MyDraft = {
  id: string;
  stage: WritingStage;
  snapshot: DraftSnapshot;
  prompt: PromptCard | null;
  /** The version that is with readers, only while it is shared. */
  share: SharedState | null;
  /** The last version that was shared never got approved, so the next one waits for a moderator, whatever the settings say. */
  held: boolean;
  versions: VersionSummary[];
  reviews: ReceivedReview[];
  blogHref: string | null;
  finishedAt: Date | null;
};

const reviewColumns = {
  id: writingReviews.id,
  version: writingReviews.version,
  glow: writingReviews.glow,
  grow: writingReviews.grow,
  question: writingReviews.question,
  createdAt: writingReviews.createdAt,
};

/** One of the viewer's own pieces with everything the editor shows, or null (also for someone else's piece). */
export async function getMyDraft(viewer: Viewer, id: string): Promise<MyDraft | null> {
  if (!isWritingId(id)) return null;
  const [row] = await db
    .select({ draft: writingDrafts, prompt: promptColumns })
    .from(writingDrafts)
    .leftJoin(writingPrompts, eq(writingPrompts.id, writingDrafts.promptId))
    .where(and(eq(writingDrafts.id, id), eq(writingDrafts.authorId, viewer.id)))
    .limit(1);
  if (!row) return null;
  const { draft, prompt } = row;
  const [[shared], versions, reviews] = await Promise.all([
    draft.stage === "sharing"
      ? db
          .select()
          .from(writingVersions)
          .where(and(eq(writingVersions.draftId, id), eq(writingVersions.number, draft.sharedVersion ?? 0)))
      : [],
    db
      .select({
        number: writingVersions.number,
        title: writingVersions.title,
        wordCount: writingVersions.wordCount,
        note: writingVersions.note,
        sharedAt: writingVersions.sharedAt,
        createdAt: writingVersions.createdAt,
      })
      .from(writingVersions)
      .where(eq(writingVersions.draftId, id))
      .orderBy(desc(writingVersions.number)),
    db
      .select({ ...reviewColumns, seenAt: writingReviews.seenAt, reviewer: personColumns })
      .from(writingReviews)
      .innerJoin(user, eq(user.id, writingReviews.reviewerId))
      .where(and(eq(writingReviews.draftId, id), eq(writingReviews.status, "published")))
      .orderBy(desc(writingReviews.createdAt), desc(writingReviews.id)),
  ]);
  return {
    id: draft.id,
    stage: draft.stage,
    snapshot: toSnapshot(draft),
    prompt,
    share:
      shared && draft.shareStatus && draft.sharedAt
        ? {
            version: shared.number,
            status: draft.shareStatus,
            flags: draft.flags,
            sharedAt: draft.sharedAt,
            focus: shared.focus,
            writing: { title: shared.title, body: shared.body, genre: shared.genre },
          }
        : null,
    held: draft.shareStatus !== null && draft.shareStatus !== "published",
    versions: versions.map((version) => ({
      number: version.number,
      title: version.title,
      wordCount: version.wordCount,
      note: version.note,
      wasShared: version.sharedAt !== null,
      createdAt: version.createdAt,
    })),
    reviews: reviews.map(({ seenAt, reviewer, ...review }) => ({ ...review, isNew: seenAt === null, reviewer: toPerson(reviewer) })),
    blogHref: draft.blogPostId ? `/studio/blog/${draft.blogPostId}` : null,
    finishedAt: draft.finishedAt,
  };
}

/** The stored working text, for the "did another device change this?" check. */
export async function getDraftSnapshot(viewer: Viewer, id: string): Promise<DraftSnapshot | null> {
  if (!isWritingId(id)) return null;
  const [draft] = await db
    .select()
    .from(writingDrafts)
    .where(and(eq(writingDrafts.id, id), eq(writingDrafts.authorId, viewer.id)))
    .limit(1);
  return draft ? toSnapshot(draft) : null;
}

/** The full text of one of the viewer's own versions. */
export async function getMyVersion(viewer: Viewer, draftId: string, number: number): Promise<VersionText | null> {
  if (!isWritingId(draftId)) return null;
  const [version] = await db
    .select({
      number: writingVersions.number,
      title: writingVersions.title,
      body: writingVersions.body,
      genre: writingVersions.genre,
      wordCount: writingVersions.wordCount,
    })
    .from(writingVersions)
    .innerJoin(writingDrafts, eq(writingDrafts.id, writingVersions.draftId))
    .where(and(eq(writingVersions.draftId, draftId), eq(writingVersions.number, number), eq(writingDrafts.authorId, viewer.id)))
    .limit(1);
  return version ?? null;
}

export type ReceivedReviewCard = ReceivedReview & { draftId: string; draftTitle: string };

/** Approved feedback on the viewer's pieces, newest first. */
export async function listReceivedReviews(viewer: Viewer, limit = 3): Promise<ReceivedReviewCard[]> {
  const rows = await db
    .select({
      ...reviewColumns,
      seenAt: writingReviews.seenAt,
      reviewer: personColumns,
      draftId: writingDrafts.id,
      draftTitle: writingDrafts.title,
    })
    .from(writingReviews)
    .innerJoin(writingDrafts, eq(writingDrafts.id, writingReviews.draftId))
    .innerJoin(user, eq(user.id, writingReviews.reviewerId))
    .where(and(eq(writingDrafts.authorId, viewer.id), eq(writingReviews.status, "published")))
    .orderBy(desc(writingReviews.createdAt), desc(writingReviews.id))
    .limit(limit);
  return rows.map(({ seenAt, reviewer, ...row }) => ({ ...row, isNew: seenAt === null, reviewer: toPerson(reviewer) }));
}

// ---------------------------------------------------------------------------------------------
// Shared pieces, as readers see them: always the frozen version, never the working text.
// ---------------------------------------------------------------------------------------------

/**
 * SQL: readers can see this piece now. It is shared and approved, and its writer may post (a piece disappears while the
 * account is paused or waiting for parent permission). Needs `writing_drafts` joined with its author in `user`.
 */
export function openToReaders(): SQL {
  return and(
    eq(writingDrafts.stage, "sharing"),
    eq(writingDrafts.shareStatus, "published"),
    inArray(user.role, [...rolesWith("content.post")]),
    ne(user.consentStatus, "pending"),
    or(eq(user.banned, false), lte(user.banExpires, sql`now()`)),
  )!;
}

const isSharedVersion = and(eq(writingVersions.draftId, writingDrafts.id), eq(writingVersions.number, writingDrafts.sharedVersion));

export type SharedCard = {
  id: string;
  title: string;
  genre: WritingGenre;
  excerpt: string;
  focus: string;
  wordCount: number;
  sharedAt: Date;
  author: WritingPerson;
  /** Someone already gave approved feedback on this version. */
  hasFeedback: boolean;
  /** The viewer's own review of this version, if any. */
  myReview: ContentStatus | null;
};

export type SharedList = { pieces: SharedCard[]; total: number; counts: Record<WritingGenre | "all", number>; page: number; totalPages: number };

const NO_PIECES: SharedList = {
  pieces: [],
  total: 0,
  counts: { all: 0, persuasive: 0, narrative: 0, informative: 0, technical: 0, reflective: 0, speech: 0 },
  page: 1,
  totalPages: 1,
};

/**
 * Other members' pieces looking for readers: first the ones the viewer hasn't reviewed, then the ones nobody has
 * reviewed yet, then the longest wait.
 */
export async function listSharedPieces(
  viewer: Viewer,
  params: { genre?: WritingGenre | null; page?: number; perPage?: number; onlyWaiting?: boolean } = {},
): Promise<SharedList> {
  const reader = await loadWriter(viewer.id);
  if (!reader || !canReadShared(reader)) return NO_PIECES;
  const perPage = params.perPage ?? SHARED_PER_PAGE;
  const mine = sql<ContentStatus | null>`(select r.status from writing_reviews r where r.draft_id = writing_drafts.id and r.version = writing_drafts.shared_version and r.reviewer_id = ${reader.id} and r.glow <> '')`;
  const reviewed = sql<boolean>`exists (select 1 from writing_reviews r where r.draft_id = writing_drafts.id and r.version = writing_drafts.shared_version and r.status = 'published')`;
  const scope = and(openToReaders(), ne(writingDrafts.authorId, reader.id), params.onlyWaiting ? sql`${mine} is null` : undefined);
  const totals = await db
    .select({ genre: writingVersions.genre, value: count() })
    .from(writingDrafts)
    .innerJoin(user, eq(user.id, writingDrafts.authorId))
    .innerJoin(writingVersions, isSharedVersion)
    .where(scope)
    .groupBy(writingVersions.genre);
  const counts = { ...NO_PIECES.counts };
  for (const row of totals) {
    counts[row.genre] = Number(row.value);
    counts.all += Number(row.value);
  }
  const total = params.genre ? counts[params.genre] : counts.all;
  const totalPages = pageCount(total, perPage);
  const page = clampPage(params.page ?? 1, totalPages);
  if (total === 0) return { ...NO_PIECES, counts };
  const rows = await db
    .select({
      id: writingDrafts.id,
      title: writingVersions.title,
      genre: writingVersions.genre,
      lead: sql<string>`left(${writingVersions.body}, 700)`,
      focus: writingVersions.focus,
      wordCount: writingVersions.wordCount,
      sharedAt: writingDrafts.sharedAt,
      author: personColumns,
      hasFeedback: reviewed,
      myReview: mine,
    })
    .from(writingDrafts)
    .innerJoin(user, eq(user.id, writingDrafts.authorId))
    .innerJoin(writingVersions, isSharedVersion)
    .where(and(scope, params.genre ? eq(writingVersions.genre, params.genre) : undefined))
    .orderBy(sql`${mine} is not null`, reviewed, asc(writingDrafts.sharedAt), asc(writingDrafts.id))
    .limit(perPage)
    .offset((page - 1) * perPage);
  return {
    pieces: rows.map(({ lead, author, sharedAt, ...row }) => ({
      ...row,
      excerpt: excerpt(lead, 180),
      sharedAt: sharedAt!,
      author: toPerson(author),
      hasFeedback: Boolean(row.hasFeedback),
    })),
    total,
    counts,
    page,
    totalPages,
  };
}

export type SharedPiece = {
  /** The version row: what gets reported and moderated. */
  shareId: string;
  version: number;
  title: string;
  body: string;
  genre: WritingGenre;
  focus: string;
  wordCount: number;
  sharedAt: Date;
  status: ContentStatus;
  /** Automatic text-check hits (moderators only). */
  flags: string[];
  /** False when a moderator looks at a reported version that readers can't open any more. */
  current: boolean;
  /** What "Approve" sends back, so a moderator never approves text they didn't read. */
  fingerprint: string;
};

export type ReviewView = {
  id: string;
  version: number;
  glow: string;
  grow: string;
  question: string;
  status: ContentStatus;
  flags: string[];
  createdAt: Date;
  updatedAt: Date;
  reviewer: WritingPerson;
  canModerate: boolean;
  fingerprint: string;
};

export type ReaderPage = {
  draftId: string;
  author: WritingPerson;
  isOwn: boolean;
  prompt: PromptCard | null;
  /** Null only for moderators who came for feedback on a piece the writer has taken back. */
  piece: SharedPiece | null;
  canReview: boolean;
  canModerate: boolean;
  /** The viewer's own review of the version on the page. */
  myReview: ReviewView | null;
  /** Other members' reviews: moderators only, never the readers or (here) the writer. */
  otherReviews: ReviewView[];
};

type Moderated = { status: ContentStatus; flags: string[]; current: boolean; sharedAt: Date };

function toPiece(version: WritingVersionRow, state: Moderated): SharedPiece {
  return {
    shareId: version.id,
    version: version.number,
    title: version.title,
    body: version.body,
    genre: version.genre,
    focus: version.focus,
    wordCount: version.wordCount,
    fingerprint: shareFingerprint(version),
    ...state,
  };
}

/** The version with an open report: the one asked for, or the newest one. */
async function reportedVersion(draftId: string, number: number | null): Promise<WritingVersionRow | null> {
  const [row] = await db
    .select({ version: writingVersions })
    .from(writingVersions)
    .innerJoin(reports, and(eq(reports.targetId, writingVersions.id), eq(reports.targetType, WRITING_SHARE_TYPE), eq(reports.status, "open")))
    .where(and(eq(writingVersions.draftId, draftId), number ? eq(writingVersions.number, number) : undefined))
    .orderBy(desc(writingVersions.number))
    .limit(1);
  return row?.version ?? null;
}

/**
 * One shared piece for its readers, for its writer ("what readers see") or for a moderator. Members get it only while
 * it is shared and approved. Moderators also see a version that waits for approval or was hidden, a version with an
 * open report after the writer took it back (`version` picks which one), and feedback that needs a decision.
 */
export async function getReaderPage(viewer: Viewer, draftId: string, version: number | null = null): Promise<ReaderPage | null> {
  if (!isWritingId(draftId)) return null;
  const reader = await loadWriter(viewer.id);
  if (!reader) return null;
  const [row] = await db
    .select({
      authorId: writingDrafts.authorId,
      stage: writingDrafts.stage,
      sharedVersion: writingDrafts.sharedVersion,
      shareStatus: writingDrafts.shareStatus,
      sharedAt: writingDrafts.sharedAt,
      flags: writingDrafts.flags,
      open: sql<boolean>`(${openToReaders()})`,
      author: personColumns,
      prompt: promptColumns,
    })
    .from(writingDrafts)
    .innerJoin(user, eq(user.id, writingDrafts.authorId))
    .leftJoin(writingPrompts, eq(writingPrompts.id, writingDrafts.promptId))
    .where(eq(writingDrafts.id, draftId))
    .limit(1);
  if (!row) return null;

  const isOwn = row.authorId === reader.id;
  const canModerate = canModerateItem(reader, row.authorId) && !isOwn;
  const sharing = row.stage === "sharing" && row.shareStatus !== null && row.sharedAt !== null;
  const open = Boolean(row.open);
  if (!isOwn && !canModerate && !(open && canReadShared(reader))) return null;

  let piece: SharedPiece | null = null;
  if (canModerate && (!sharing || (version !== null && version !== row.sharedVersion))) {
    const reported = await reportedVersion(draftId, version);
    if (reported) {
      const current = sharing && reported.number === row.sharedVersion;
      piece = toPiece(reported, {
        status: current && row.shareStatus ? row.shareStatus : "hidden",
        flags: current ? row.flags : [],
        current,
        sharedAt: reported.sharedAt ?? reported.createdAt,
      });
    }
  }
  if (!piece && sharing) {
    const [shared] = await db
      .select()
      .from(writingVersions)
      .where(and(eq(writingVersions.draftId, draftId), eq(writingVersions.number, row.sharedVersion ?? 0)));
    if (shared) piece = toPiece(shared, { status: row.shareStatus!, flags: canModerate ? row.flags : [], current: true, sharedAt: row.sharedAt! });
  }
  if (isOwn && !piece) return null;

  const visible = canModerate ? undefined : eq(writingReviews.reviewerId, reader.id);
  const reviewRows = isOwn
    ? []
    : await db
        .select({
          review: writingReviews,
          reviewer: personColumns,
          reported: sql<boolean>`exists (select 1 from reports p where p.target_type = ${WRITING_REVIEW_TYPE} and p.target_id = writing_reviews.id and p.status = 'open')`,
        })
        .from(writingReviews)
        .innerJoin(user, eq(user.id, writingReviews.reviewerId))
        .where(and(eq(writingReviews.draftId, draftId), reviewHasWords, visible))
        .orderBy(desc(writingReviews.createdAt));
  const toView = (review: WritingReviewRow, reviewer: PersonRow): ReviewView => ({
    id: review.id,
    version: review.version,
    glow: review.glow,
    grow: review.grow,
    question: review.question,
    status: review.status,
    flags: canModerate ? review.flags : [],
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    reviewer: toPerson(reviewer),
    canModerate: canModerate && canModerateItem(reader, review.reviewerId),
    fingerprint: reviewFingerprint(review),
  });
  const mine = reviewRows.find(({ review }) => review.reviewerId === reader.id && review.version === piece?.version);
  // Once the piece is taken back, a moderator only sees feedback that still needs a decision.
  const others = reviewRows.filter(
    ({ review, reported }) => canModerate && review.reviewerId !== reader.id && (piece !== null || review.status === "pending" || Boolean(reported)),
  );
  if (!piece && others.length === 0) return null;
  return {
    draftId,
    author: toPerson(row.author),
    isOwn,
    prompt: row.prompt,
    piece,
    canReview: !isOwn && open && piece !== null && piece.current && can(reader, "content.post"),
    canModerate,
    myReview: mine ? toView(mine.review, mine.reviewer) : null,
    otherReviews: others.map(({ review, reviewer }) => toView(review, reviewer)),
  };
}

export type GivenReview = {
  id: string;
  version: number;
  glow: string;
  status: ContentStatus;
  createdAt: Date;
  /** Null once the writer took the piece back: its title is private again. */
  piece: { draftId: string; title: string; authorName: string } | null;
  /** The draft's page shows it, with the buttons to change or delete it. False once the writer shared a newer version. */
  onPage: boolean;
};

export type GivenReviews = { reviews: GivenReview[]; page: number; totalPages: number };

/** Feedback the viewer gave, newest first. All of it, page by page: people can always find and delete their own words. */
export async function listGivenReviews(viewer: Viewer, params: { page?: number } = {}): Promise<GivenReviews> {
  const mine = and(eq(writingReviews.reviewerId, viewer.id), reviewHasWords);
  const [total] = await db.select({ value: count() }).from(writingReviews).where(mine);
  const totalPages = pageCount(Number(total?.value ?? 0), GIVEN_PER_PAGE);
  const page = clampPage(params.page ?? 1, totalPages);
  const rows = await db
    .select({
      id: writingReviews.id,
      version: writingReviews.version,
      glow: writingReviews.glow,
      status: writingReviews.status,
      createdAt: writingReviews.createdAt,
      draftId: writingDrafts.id,
      sharedVersion: writingDrafts.sharedVersion,
      title: writingVersions.title,
      authorName: user.name,
      open: sql<boolean>`(${openToReaders()})`,
    })
    .from(writingReviews)
    .innerJoin(writingDrafts, eq(writingDrafts.id, writingReviews.draftId))
    .innerJoin(user, eq(user.id, writingDrafts.authorId))
    .leftJoin(writingVersions, isSharedVersion)
    .where(mine)
    .orderBy(desc(writingReviews.createdAt), desc(writingReviews.id))
    .limit(GIVEN_PER_PAGE)
    .offset((page - 1) * GIVEN_PER_PAGE);
  const reviews = rows.map(({ draftId, sharedVersion, title, authorName, open, ...review }) => ({
    ...review,
    piece: open && title !== null ? { draftId, title, authorName } : null,
    onPage: open && review.version === sharedVersion,
  }));
  return { reviews, page, totalPages };
}

// ---------------------------------------------------------------------------------------------
// Hub
// ---------------------------------------------------------------------------------------------

export type WritingDesk = {
  /** The piece edited last that isn't finished. */
  draft: DraftCard | null;
  inProgress: number;
  /** Feedback the writer hasn't opened, and the piece with the newest one. */
  newFeedback: { count: number; draftId: string } | null;
  /** Members' pieces this viewer could give feedback on (0 when they can't review). */
  waitingForReaders: number;
};

/** Private summary for the hub: pass the signed-in member, never an id from a URL. */
export async function getWritingDesk(viewer: Viewer): Promise<WritingDesk> {
  const reader = await loadWriter(viewer.id);
  if (!reader) return { draft: null, inProgress: 0, newFeedback: null, waitingForReaders: 0 };
  const active = and(eq(writingDrafts.authorId, reader.id), ne(writingDrafts.stage, "finished"));
  const [[draft], [total], unseen, waiting] = await Promise.all([
    selectDraftCards(active, [desc(writingDrafts.updatedAt), desc(writingDrafts.id)], 1),
    db.select({ value: count() }).from(writingDrafts).where(active),
    db
      .select({ draftId: writingReviews.draftId })
      .from(writingReviews)
      .innerJoin(writingDrafts, eq(writingDrafts.id, writingReviews.draftId))
      .where(and(eq(writingDrafts.authorId, reader.id), eq(writingReviews.status, "published"), isNull(writingReviews.seenAt)))
      .orderBy(desc(writingReviews.createdAt)),
    can(reader, "content.post") ? listSharedPieces(reader, { onlyWaiting: true, perPage: 1 }) : null,
  ]);
  return {
    draft: draft ?? null,
    inProgress: Number(total?.value ?? 0),
    newFeedback: unseen.length ? { count: unseen.length, draftId: unseen[0].draftId } : null,
    waitingForReaders: waiting?.total ?? 0,
  };
}
