import "server-only";
import { and, count, countDistinct, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { reports, speechFeedbackRequests, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { screenContent } from "@/lib/moderation";
import { CONTENT_STATUSES, statusAfterEdit, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion } from "@/lib/moderation/version";
import { notify } from "@/lib/notifications";
import { truncate } from "@/lib/text";
import { createBlogDraft } from "@/modules/blog/mutations";
import { assertCanModerate, canModerateItem, isPostingAccount, requireWriter, type Viewer } from "./access";
import { WRITING_LIMITS, WRITING_REVIEW_TYPE, WRITING_SHARE_TYPE } from "./constants";
import { reviewFingerprint, shareFingerprint } from "./fingerprint";
import {
  writingDrafts,
  writingPrompts,
  writingReviews,
  writingVersions,
  type WritingDraftRow,
  type WritingReviewRow,
  type WritingVersionRow,
} from "./schema";
import { countWords, displayTitle, draftHref, readinessBlocker, sameWriting, versionsToPrune } from "./service";
import { formatSaveId, parseSaveId, sameText, type DraftSnapshot, type DraftText, type Writing } from "./types";
import {
  draftRevisionSchema,
  newDraftSchema,
  resolveConflictSchema,
  restoreVersionSchema,
  reviewInputSchema,
  saveDraftSchema,
  saveVersionSchema,
  shareDraftSchema,
  writingIdSchema,
} from "./validation";

/**
 * Writing Lab write services. Each one validates its input, reloads the acting account, locks the draft row and runs
 * in one transaction with its rewards, notifications and audit entries. Actions and the autosave route add rate
 * limits and cache revalidation. Lock order is always draft → review.
 */

/** The draft doesn't exist, or belongs to someone else (never say which). */
export class DraftMissingError extends UserFacingError {
  constructor() {
    super("That piece isn't available.");
    this.name = "DraftMissingError";
  }
}

/** Finished pieces are read-only until the writer reopens them. */
export class DraftFinishedError extends UserFacingError {
  constructor() {
    super("This piece is finished. Reopen it to keep editing.");
    this.name = "DraftFinishedError";
  }
}

/** The stored text is newer than the one this tab started from. Carries the stored text so nothing is lost. */
export class StaleDraftError extends UserFacingError {
  readonly current: DraftSnapshot;
  constructor(current: DraftSnapshot) {
    super("This piece changed in another tab or on another device.");
    this.name = "StaleDraftError";
    this.current = current;
  }
}

/** A save that arrived after a newer one from the same tab. The newer words are stored already, so this one is dropped. */
export class OvertakenSaveError extends UserFacingError {
  constructor() {
    super("A newer save from this tab is already stored.");
    this.name = "OvertakenSaveError";
  }
}

/** The automatic check found something to look at before the piece goes to readers. */
export class FlaggedTextError extends UserFacingError {
  readonly flags: string[];
  constructor(flags: string[]) {
    super("The automatic check noticed something. Take a look before you share.");
    this.name = "FlaggedTextError";
    this.flags = flags;
  }
}

/** The writer shared a newer version while a reader was typing. Their notes stay in the form. */
export class NewerVersionError extends UserFacingError {
  constructor() {
    super("The writer shared a newer version while you were reading. It's on the page now: check that your notes still fit, then send them.");
    this.name = "NewerVersionError";
  }
}

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockDraft(tx: Database, id: string): Promise<WritingDraftRow | undefined> {
  const [draft] = await tx.select().from(writingDrafts).where(eq(writingDrafts.id, id)).for("update");
  return draft;
}

async function ownDraft(tx: Database, id: string, actor: SessionUser): Promise<WritingDraftRow> {
  const draft = await lockDraft(tx, id);
  if (!draft || draft.authorId !== actor.id) throw new DraftMissingError();
  return draft;
}

export function toSnapshot(draft: WritingDraftRow): DraftSnapshot {
  return {
    title: draft.title,
    body: draft.body,
    genre: draft.genre,
    wordTarget: draft.wordTarget,
    revision: draft.revision,
    wordCount: draft.wordCount,
    savedAt: draft.updatedAt.toISOString(),
  };
}

function assertOpen(draft: WritingDraftRow): void {
  if (draft.stage === "finished") throw new DraftFinishedError();
}

/** The writer acts on the text they see, so the stored text must still be that text. */
function assertCurrent(draft: WritingDraftRow, revision: number): void {
  if (draft.revision !== revision) throw new StaleDraftError(toSnapshot(draft));
}

// ---------------------------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------------------------

/** Drop the oldest versions over the limit, never the shared one or one with an open report. */
async function pruneVersions(tx: Database, draft: WritingDraftRow, protect: number | null): Promise<void> {
  const versions = await tx
    .select({ id: writingVersions.id, number: writingVersions.number })
    .from(writingVersions)
    .where(eq(writingVersions.draftId, draft.id));
  if (versions.length <= WRITING_LIMITS.versions) return;
  const versionIds = versions.map((version) => version.id);
  const reported = await tx
    .select({ id: reports.targetId })
    .from(reports)
    .where(and(eq(reports.targetType, WRITING_SHARE_TYPE), eq(reports.status, "open"), inArray(reports.targetId, versionIds)));
  const evidence = new Set(reported.map((row) => row.id));
  const dropped = versionsToPrune(
    versions,
    (version) => version.number === draft.sharedVersion || version.number === protect || evidence.has(version.id),
  ).map((version) => version.id);
  if (dropped.length) await tx.delete(writingVersions).where(inArray(writingVersions.id, dropped));
}

/** Keep `text` as the next version, unless the newest version is exactly the same piece (title, text and kind). */
async function keepVersion(
  tx: Database,
  draft: WritingDraftRow,
  text: Writing,
  opts: { note?: string; protect?: number } = {},
): Promise<{ version: WritingVersionRow; created: boolean }> {
  const [newest] = await tx
    .select()
    .from(writingVersions)
    .where(eq(writingVersions.draftId, draft.id))
    .orderBy(desc(writingVersions.number))
    .limit(1);
  if (newest && sameWriting(newest, text)) return { version: newest, created: false };
  const [version] = await tx
    .insert(writingVersions)
    .values({
      draftId: draft.id,
      number: (newest?.number ?? 0) + 1,
      title: text.title,
      genre: text.genre,
      body: text.body,
      wordCount: countWords(text.body),
      note: opts.note ?? "",
    })
    .returning();
  await pruneVersions(tx, draft, opts.protect ?? null);
  return { version, created: true };
}

// ---------------------------------------------------------------------------------------------
// The private draft
// ---------------------------------------------------------------------------------------------

export async function createDraft(viewer: Viewer, input: unknown): Promise<{ id: string }> {
  const data = validated(newDraftSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const [existing] = await tx.select({ authorId: writingDrafts.authorId }).from(writingDrafts).where(eq(writingDrafts.id, data.id));
    if (existing) {
      if (existing.authorId !== actor.id) throw new DraftMissingError();
      return { id: data.id };
    }
    const [total] = await tx.select({ value: count() }).from(writingDrafts).where(eq(writingDrafts.authorId, actor.id));
    if (Number(total?.value ?? 0) >= WRITING_LIMITS.drafts) {
      throw new UserFacingError(`You have ${WRITING_LIMITS.drafts} pieces here. Delete one you no longer need before you start another.`);
    }
    let genre = data.genre ?? null;
    if (data.promptId) {
      const [prompt] = await tx
        .select({ genre: writingPrompts.genre })
        .from(writingPrompts)
        .where(and(eq(writingPrompts.id, data.promptId), eq(writingPrompts.active, true)));
      if (!prompt) throw new UserFacingError("That prompt isn't available any more. Pick another one.");
      genre = prompt.genre;
    }
    if (!genre) throw new UserFacingError("Choose a kind of writing.");
    await tx
      .insert(writingDrafts)
      .values({ id: data.id, authorId: actor.id, promptId: data.promptId ?? null, title: data.title, genre, wordTarget: data.wordTarget })
      .onConflictDoNothing({ target: writingDrafts.id });
    return { id: data.id };
  });
}

async function writeText(tx: Database, draft: WritingDraftRow, text: DraftText, savedBy: string | null): Promise<WritingDraftRow> {
  const [updated] = await tx
    .update(writingDrafts)
    .set({
      title: text.title,
      body: text.body,
      genre: text.genre,
      wordTarget: text.wordTarget,
      wordCount: countWords(text.body),
      revision: draft.revision + 1,
      savedBy,
      updatedAt: new Date(),
    })
    .where(eq(writingDrafts.id, draft.id))
    .returning();
  return updated;
}

/**
 * Autosave. The save names the revision it is based on; when the stored text is newer, nothing is written and
 * `StaleDraftError` carries the stored text back.
 *
 * A tab may always build on its own last save, so a retry after a lost answer isn't mistaken for someone else's change.
 * Its saves are numbered: one that arrives after a newer one is dropped, or it would bring back older words. After a
 * reload, `continues` names the newest save of the lost page, whose text the new page goes on from.
 */
export async function saveDraft(viewer: Viewer, input: unknown): Promise<DraftSnapshot> {
  const { id, revision, editor, number, continues, ...text } = validated(saveDraftSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    assertOpen(draft);
    const last = parseSaveId(draft.savedBy);
    const sameTab = last?.editor === editor;
    if (sameTab && number < last.number) throw new OvertakenSaveError();
    const fromLostPage = !!last && continues.map(parseSaveId).some((lost) => lost?.editor === last.editor && last.number <= lost.number);
    if (!sameTab && !fromLostPage && draft.revision !== revision) {
      if (sameText(draft, text)) return toSnapshot(draft);
      throw new StaleDraftError(toSnapshot(draft));
    }
    const savedBy = formatSaveId({ editor, number });
    if (!sameText(draft, text)) return toSnapshot(await writeText(tx, draft, text, savedBy));
    // Nothing new to store, but remember the number: an earlier save with other words may still be on its way.
    await tx.update(writingDrafts).set({ savedBy }).where(eq(writingDrafts.id, id));
    return toSnapshot(draft);
  });
}

export type ReplacedText = DraftSnapshot & {
  /** The version that now holds the other text (null when there was nothing to keep). */
  savedAs: number | null;
};

/**
 * Two tabs changed the same piece. The writer picks one text; the other one becomes a version, so nothing is lost
 * either way. `revision` is the stored revision the writer compared against.
 */
export async function resolveConflict(viewer: Viewer, input: unknown): Promise<ReplacedText> {
  const { id, revision, editor, number, keep, ...mine } = validated(resolveConflictSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    assertOpen(draft);
    if (sameText(draft, mine)) return { ...toSnapshot(draft), savedAs: null };
    assertCurrent(draft, revision);
    const other: Writing = keep === "mine" ? draft : mine;
    const differs = draft.title !== mine.title || draft.body !== mine.body;
    const saved = differs && other.body.trim() ? await keepVersion(tx, draft, other, { note: "The other copy from two open tabs" }) : null;
    const current = keep === "mine" ? await writeText(tx, draft, mine, formatSaveId({ editor, number })) : draft;
    return { ...toSnapshot(current), savedAs: saved?.version.number ?? null };
  });
}

export async function saveVersion(viewer: Viewer, input: unknown): Promise<{ number: number; created: boolean }> {
  const data = validated(saveVersionSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, data.id, actor);
    assertOpen(draft);
    assertCurrent(draft, data.revision);
    if (!draft.body.trim()) throw new UserFacingError("Write something first, then save a version.");
    const { version, created } = await keepVersion(tx, draft, draft, { note: data.note });
    if (!created && data.note && data.note !== version.note) {
      await tx.update(writingVersions).set({ note: data.note }).where(eq(writingVersions.id, version.id));
    }
    return { number: version.number, created };
  });
}

/** Go back to an earlier version. The text on screen is kept as a version first. */
export async function restoreVersion(viewer: Viewer, input: unknown): Promise<ReplacedText> {
  const data = validated(restoreVersionSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, data.id, actor);
    assertOpen(draft);
    assertCurrent(draft, data.revision);
    const [version] = await tx
      .select()
      .from(writingVersions)
      .where(and(eq(writingVersions.draftId, draft.id), eq(writingVersions.number, data.number)));
    if (!version) throw new UserFacingError("That version isn't available any more.");
    if (sameWriting(version, draft)) return { ...toSnapshot(draft), savedAs: null };
    const saved = draft.body.trim()
      ? await keepVersion(tx, draft, draft, { note: `Before going back to version ${version.number}`, protect: version.number })
      : null;
    const { title, body, genre } = version;
    const updated = await writeText(tx, draft, { title, body, genre, wordTarget: draft.wordTarget }, null);
    return { ...toSnapshot(updated), savedAs: saved?.version.number ?? null };
  });
}

/** Writers can always delete their own work, with its versions and feedback. An open report keeps its own copy of the words. */
export async function deleteDraft(viewer: Viewer, input: unknown): Promise<void> {
  const id = validated(writingIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    await tx.delete(writingDrafts).where(eq(writingDrafts.id, id));
    // A private draft leaves no trace. One that members could read does: ids only, never its words.
    if (draft.sharedVersion !== null) {
      await audit(actor.id, "writing.draft_deleted", { targetType: "writing_draft", targetId: id }, { db: tx });
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Sharing for feedback
// ---------------------------------------------------------------------------------------------

/** First time readers can see a piece: XP and the badge, once per draft (also when a daily cap made it zero). */
async function onSharePublished(tx: Database, draft: WritingDraftRow): Promise<void> {
  if (draft.shareStatus !== "published" || draft.rewardedAt) return;
  await tx.update(writingDrafts).set({ rewardedAt: new Date() }).where(eq(writingDrafts.id, draft.id));
  await award(draft.authorId, REWARDS.writing_submitted, "writing_submitted", {
    db: tx,
    refType: "writing_draft",
    refId: draft.id,
    once: true,
  });
  await awardBadge(draft.authorId, "first-draft", { db: tx });
}

/**
 * Is a moderator looking into a report about this piece, or did one agree with it? Taking a piece back quickly closes
 * the page, not the question: somebody reads it before it goes out again. Dismissed reports don't count.
 */
async function hasStandingReport(tx: Database, draftId: string): Promise<boolean> {
  const [standing] = await tx
    .select({ id: reports.id })
    .from(reports)
    .innerJoin(writingVersions, eq(writingVersions.id, reports.targetId))
    .where(and(eq(reports.targetType, WRITING_SHARE_TYPE), ne(reports.status, "dismissed"), eq(writingVersions.draftId, draftId)))
    .limit(1);
  return !!standing;
}

async function assertRoomToShare(tx: Database, draft: WritingDraftRow): Promise<void> {
  const [others] = await tx
    .select({ value: count() })
    .from(writingDrafts)
    .where(and(eq(writingDrafts.authorId, draft.authorId), eq(writingDrafts.stage, "sharing"), ne(writingDrafts.id, draft.id)));
  if (Number(others?.value ?? 0) >= WRITING_LIMITS.sharedAtOnce) {
    throw new UserFacingError(`You already have ${WRITING_LIMITS.sharedAtOnce} pieces with readers. Take one back before you share another.`);
  }
}

export type SharedResult = { version: number; status: ContentStatus };

/**
 * Freeze the current text and show that copy to members once it is approved. Later edits stay private; sharing again
 * replaces what readers see. A piece that wasn't approved (it waits, was hidden or was turned down), or that was reported
 * with good reason, waits for a moderator, whatever the settings say.
 */
export async function askForFeedback(viewer: Viewer, input: unknown): Promise<SharedResult> {
  const data = validated(shareDraftSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx, true);
    const draft = await ownDraft(tx, data.id, actor);
    assertOpen(draft);
    assertCurrent(draft, data.revision);
    const blocker = readinessBlocker({ title: draft.title, words: draft.wordCount }, "share");
    if (blocker) throw new UserFacingError(blocker.message);
    await assertRoomToShare(tx, draft);
    const screening = await screenContent(actor, `${draft.title}\n${draft.body}\n${data.focus}`, { db: tx });
    if (screening.flags.length > 0 && !data.acknowledgeFlags) throw new FlaggedTextError(screening.flags);

    const { version } = await keepVersion(tx, draft, draft, { note: "Shared for feedback" });
    const unchanged = draft.stage === "sharing" && draft.sharedVersion === version.number && version.focus === data.focus;
    if (unchanged && (draft.shareStatus === "published" || draft.shareStatus === "pending")) {
      return { version: version.number, status: draft.shareStatus };
    }
    const status = (await hasStandingReport(tx, draft.id)) ? "pending" : statusAfterEdit(draft.shareStatus, screening.status);
    const now = new Date();
    await tx
      .update(writingVersions)
      .set({ focus: data.focus, sharedAt: version.sharedAt ?? now })
      .where(eq(writingVersions.id, version.id));
    const [updated] = await tx
      .update(writingDrafts)
      .set({ stage: "sharing", sharedVersion: version.number, shareStatus: status, flags: screening.flags, sharedAt: now })
      .where(eq(writingDrafts.id, draft.id))
      .returning();
    await onSharePublished(tx, updated);
    await audit(
      actor.id,
      "writing.shared",
      { targetType: WRITING_SHARE_TYPE, targetId: version.id, meta: { draftId: draft.id, version: version.number, status } },
      { db: tx },
    );
    return { version: version.number, status };
  });
}

/** Columns of a piece nobody else can read any more. That it wasn't approved is remembered for the next time. */
function unshared(draft: WritingDraftRow) {
  return { shareStatus: draft.shareStatus === "published" ? null : draft.shareStatus, sharedAt: null };
}

async function auditTakenBack(tx: Database, actor: SessionUser, draft: WritingDraftRow): Promise<void> {
  await audit(
    actor.id,
    "writing.taken_back",
    { targetType: "writing_draft", targetId: draft.id, meta: { version: draft.sharedVersion } },
    { db: tx },
  );
}

/** Hide the shared version from readers right away. Works even when posting is paused; doing it twice is harmless. */
export async function takeBack(viewer: Viewer, input: unknown): Promise<void> {
  const id = validated(writingIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    if (draft.stage !== "sharing") return;
    await tx.update(writingDrafts).set({ stage: "drafting", ...unshared(draft) }).where(eq(writingDrafts.id, id));
    await auditTakenBack(tx, actor, draft);
  });
}

/** Mark the piece as done: keep the final text as a version, stop sharing, and lock it until it is reopened. */
export async function finishDraft(viewer: Viewer, input: unknown): Promise<void> {
  const data = validated(draftRevisionSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, data.id, actor);
    if (draft.stage === "finished") return;
    assertCurrent(draft, data.revision);
    const blocker = readinessBlocker({ title: draft.title, words: draft.wordCount }, "finish");
    if (blocker) throw new UserFacingError(blocker.message);
    await keepVersion(tx, draft, draft, { note: "Finished" });
    await tx
      .update(writingDrafts)
      .set({ stage: "finished", finishedAt: new Date(), ...unshared(draft) })
      .where(eq(writingDrafts.id, draft.id));
    if (draft.stage === "sharing") await auditTakenBack(tx, actor, draft);
  });
}

export async function reopenDraft(viewer: Viewer, input: unknown): Promise<void> {
  const id = validated(writingIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    if (draft.stage !== "finished") return;
    await tx.update(writingDrafts).set({ stage: "drafting", finishedAt: null }).where(eq(writingDrafts.id, id));
  });
}

/** Copy a finished piece into a private Blog Studio draft. One copy at a time: sending again opens the existing one. */
export async function sendToBlog(viewer: Viewer, input: unknown): Promise<{ href: string; created: boolean }> {
  const id = validated(writingIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const draft = await ownDraft(tx, id, actor);
    if (draft.blogPostId) return { href: `/studio/blog/${draft.blogPostId}`, created: false };
    if (draft.stage !== "finished") throw new UserFacingError("Finish the piece first, then send it to Blog Studio.");
    const post = await createBlogDraft(
      { authorId: actor.id, title: draft.title, body: draft.body, source: "writing_lab", sourceRef: draft.id },
      { db: tx },
    );
    await tx.update(writingDrafts).set({ blogPostId: post.id }).where(eq(writingDrafts.id, id));
    await audit(actor.id, "writing.sent_to_blog", { targetType: "writing_draft", targetId: id, meta: { blogPostId: post.id } }, { db: tx });
    return { href: post.href, created: true };
  });
}

// ---------------------------------------------------------------------------------------------
// Peer feedback
// ---------------------------------------------------------------------------------------------

/** SQL: real feedback, not the empty row that deleting feedback nobody approved leaves behind (see `deleteReview`). */
export const reviewHasWords = ne(writingReviews.glow, "");

/** Different pieces this member has given approved feedback on (counts toward the "feedback-giver" badge). */
export async function countDraftsReviewed(userId: string, database: Database = db): Promise<number> {
  const [row] = await database
    .select({ value: countDistinct(writingReviews.draftId) })
    .from(writingReviews)
    .where(and(eq(writingReviews.reviewerId, userId), isNotNull(writingReviews.firstPublishedAt)));
  return Number(row?.value ?? 0);
}

/** Speeches this member has given approved feedback on, counted the way `src/modules/speech` does. */
async function countSpeechesReviewed(userId: string, database: Database): Promise<number> {
  const [row] = await database
    .select({ value: count() })
    .from(speechFeedbackRequests)
    .where(and(eq(speechFeedbackRequests.reviewerId, userId), isNotNull(speechFeedbackRequests.rewardedAt)));
  return Number(row?.value ?? 0);
}

/** First approval of a review: thank the reviewer once and tell the writer (never the person who just acted). */
async function onReviewPublished(tx: Database, review: WritingReviewRow, draft: WritingDraftRow, actorId: string): Promise<void> {
  if (review.status !== "published" || review.firstPublishedAt) return;
  await tx.update(writingReviews).set({ firstPublishedAt: new Date() }).where(eq(writingReviews.id, review.id));
  // Keyed by piece + version, so deleting a review and writing it again never pays twice.
  await award(review.reviewerId, REWARDS.peer_review, "peer_review", {
    db: tx,
    refType: WRITING_REVIEW_TYPE,
    refId: `${review.draftId}:${review.version}`,
    once: true,
  });
  const given = (await countDraftsReviewed(review.reviewerId, tx)) + (await countSpeechesReviewed(review.reviewerId, tx));
  if (given >= 5) await awardBadge(review.reviewerId, "feedback-giver", { db: tx });
  if (draft.authorId === actorId) return;
  const [reviewer] = await tx.select({ name: user.name }).from(user).where(eq(user.id, review.reviewerId));
  await notify(
    draft.authorId,
    {
      type: "writing_feedback",
      title: "You have new feedback on your writing",
      body: `${reviewer?.name ?? "A member"} read “${truncate(displayTitle(draft.title), 80)}” and left you a glow, a grow, and a question.`,
      href: draftHref(draft.id, "feedback"),
      emoji: "speech-balloon",
    },
    { db: tx },
  );
}

/** Give feedback on the version readers can see now, or change your own while it is still shared. */
export async function saveReview(viewer: Viewer, input: unknown): Promise<{ id: string; status: ContentStatus }> {
  const data = validated(reviewInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx, true);
    const draft = await lockDraft(tx, data.draftId);
    if (draft && draft.authorId === actor.id) throw new UserFacingError("This is your own piece, so another member gives the feedback.");
    const open = draft?.stage === "sharing" && draft.shareStatus === "published" && (await isPostingAccount(draft.authorId, tx));
    if (!draft || !open) throw new UserFacingError("This piece isn't open for feedback right now. The writer may have taken it back.");
    if (draft.sharedVersion !== data.version) throw new NewerVersionError();
    const mine = await tx
      .select()
      .from(writingReviews)
      .where(and(eq(writingReviews.draftId, draft.id), eq(writingReviews.reviewerId, actor.id)))
      .orderBy(desc(writingReviews.version))
      .for("update");
    const existing = mine.find((review) => review.version === data.version);
    const text = { glow: data.glow, grow: data.grow, question: data.question };
    const unchanged = existing?.glow === text.glow && existing.grow === text.grow && existing.question === text.question;
    if (unchanged && (existing.status === "published" || existing.status === "pending")) return { id: existing.id, status: existing.status };
    const screening = await screenContent(actor, `${text.glow}\n${text.grow}\n${text.question}`, { db: tx });
    // Feedback that wasn't approved doesn't get through as an edit, nor deleted and sent again, nor on the next version.
    const previous = existing ?? mine[0];
    const values = { ...text, flags: screening.flags, status: statusAfterEdit(previous?.status, screening.status) };
    const now = new Date();
    const deleted = existing?.glow === "";
    const [saved] = existing
      ? await tx
          .update(writingReviews)
          .set({ ...values, updatedAt: now, ...(deleted && { createdAt: now }) })
          .where(eq(writingReviews.id, existing.id))
          .returning()
      : await tx
          .insert(writingReviews)
          .values({ draftId: draft.id, version: data.version, reviewerId: actor.id, ...values })
          .returning();
    await onReviewPublished(tx, saved, draft, actor.id);
    await audit(
      actor.id,
      existing && !deleted ? "writing.review_edited" : "writing.review_sent",
      { targetType: WRITING_REVIEW_TYPE, targetId: saved.id, meta: { draftId: draft.id, version: data.version, status: saved.status } },
      { db: tx },
    );
    return { id: saved.id, status: saved.status };
  });
}

/**
 * Reviewers can always take their own words back. Feedback that wasn't approved leaves an empty, hidden row: otherwise
 * deleting it and sending it again would bring it to the writer without a moderator.
 */
export async function deleteReview(viewer: Viewer, input: unknown): Promise<{ draftId: string }> {
  const id = validated(writingIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    const [review] = await tx
      .select({ draftId: writingReviews.draftId, status: writingReviews.status })
      .from(writingReviews)
      .where(and(eq(writingReviews.id, id), eq(writingReviews.reviewerId, actor.id), reviewHasWords))
      .for("update");
    if (!review) throw new UserFacingError("That feedback isn't available.");
    if (review.status === "published") await tx.delete(writingReviews).where(eq(writingReviews.id, id));
    else {
      await tx
        .update(writingReviews)
        .set({ glow: "", grow: "", question: "", flags: [], status: "hidden", firstPublishedAt: null, seenAt: null, updatedAt: new Date() })
        .where(eq(writingReviews.id, id));
    }
    await audit(
      actor.id,
      "writing.review_deleted",
      { targetType: WRITING_REVIEW_TYPE, targetId: id, meta: { draftId: review.draftId } },
      { db: tx },
    );
    return { draftId: review.draftId };
  });
}

/** The writer opened their feedback: clear the "New" markers. */
export async function markFeedbackSeen(viewer: Viewer, input: unknown): Promise<number> {
  const id = validated(writingIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireWriter(viewer, tx);
    await ownDraft(tx, id, actor);
    const seen = await tx
      .update(writingReviews)
      .set({ seenAt: new Date() })
      .where(and(eq(writingReviews.draftId, id), eq(writingReviews.status, "published"), isNull(writingReviews.seenAt)))
      .returning({ id: writingReviews.id });
    return seen.length;
  });
}

// ---------------------------------------------------------------------------------------------
// Moderation adapters (called through `setContentStatus`, which audits and notifies the author)
// ---------------------------------------------------------------------------------------------

const gone = () => new UserFacingError("That item no longer exists.");

/**
 * Decide about one shared version. Approving only works while that exact version is what readers would see. Hiding a
 * version the writer already took back or replaced still counts: whatever is shared now, or next, gets a fresh look.
 * `expectedVersion` is the fingerprint of what the moderator read.
 */
export async function setShareStatus(versionId: string, status: ContentStatus, actorId: string, expectedVersion?: string): Promise<void> {
  const id = validated(writingIdSchema, versionId);
  const next = validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireWriter({ id: actorId }, tx);
    const [ref] = await tx.select({ draftId: writingVersions.draftId }).from(writingVersions).where(eq(writingVersions.id, id));
    const draft = ref ? await lockDraft(tx, ref.draftId) : undefined;
    // Read after the lock: sharing the same text with another question to readers changes this row.
    const [version] = draft ? await tx.select().from(writingVersions).where(eq(writingVersions.id, id)) : [];
    if (!draft || !version) throw gone();
    assertCanModerate(actor, draft.authorId);
    if (draft.stage === "sharing" && draft.sharedVersion === version.number) {
      assertSameVersion(expectedVersion, shareFingerprint(version));
      const [updated] = await tx.update(writingDrafts).set({ shareStatus: next }).where(eq(writingDrafts.id, draft.id)).returning();
      await onSharePublished(tx, updated);
      return;
    }
    if (next === "published" || next === "pending") {
      throw new UserFacingError("The writer took this version back or shared a newer one. Reload the page to see what's waiting.");
    }
    const shareStatus = draft.stage !== "sharing" ? next : draft.shareStatus === "published" ? "pending" : draft.shareStatus;
    await tx.update(writingDrafts).set({ shareStatus }).where(eq(writingDrafts.id, draft.id));
  });
}

/** Decide about feedback. `expectedVersion` is the fingerprint of what the moderator read. */
export async function setReviewStatus(reviewId: string, status: ContentStatus, actorId: string, expectedVersion?: string): Promise<void> {
  const id = validated(writingIdSchema, reviewId);
  const next = validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireWriter({ id: actorId }, tx);
    const [ref] = await tx.select({ draftId: writingReviews.draftId }).from(writingReviews).where(eq(writingReviews.id, id));
    const draft = ref ? await lockDraft(tx, ref.draftId) : undefined;
    const [review] = draft ? await tx.select().from(writingReviews).where(and(eq(writingReviews.id, id), reviewHasWords)).for("update") : [];
    if (!draft || !review) throw gone();
    assertCanModerate(actor, review.reviewerId);
    // A student leader can't choose which feedback reaches their own piece.
    if (!canModerateItem(actor, draft.authorId)) {
      throw new UserFacingError("This feedback is about your own piece, so the advisor will review it.");
    }
    assertSameVersion(expectedVersion, reviewFingerprint(review));
    const [updated] = await tx
      .update(writingReviews)
      .set({ status: next, updatedAt: new Date() })
      .where(eq(writingReviews.id, id))
      .returning();
    await onReviewPublished(tx, updated, draft, actor.id);
  });
}
