import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { ledger, notifications, reports, speechFeedbackRequests, speechLogs, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { createReport } from "@/lib/moderation";
import { fileReport, listQueue, listReports, resolveReport, setContentStatus } from "@/lib/moderation/queue";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { GIVEN_PER_PAGE, WRITING_LIMITS, WRITING_REVIEW_TYPE, WRITING_SHARE_TYPE } from "../constants";
import { moderationSources } from "../moderation";
import {
  askForFeedback,
  deleteDraft,
  deleteReview,
  finishDraft,
  FlaggedTextError,
  markFeedbackSeen,
  NewerVersionError,
  reopenDraft,
  restoreVersion,
  saveReview,
  setReviewStatus,
  setShareStatus,
  takeBack,
} from "../mutations";
import { getMyDraft, getReaderPage, getWritingDesk, listGivenReviews, listReceivedReviews, listSharedPieces } from "../queries";
import { writingReviews, writingVersions } from "../schema";
import { searchSources } from "../search";
import { BODY, edit, review, sharePiece, writePiece } from "./helpers";

const t = setupTestDb();
beforeEach(async () => {
  await setTestSetting(t.db, "premoderation", false);
});

const queue = { sources: moderationSources };
const source = (type: string) => moderationSources.find((entry) => entry.type === type)!;
const item = (type: string, id: string) => source(type).getItem(id);
type Shared = Awaited<ReturnType<typeof writePiece>>;
async function shareId(draftId: string, number = 1) {
  const [version] = await t.db.select().from(writingVersions).where(and(eq(writingVersions.draftId, draftId), eq(writingVersions.number, number)));
  return version.id;
}
async function xp(userId: string, reason: string) {
  const rows = await t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));
  return rows.map((row) => row.amount);
}
const notices = async (userId: string) => (await t.db.select().from(notifications).where(eq(notifications.userId, userId))).map((row) => row.title);
const hasBadge = async (userId: string, badgeId: string) =>
  (await t.db.select().from(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)))).length === 1;
const approve = async (moderator: SessionUser, type: string, id: string) => {
  const seen = await item(type, id);
  return setContentStatus(moderator, type, id, "published", undefined, { ...queue, db: t.db, expectedVersion: seen?.version ?? "" });
};

describe("what readers see", () => {
  it("is the frozen version: later edits stay private until the writer shares again", async () => {
    const writer = await createTestUser(t.db);
    const reader = await createTestUser(t.db);
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    piece = await edit(writer, piece, { title: "A private new title", body: `${BODY} Private walrus.`, genre: "narrative" });

    const page = await getReaderPage(reader, piece.id);
    expect(page?.piece).toMatchObject({ version: 1, title: "Shade for our park", body: BODY, genre: "persuasive", focus: "Is my point clear?" });
    const { pieces } = await listSharedPieces(reader);
    expect(pieces.map((card) => card.title)).toEqual(["Shade for our park"]);
    for (const source of searchSources) expect(await source.search(reader, parseSearchQuery("walrus")!, 5)).toEqual([]);
    expect(JSON.stringify([page, pieces])).not.toMatch(/walrus|private new title/i);

    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    expect((await getReaderPage(reader, piece.id))?.piece).toMatchObject({ version: 2, title: "A private new title", genre: "narrative", focus: "" });
  });

  it("changes with the kind of writing, but not with the word goal", async () => {
    const [writer, reader] = [await createTestUser(t.db), await createTestUser(t.db)];
    let piece: Shared = await sharePiece(writer);
    const share = () => askForFeedback(writer, { id: piece.id, revision: piece.revision });
    piece = await edit(writer, piece, { wordTarget: 500 });
    expect(await share()).toMatchObject({ version: 1 });
    piece = await edit(writer, piece, { wordTarget: 500, genre: "speech" });
    expect(await share()).toMatchObject({ version: 2 });
    expect((await getReaderPage(reader, piece.id))?.piece).toMatchObject({ version: 2, genre: "speech", body: BODY });
    expect((await getMyDraft(writer, piece.id))?.share?.writing).toEqual({ title: "Shade for our park", body: BODY, genre: "speech" });
    // A version is the whole piece, so going back brings its kind back, too. The word goal is only the writer's.
    expect(await restoreVersion(writer, { id: piece.id, revision: piece.revision, number: 1 })).toMatchObject({ genre: "persuasive", wordTarget: 500 });
  });

  it("waits for approval first, and only the writer and moderators can open it until then", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const [writer, reader, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    const piece = await sharePiece(writer);
    expect(piece.status).toBe("pending");
    expect(await getReaderPage(reader, piece.id)).toBeNull();
    expect((await listSharedPieces(reader)).total).toBe(0);
    await expect(saveReview(reader, review(piece.id))).rejects.toThrow("isn't open for feedback");
    expect(await getReaderPage(writer, piece.id)).toMatchObject({ isOwn: true, canReview: false, piece: { status: "pending" } });
    expect(await getReaderPage(leader, piece.id)).toMatchObject({ canModerate: true, canReview: false });

    const [waiting] = await listQueue(leader, queue);
    expect(waiting).toMatchObject({ type: WRITING_SHARE_TYPE, title: "Shade for our park", authorId: writer.id, href: `/writing/review/${piece.id}` });
    expect(waiting.fullText).toContain("Is my point clear?");
    expect(waiting.fullText).toContain(BODY);
    await approve(leader, WRITING_SHARE_TYPE, waiting.id);
    expect((await getReaderPage(reader, piece.id))?.canReview).toBe(true);
    expect(await notices(writer.id)).toContain("Your draft is with readers");
    expect(await notices(writer.id)).not.toContain("Your post is live");
  });

  it("is for club members: not guests, and not while the writer is paused or waiting for permission", async () => {
    const writer = await createTestUser(t.db);
    const [guest, waiting] = [await createTestUser(t.db, { role: "guest" }), await createTestUser(t.db, { consentStatus: "pending" })];
    const piece = await sharePiece(writer);
    expect(await getReaderPage(guest, piece.id)).toBeNull();
    expect((await listSharedPieces(guest)).total).toBe(0);
    // Members waiting for permission may read, but not review.
    expect(await getReaderPage(waiting, piece.id)).toMatchObject({ canReview: false });
    await expect(saveReview(waiting, review(piece.id))).rejects.toThrow("parent");
    await expect(saveReview(guest, review(piece.id))).rejects.toThrow("can't post");

    const reader = await createTestUser(t.db);
    for (const change of [{ consentStatus: "pending" as const }, { consentStatus: "not_required" as const, banned: true }]) {
      await t.db.update(user).set(change).where(eq(user.id, writer.id));
      expect(await getReaderPage(reader, piece.id)).toBeNull();
      expect((await listSharedPieces(reader)).total).toBe(0);
      await expect(saveReview(reader, review(piece.id))).rejects.toThrow("isn't open for feedback");
    }
  });

  it("asks the writer to look at flagged text first, then always holds it for a moderator", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const piece = await writePiece(leader, { body: `${BODY} Call me at 425-555-0123.` });
    const refused = await askForFeedback(leader, { id: piece.id, revision: piece.revision }).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(FlaggedTextError);
    expect((refused as FlaggedTextError).flags).toEqual(["phone"]);
    expect((await getMyDraft(leader, piece.id))?.versions).toHaveLength(0);
    const shared = await askForFeedback(leader, { id: piece.id, revision: piece.revision, acknowledgeFlags: true });
    expect(shared.status).toBe("pending");
    // Student leaders never decide about their own words.
    expect(await listQueue(leader, queue)).toEqual([]);
    await expect(setShareStatus(await shareId(piece.id), "published", leader.id)).rejects.toThrow("your own posts");
  });

  it("limits how many pieces one member has with readers", async () => {
    const writer = await createTestUser(t.db);
    const first = await sharePiece(writer);
    for (let index = 1; index < WRITING_LIMITS.sharedAtOnce; index += 1) await sharePiece(writer);
    const extra = await writePiece(writer);
    await expect(askForFeedback(writer, { id: extra.id, revision: extra.revision })).rejects.toThrow("Take one back");
    await takeBack(writer, first.id);
    await askForFeedback(writer, { id: extra.id, revision: extra.revision });
  });
});

describe("taking it back and reports", () => {
  it("hides it from everyone at once, except moderators while a report is open", async () => {
    const [writer, reader, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    const reported = await shareId(piece.id);
    await takeBack(writer, piece.id);
    for (const viewer of [reader, leader, writer]) expect(await getReaderPage(viewer, piece.id)).toBeNull();
    expect(await item(WRITING_SHARE_TYPE, reported)).toBeNull();
    expect((await getMyDraft(writer, piece.id))?.stage).toBe("drafting");

    const report = await createReport({ reporterId: reader.id, targetType: WRITING_SHARE_TYPE, targetId: reported, reason: "unkind" });
    piece = await edit(writer, piece, { body: "Private rewrite after the report." });
    expect(await getReaderPage(reader, piece.id)).toBeNull();
    // The moderator gets the reported words, never the private draft.
    expect((await getReaderPage(leader, piece.id))?.piece).toMatchObject({ version: 1, body: BODY, current: false, status: "hidden" });
    expect(await item(WRITING_SHARE_TYPE, reported)).toMatchObject({ status: "hidden", href: `/writing/review/${piece.id}?version=1` });

    await t.db.update(reports).set({ status: "resolved" }).where(eq(reports.id, report.id));
    expect(await getReaderPage(leader, piece.id)).toBeNull();
  });

  it("can be deleted while it is reported, and moderators still read what was reported", async () => {
    const [writer, reader, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    const piece = await sharePiece(writer);
    const feedback = await saveReview(reader, review(piece.id, 1, { glow: "Not kind at all." }));
    await fileReport({ reporterId: reader.id, targetType: WRITING_SHARE_TYPE, targetId: await shareId(piece.id), reason: "unkind" }, queue);
    await fileReport({ reporterId: writer.id, targetType: WRITING_REVIEW_TYPE, targetId: feedback.id, reason: "unkind" }, queue);
    await deleteDraft(writer, piece.id);
    const open = await listReports(leader, {}, queue);
    expect(open.map((report) => [report.targetType, report.item, report.original?.authorId])).toEqual(
      expect.arrayContaining([
        [WRITING_SHARE_TYPE, null, writer.id],
        [WRITING_REVIEW_TYPE, null, reader.id],
      ]),
    );
    expect(open.map((report) => report.original?.text).join()).toContain(BODY);
    expect(open.map((report) => report.original?.text).join()).toContain("Not kind at all.");
  });

  it.each(["hidden", "rejected"] as const)("never brings a %s piece back to readers without a moderator, however often it is shared again", async (decision) => {
    const [writer, reader, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let piece: Shared = await sharePiece(writer);
    const share = async () => (await askForFeedback(writer, { id: piece.id, revision: piece.revision })).status;
    await setShareStatus(await shareId(piece.id), decision, leader.id);
    for (let round = 0; round < 2; round += 1) {
      await takeBack(writer, piece.id);
      expect((await getMyDraft(writer, piece.id))?.held).toBe(true);
      expect(await share()).toBe("pending");
    }
    for (const body of ["Changed once.", "Changed twice."]) {
      piece = await edit(writer, piece, { body: `${BODY} ${body}` });
      expect(await share()).toBe("pending");
    }
    await finishDraft(writer, { id: piece.id, revision: piece.revision });
    await reopenDraft(writer, piece.id);
    expect(await share()).toBe("pending");
    expect(await getReaderPage(reader, piece.id)).toBeNull();

    // Approved: an ordinary piece from now on.
    await approve(leader, WRITING_SHARE_TYPE, await shareId(piece.id, 3));
    await takeBack(writer, piece.id);
    expect(await share()).toBe("published");
  });

  it("sends the next share to a moderator while a report is open or stands, even without pre-moderation", async () => {
    const [writer, reader, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let open: Shared = await sharePiece(writer);
    await createReport({ reporterId: reader.id, targetType: WRITING_SHARE_TYPE, targetId: await shareId(open.id), reason: "other" });
    open = await edit(writer, open, { body: `${BODY} Changed.` });
    expect((await askForFeedback(writer, { id: open.id, revision: open.revision })).status).toBe("pending");

    // Taken back before anyone looked at the report: whether it was fair decides about the next share.
    for (const [outcome, next] of [["resolved", "pending"], ["dismissed", "published"]] as const) {
      const quick = await sharePiece(writer);
      const { id } = await createReport({ reporterId: reader.id, targetType: WRITING_SHARE_TYPE, targetId: await shareId(quick.id), reason: "other" });
      await takeBack(writer, quick.id);
      await resolveReport(leader, id, { outcome }, queue);
      expect((await askForFeedback(writer, { id: quick.id, revision: quick.revision })).status).toBe(next);
    }
  });

  it("never approves words the moderator hasn't read", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const [writer, leader] = [await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    const [opened] = await listQueue(leader, queue);
    // Same text and same version id, but another question to readers.
    await askForFeedback(writer, { id: piece.id, revision: piece.revision, focus: "A different question" });
    const decide = (version?: string) => setContentStatus(leader, WRITING_SHARE_TYPE, opened.id, "published", undefined, { ...queue, db: t.db, expectedVersion: version ?? "" });
    await expect(decide(opened.version)).rejects.toThrow("changed this");
    await expect(decide()).rejects.toThrow("changed this");
    // The change lands between that check and the decision.
    await expect(source(WRITING_SHARE_TYPE).setStatus(opened.id, "published", leader.id, undefined, opened.version)).rejects.toThrow("changed this");
    // A newer version replaces the one in the moderator's tab.
    piece = await edit(writer, piece, { body: `${BODY} Rewritten.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    await expect(setShareStatus(opened.id, "published", leader.id)).rejects.toThrow("newer one");
    expect((await getMyDraft(writer, piece.id))?.share?.status).toBe("pending");
  });
});

describe("peer feedback", () => {
  it("reaches only the writer once approved; other readers never see it", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const [writer, reviewer, reader, leader] = [
      await createTestUser(t.db),
      await createTestUser(t.db),
      await createTestUser(t.db),
      await createTestUser(t.db, { role: "leader" }),
    ];
    const piece = await sharePiece(writer);
    await approve(leader, WRITING_SHARE_TYPE, await shareId(piece.id));
    await expect(saveReview(writer, review(piece.id))).rejects.toThrow("your own piece");
    const sent = await saveReview(reviewer, review(piece.id));
    expect(sent.status).toBe("pending");
    expect((await getMyDraft(writer, piece.id))?.reviews).toEqual([]);
    expect(await getReaderPage(reviewer, piece.id)).toMatchObject({ myReview: { id: sent.id, status: "pending" }, otherReviews: [] });
    expect(await getReaderPage(reader, piece.id)).toMatchObject({ myReview: null, otherReviews: [] });
    expect((await getReaderPage(leader, piece.id))?.otherReviews.map((entry) => entry.id)).toEqual([sent.id]);

    await approve(leader, WRITING_REVIEW_TYPE, sent.id);
    expect((await getMyDraft(writer, piece.id))?.reviews).toMatchObject([{ id: sent.id, isNew: true, reviewer: { id: reviewer.id } }]);
    expect(await getReaderPage(reader, piece.id)).toMatchObject({ otherReviews: [] });
    expect(await notices(writer.id)).toContain("You have new feedback on your writing");
    expect(await notices(reviewer.id)).toContain("Your feedback was delivered");
    expect((await getWritingDesk(writer)).newFeedback).toEqual({ count: 1, draftId: piece.id });
    await markFeedbackSeen(writer, piece.id);
    expect((await getWritingDesk(writer)).newFeedback).toBeNull();
    await expect(markFeedbackSeen(reviewer, piece.id)).rejects.toThrow("isn't available");

    // Approved feedback stays with the writer after the piece is taken back; its title is private again for the reviewer.
    await takeBack(writer, piece.id);
    expect(await listReceivedReviews(writer)).toHaveLength(1);
    expect((await listGivenReviews(reviewer)).reviews).toMatchObject([{ id: sent.id, piece: null, onPage: false }]);
  });

  it("can't be approved unread when it was edited while it waited", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const [writer, reviewer, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    const piece = await sharePiece(writer);
    await setShareStatus(await shareId(piece.id), "published", leader.id);
    const sent = await saveReview(reviewer, review(piece.id));
    const [opened] = await listQueue(leader, { ...queue, types: [WRITING_REVIEW_TYPE] });
    expect(opened.version).toBe((await getReaderPage(leader, piece.id))?.otherReviews[0].fingerprint);
    await saveReview(reviewer, review(piece.id, 1, { grow: "Something the moderator has not seen yet." }));
    await expect(
      setContentStatus(leader, WRITING_REVIEW_TYPE, sent.id, "published", undefined, { ...queue, db: t.db, expectedVersion: opened.version }),
    ).rejects.toThrow("changed this");
    await expect(source(WRITING_REVIEW_TYPE).setStatus(sent.id, "published", leader.id, undefined, opened.version)).rejects.toThrow("changed this");
    expect((await getMyDraft(writer, piece.id))?.reviews).toEqual([]);
    const [reopened] = await listQueue(leader, { ...queue, types: [WRITING_REVIEW_TYPE] });
    expect(reopened.fullText).toContain("has not seen yet");
    await approve(leader, WRITING_REVIEW_TYPE, sent.id);
    expect((await getMyDraft(writer, piece.id))?.reviews).toHaveLength(1);
  });

  it("never comes back without a moderator once it was hidden: not edited, not deleted and sent again, not on the next version", async () => {
    const [writer, reviewer, leader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let piece: Shared = await sharePiece(writer);
    const send = async (version: number, glow?: string) => (await saveReview(reviewer, review(piece.id, version, glow ? { glow } : {}))).status;
    const sent = await saveReview(reviewer, review(piece.id));
    expect(sent.status).toBe("published");
    await setReviewStatus(sent.id, "hidden", leader.id);
    expect((await getMyDraft(writer, piece.id))?.reviews).toEqual([]);
    expect(await send(1, "A kinder first sentence for the writer.")).toBe("pending");
    expect(await send(1, "An even kinder sentence for the writer.")).toBe("pending");

    // Deleted: gone for everyone, but not forgotten.
    await deleteReview(reviewer, sent.id);
    expect((await listGivenReviews(reviewer)).reviews).toEqual([]);
    expect((await getReaderPage(reviewer, piece.id))?.myReview).toBeNull();
    expect((await getReaderPage(leader, piece.id))?.otherReviews).toEqual([]);
    expect((await listSharedPieces(reviewer)).pieces).toMatchObject([{ myReview: null }]);
    expect(await listQueue(leader, queue)).toEqual([]);
    expect(await item(WRITING_REVIEW_TYPE, sent.id)).toBeNull();
    await expect(setReviewStatus(sent.id, "published", leader.id)).rejects.toThrow("no longer exists");
    await expect(deleteReview(reviewer, sent.id)).rejects.toThrow("isn't available");
    expect(await send(1)).toBe("pending");

    piece = await edit(writer, piece, { body: `${BODY} Second version.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    const next = await saveReview(reviewer, review(piece.id, 2));
    expect(next.status).toBe("pending");
    await approve(leader, WRITING_REVIEW_TYPE, next.id);
    expect(await send(2, "Approved before, so this change is fine.")).toBe("published");
    expect(await xp(reviewer.id, "peer_review")).toEqual([5, 5]);
  });

  it("is never shown to, or decided by, a student leader whose own piece it is about", async () => {
    const [writer, other] = [await createTestUser(t.db, { role: "leader" }), await createTestUser(t.db, { role: "leader" })];
    const reviewer = await createTestUser(t.db);
    const piece = await sharePiece(writer);
    await setTestSetting(t.db, "premoderation", true);
    const sent = await saveReview(reviewer, review(piece.id));
    expect(await listQueue(writer, queue)).toEqual([]);
    expect((await listQueue(other, queue)).map((entry) => entry.id)).toEqual([sent.id]);
    await expect(approve(writer, WRITING_REVIEW_TYPE, sent.id)).rejects.toThrow();
    await expect(setReviewStatus(sent.id, "published", writer.id)).rejects.toThrow("your own piece");
    await expect(setReviewStatus(sent.id, "published", reviewer.id)).rejects.toThrow("moderators");
    expect((await getMyDraft(writer, piece.id))?.reviews).toEqual([]);
  });

  it("is always about the version on the page, once per version, and can be deleted by its author only", async () => {
    const [writer, reviewer, other] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db)];
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    const first = await saveReview(reviewer, review(piece.id));
    expect(await saveReview(reviewer, review(piece.id, 1, { glow: "An even more specific glow." }))).toMatchObject({ id: first.id });
    piece = await edit(writer, piece, { body: `${BODY} Second version.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    await expect(saveReview(reviewer, review(piece.id, 1))).rejects.toBeInstanceOf(NewerVersionError);
    await saveReview(reviewer, review(piece.id, 2));
    expect(await t.db.select().from(writingReviews)).toHaveLength(2);
    await expect(deleteReview(other, first.id)).rejects.toThrow("isn't available");
    await expect(deleteReview(writer, first.id)).rejects.toThrow("isn't available");
    await takeBack(writer, piece.id);
    await expect(saveReview(reviewer, review(piece.id, 2, { glow: "Too late for this one now." }))).rejects.toThrow("isn't open for feedback");
    await deleteReview(reviewer, first.id);
    expect(await t.db.select().from(writingReviews)).toHaveLength(1);
  });

  it("stays within its author's reach: all of it, also about versions readers can't open any more", async () => {
    const [writer, reviewer] = [await createTestUser(t.db), await createTestUser(t.db)];
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    const first = await saveReview(reviewer, review(piece.id));
    piece = await edit(writer, piece, { body: `${BODY} Second version.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    const second = await saveReview(reviewer, review(piece.id, 2));
    expect((await listGivenReviews(reviewer)).reviews).toMatchObject([
      { id: second.id, onPage: true },
      { id: first.id, onPage: false },
    ]);
    const more = Array.from({ length: GIVEN_PER_PAGE - 1 }, (_, index) => ({ ...review(piece.id, index + 3), reviewerId: reviewer.id }));
    await t.db.insert(writingReviews).values(more);
    expect(await listGivenReviews(reviewer, { page: 2 })).toMatchObject({ page: 2, totalPages: 2, reviews: [{ id: first.id }] });
  });

  it("puts pieces nobody has reviewed first, and the viewer's reviewed ones last", async () => {
    const [writer, reviewer, reader] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db)];
    const oldest = await sharePiece(writer, { title: "Oldest" });
    const middle = await sharePiece(writer, { title: "Middle" });
    await sharePiece(writer, { title: "Newest" });
    await saveReview(reviewer, review(oldest.id));
    const titles = async (viewer: SessionUser) => (await listSharedPieces(viewer)).pieces.map((card) => card.title);
    expect(await titles(reader)).toEqual(["Middle", "Newest", "Oldest"]);
    await saveReview(reader, review(middle.id));
    expect(await titles(reader)).toEqual(["Newest", "Oldest", "Middle"]);
    expect((await getWritingDesk(reader)).waitingForReaders).toBe(2);
    expect(await titles(writer)).toEqual([]);
  });
});

describe("rewards happen once", () => {
  it("pays for the first approved share of a piece, not for sharing it again", async () => {
    await setTestSetting(t.db, "premoderation", true);
    const [writer, leader] = [await createTestUser(t.db), await createTestUser(t.db, { role: "leader" })];
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    expect(await xp(writer.id, "writing_submitted")).toEqual([]);
    expect(await hasBadge(writer.id, "first-draft")).toBe(false);
    await approve(leader, WRITING_SHARE_TYPE, await shareId(piece.id));
    expect(await xp(writer.id, "writing_submitted")).toEqual([15]);
    expect(await hasBadge(writer.id, "first-draft")).toBe(true);
    await takeBack(writer, piece.id);
    piece = await edit(writer, piece, { body: `${BODY} Again.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    await approve(leader, WRITING_SHARE_TYPE, await shareId(piece.id, 2));
    expect(await xp(writer.id, "writing_submitted")).toEqual([15]);
  });

  it("pays a review once per version, also after deleting and rewriting it", async () => {
    const [writer, reviewer] = [await createTestUser(t.db), await createTestUser(t.db)];
    const piece = await sharePiece(writer);
    const first = await saveReview(reviewer, review(piece.id));
    await saveReview(reviewer, review(piece.id, 1, { glow: "Edited after it was approved." }));
    await deleteReview(reviewer, first.id);
    await saveReview(reviewer, review(piece.id));
    expect(await xp(reviewer.id, "peer_review")).toEqual([5]);
  });

  it("gives the feedback badge at five different pieces or speeches", async () => {
    const [writer, reviewer] = [await createTestUser(t.db), await createTestUser(t.db)];
    for (let index = 0; index < 2; index += 1) {
      const [log] = await t.db
        .insert(speechLogs)
        .values({ speakerId: writer.id, title: "Talk", speechTypeId: "table-topics", spokenAt: new Date(), durationSec: 60 })
        .returning();
      await t.db.insert(speechFeedbackRequests).values({ logId: log.id, reviewerId: reviewer.id, rewardedAt: new Date() });
    }
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    await saveReview(reviewer, review(piece.id));
    // A second review of the same piece doesn't count as another one.
    piece = await edit(writer, piece, { body: `${BODY} Two.` });
    await askForFeedback(writer, { id: piece.id, revision: piece.revision });
    await saveReview(reviewer, review(piece.id, 2));
    await saveReview(reviewer, review((await sharePiece(writer)).id));
    expect(await hasBadge(reviewer.id, "feedback-giver")).toBe(false);
    await saveReview(reviewer, review((await sharePiece(writer)).id));
    expect(await hasBadge(reviewer.id, "feedback-giver")).toBe(true);
  });
});
