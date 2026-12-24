import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auditLog, ledger, notifications, user, userBadges, writingDrafts, writingReviews } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import * as economy from "@/lib/economy";
import { listQueue, setContentStatus } from "@/lib/moderation/queue";
import { setupTestDb } from "@/test/db";
import { createTestUser, getTestStats, setTestSetting } from "@/test/factories";
import { moderationSources } from "../moderation";
import {
  createSpeechLog, deleteSpeechFeedback, deleteSpeechLog, moderateSpeechFeedback, moderateSpeechLog,
  requestSpeechFeedback, revokeSpeechFeedbackRequest, saveSpeechFeedback, updateSpeechLog,
} from "../mutations";
import {
  getSpeechLog, getSpeechSummary, listEligibleReviewers, listReviewInvitations, listSpeechFeedback, listSpeechLogs, listSpeechRequests,
} from "../queries";
import { speechFeedback, speechFeedbackRequests, speechLogs } from "../schema";

const t = setupTestDb();
beforeEach(async () => { await setTestSetting(t.db, "premoderation", false); });
afterEach(() => { vi.restoreAllMocks(); });

const logInput = (changes: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(), title: "A small idea with a big impact", speechTypeId: "table-topics",
  spokenOn: "2020-01-05", durationSec: 90, reflection: "I gave my example room to breathe.", ...changes,
});
const feedbackInput = (logId: string, changes: Record<string, unknown> = {}) => ({
  logId,
  ratings: { structure: 3, "delivery-voice": 3, "body-language": 3, "content-evidence": 3, "audience-connection": 3, language: 3, "time-management": 3 },
  glow: "Your opening helped me follow the main idea.", grow: "Next time, try pausing before the closing line.",
  example: "The library example made your point feel real.", ...changes,
});
const makeLog = (actor: SessionUser) => createSpeechLog(actor, logInput());
async function invite(speaker: SessionUser, reviewer: SessionUser, logId: string) {
  return requestSpeechFeedback(speaker, { logId, reviewerId: reviewer.id });
}
async function rewardRows(userId: string, reason: string) {
  return t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));
}

describe("private speech ownership", () => {
  it("never exposes a published log to a third member or a club-wide list", async () => {
    const speaker = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const moderator = await createTestUser(t.db, { role: "leader" });
    const log = await makeLog(speaker);
    expect(log.status).toBe("published");
    expect(await getSpeechLog(speaker, log.id)).not.toBeNull();
    expect(await getSpeechLog(other, log.id)).toBeNull();
    expect(await getSpeechLog(moderator, log.id)).not.toBeNull();
    expect((await listSpeechLogs(other)).logs).toHaveLength(0);
    expect(await listSpeechFeedback(other, log.id)).toEqual([]);
    await expect(updateSpeechLog(other, logInput({ id: log.id }))).rejects.toThrow("isn't available");
    await expect(deleteSpeechLog(other, log.id)).rejects.toThrow("isn't available");
    await expect(updateSpeechLog(moderator, logInput({ id: log.id }))).rejects.toThrow("isn't available");
    await expect(saveSpeechFeedback(other, feedbackInput(log.id))).rejects.toThrow("isn't available");
    await expect(saveSpeechFeedback(speaker, feedbackInput(log.id))).rejects.toThrow("different member");
  });

  it("gates writing for guests, pending consent, banned and password-reset accounts", async () => {
    for (const options of [{ role: "guest" as const }, { consentStatus: "pending" as const }, { banned: true }, { mustChangePassword: true }]) {
      const actor = await createTestUser(t.db, options);
      await expect(makeLog(actor)).rejects.toThrow();
    }
    expect(await t.db.select().from(speechLogs)).toHaveLength(0);
  });

  it("reloads permissions after consent is revoked and still permits private deletion", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const log = await makeLog(speaker);
    await invite(speaker, reviewer, log.id);
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, reviewer.id));
    expect(await getSpeechLog(reviewer, log.id)).toBeNull();
    expect(await listReviewInvitations(reviewer)).toHaveLength(0);
    await expect(saveSpeechFeedback(reviewer, feedbackInput(log.id))).rejects.toThrow("parent");
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, speaker.id));
    await expect(updateSpeechLog(speaker, logInput({ id: log.id }))).rejects.toThrow("parent");
    await expect(invite(speaker, reviewer, log.id)).rejects.toThrow("parent");
    await deleteSpeechLog(speaker, log.id);
    expect(await getSpeechLog(speaker, log.id)).toBeNull();
  });

  it("cascades speech contexts on speaker deletion and removes reviews on reviewer deletion", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const otherReviewer = await createTestUser(t.db);
    const log = await makeLog(speaker);
    await invite(speaker, reviewer, log.id);
    await invite(speaker, otherReviewer, log.id);
    await saveSpeechFeedback(reviewer, feedbackInput(log.id));
    await saveSpeechFeedback(otherReviewer, feedbackInput(log.id));
    await t.db.delete(user).where(eq(user.id, reviewer.id));
    expect(await t.db.select().from(speechFeedbackRequests)).toHaveLength(1);
    expect(await t.db.select().from(speechFeedback)).toHaveLength(1);
    await t.db.delete(user).where(eq(user.id, speaker.id));
    expect(await t.db.select().from(speechLogs)).toHaveLength(0);
    expect(await t.db.select().from(speechFeedbackRequests)).toHaveLength(0);
    expect(await t.db.select().from(speechFeedback)).toHaveLength(0);
  });
});

describe("explicit reviewer invitations", () => {
  it("allows only chosen active eligible members and limits sharing to five", async () => {
    const speaker = await createTestUser(t.db);
    const outsider = await createTestUser(t.db);
    const log = await makeLog(speaker);
    const ineligible = [
      speaker, await createTestUser(t.db, { role: "guest" }), await createTestUser(t.db, { consentStatus: "pending" }),
      await createTestUser(t.db, { banned: true }), await createTestUser(t.db, { mustChangePassword: true }),
    ];
    for (const candidate of ineligible) await expect(invite(speaker, candidate, log.id)).rejects.toThrow();
    const choices = await listEligibleReviewers(speaker, log.id);
    for (const candidate of ineligible) expect(choices.some((choice) => choice.id === candidate.id)).toBe(false);
    expect(await listEligibleReviewers(outsider, log.id)).toEqual([]);
    await expect(invite(outsider, speaker, log.id)).rejects.toThrow("isn't available");
    for (let index = 0; index < 5; index++) await invite(speaker, await createTestUser(t.db), log.id);
    await expect(invite(speaker, outsider, log.id)).rejects.toThrow("five reviewers");
  });

  it("preserves a single invitation, revokes access immediately, and never reveals another review", async () => {
    const speaker = await createTestUser(t.db);
    const first = await createTestUser(t.db);
    const second = await createTestUser(t.db);
    const log = await makeLog(speaker);
    const request = await invite(speaker, first, log.id);
    expect(await invite(speaker, first, log.id)).toEqual(request);
    await invite(speaker, second, log.id);
    const feedback = await saveSpeechFeedback(first, feedbackInput(log.id));
    expect(await listReviewInvitations(first)).toHaveLength(1);
    expect(await getSpeechLog(first, log.id)).not.toBeNull();
    expect(await listSpeechFeedback(first, log.id)).toHaveLength(1);
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(1);
    expect(await listSpeechFeedback(second, log.id)).toHaveLength(0);
    await expect(deleteSpeechFeedback(second, feedback.id)).rejects.toThrow("isn't available");
    await expect(deleteSpeechFeedback(speaker, feedback.id)).rejects.toThrow("isn't available");
    await expect(revokeSpeechFeedbackRequest(second, { logId: log.id, requestId: request.id })).rejects.toThrow("isn't available");
    await revokeSpeechFeedbackRequest(speaker, { logId: log.id, requestId: request.id });
    expect(await getSpeechLog(first, log.id)).toBeNull();
    expect(await listReviewInvitations(first)).toHaveLength(0);
    expect(await listSpeechFeedback(first, log.id)).toHaveLength(0);
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(1);
    await expect(saveSpeechFeedback(first, feedbackInput(log.id))).rejects.toThrow("isn't available");
    expect(await invite(speaker, first, log.id)).toEqual(request);
    expect(await getSpeechLog(first, log.id)).not.toBeNull();
    const inviteNotices = await t.db.select().from(notifications)
      .where(and(eq(notifications.userId, first.id), eq(notifications.type, "speech_request")));
    expect(inviteNotices).toHaveLength(2);
  });
});

describe("moderation and visibility", () => {
  it("keeps pending reviews author/moderator-only, then shares only with the speaker", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const otherReviewer = await createTestUser(t.db);
    const moderator = await createTestUser(t.db, { role: "leader" });
    const log = await makeLog(speaker);
    await invite(speaker, reviewer, log.id);
    await invite(speaker, otherReviewer, log.id);
    await setTestSetting(t.db, "premoderation", true);
    const feedback = await saveSpeechFeedback(reviewer, feedbackInput(log.id));
    expect(feedback.status).toBe("pending");
    expect(await listSpeechFeedback(reviewer, log.id)).toHaveLength(1);
    expect(await listSpeechFeedback(moderator, log.id)).toHaveLength(1);
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(0);
    expect(await listSpeechFeedback(otherReviewer, log.id)).toHaveLength(0);
    expect((await listSpeechRequests(speaker, log.id))[0]).not.toHaveProperty("feedbackStatus");
    expect(await rewardRows(reviewer.id, "feedback_given")).toHaveLength(0);
    await setContentStatus(moderator, "speech_feedback", feedback.id, "published", undefined, { sources: moderationSources, db: t.db });
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(1);
    expect(await listSpeechFeedback(otherReviewer, log.id)).toHaveLength(0);
    await moderateSpeechFeedback(feedback.id, "hidden", moderator.id);
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(0);
    expect(await listSpeechFeedback(reviewer, log.id)).toHaveLength(1);
    await setTestSetting(t.db, "premoderation", false);
    const revised = await saveSpeechFeedback(reviewer, feedbackInput(log.id, { glow: "Your second example also helped me understand." }));
    expect(revised.status).toBe("pending");
    expect(await listSpeechFeedback(speaker, log.id)).toHaveLength(0);
  });

  it("withholds pending/hidden log context, including from already invited reviewers", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    await setTestSetting(t.db, "premoderation", true);
    const log = await makeLog(speaker);
    await expect(invite(speaker, reviewer, log.id)).rejects.toThrow("approval");
    expect(await rewardRows(speaker.id, "speech_logged")).toHaveLength(0);
    await moderateSpeechLog(log.id, "published", admin.id);
    await invite(speaker, reviewer, log.id);
    expect(await getSpeechLog(reviewer, log.id)).not.toBeNull();
    await moderateSpeechLog(log.id, "hidden", admin.id);
    expect(await getSpeechLog(reviewer, log.id)).toBeNull();
    expect(await listReviewInvitations(reviewer)).toHaveLength(0);
    await expect(saveSpeechFeedback(reviewer, feedbackInput(log.id))).rejects.toThrow("isn't available");
    await setTestSetting(t.db, "premoderation", false);
    expect((await updateSpeechLog(speaker, logInput({ id: log.id }))).status).toBe("pending");
  });

  it("returns the true author to the queue and prevents leaders from self-moderating", async () => {
    const speaker = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const log = await makeLog(speaker);
    await invite(speaker, leader, log.id);
    const ownLog = await createSpeechLog(leader, logInput({ reflection: "Contact me at hello@example.com for more information." }));
    const review = await saveSpeechFeedback(leader, feedbackInput(log.id, { example: "Contact me at hello@example.com for more information." }));
    expect(ownLog.status).toBe("pending");
    expect(review.status).toBe("pending");
    const feedbackSource = moderationSources.find((source) => source.type === "speech_feedback")!;
    expect((await feedbackSource.getItem(review.id))?.authorId).toBe(leader.id);
    expect(await listQueue(leader, { sources: moderationSources })).toHaveLength(0);
    expect(await listQueue(admin, { sources: moderationSources })).toHaveLength(2);
    await expect(setContentStatus(leader, "speech_feedback", review.id, "published", undefined, { sources: moderationSources })).rejects.toThrow("own");
    await expect(feedbackSource.setStatus(review.id, "published", leader.id)).rejects.toThrow("own");
    await expect(moderateSpeechLog(ownLog.id, "published", leader.id)).rejects.toThrow("own");
    await expect(feedbackSource.setStatus(review.id, "published", speaker.id)).rejects.toThrow("moderators");
    await setContentStatus(admin, "speech_feedback", review.id, "published", "Reviewed", { sources: moderationSources, db: t.db });
    const audit = await t.db.select().from(auditLog).where(eq(auditLog.action, "content.status_changed"));
    expect(audit).toHaveLength(1);
    expect(audit[0].actorId).toBe(admin.id);
  });
});

it("leaves feedback about a leader's own speech to someone else", async () => {
  const leader = await createTestUser(t.db, { role: "leader" });
  const otherLeader = await createTestUser(t.db, { role: "leader" });
  const reviewer = await createTestUser(t.db);
  const log = await makeLog(leader);
  await invite(leader, reviewer, log.id);
  const review = await saveSpeechFeedback(reviewer, feedbackInput(log.id, { example: "Contact me at hello@example.com for more information." }));
  expect(review.status).toBe("pending");
  expect(await listQueue(leader, { sources: moderationSources })).toHaveLength(0);
  await expect(moderateSpeechFeedback(review.id, "published", leader.id)).rejects.toThrow("own");
  expect(await listSpeechFeedback(leader, log.id)).toEqual([]);
  expect(await listSpeechFeedback(otherLeader, log.id)).toHaveLength(1);
  expect(await listQueue(otherLeader, { sources: moderationSources })).toMatchObject([{ id: review.id, subjectId: leader.id }]);
});

it("doesn't let hidden feedback through by deleting it and sending it again", async () => {
  const speaker = await createTestUser(t.db);
  const reviewer = await createTestUser(t.db);
  const admin = await createTestUser(t.db, { role: "admin" });
  const log = await makeLog(speaker);
  await invite(speaker, reviewer, log.id);
  const review = await saveSpeechFeedback(reviewer, feedbackInput(log.id));
  expect(review.status).toBe("published");
  await moderateSpeechFeedback(review.id, "hidden", admin.id);
  await deleteSpeechFeedback(reviewer, review.id);
  // Gone for everyone, and the invitation is open again.
  expect(await listSpeechFeedback(admin, log.id)).toEqual([]);
  expect(await moderationSources.find((source) => source.type === "speech_feedback")!.getItem(review.id)).toBeNull();
  expect((await listReviewInvitations(reviewer))[0].feedbackStatus).toBeNull();
  await expect(deleteSpeechFeedback(reviewer, review.id)).rejects.toThrow("isn't available");

  expect((await saveSpeechFeedback(reviewer, feedbackInput(log.id))).status).toBe("pending");
  expect(await listSpeechFeedback(speaker, log.id)).toEqual([]);
  expect(await listQueue(admin, { sources: moderationSources })).toHaveLength(1);
});

describe("transactional, one-time progress", () => {
  it("does not duplicate log or review rewards on retries, edits, revocation, or recreation", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const data = logInput();
    const log = await createSpeechLog(speaker, data);
    expect(await createSpeechLog(speaker, data)).toEqual(log);
    await updateSpeechLog(speaker, { ...data, durationSec: 100 });
    await expect(createSpeechLog(reviewer, data)).rejects.toThrow("isn't available");
    const request = await invite(speaker, reviewer, log.id);
    const feedback = await saveSpeechFeedback(reviewer, feedbackInput(log.id));
    expect(await saveSpeechFeedback(reviewer, feedbackInput(log.id))).toEqual(feedback);
    await saveSpeechFeedback(reviewer, feedbackInput(log.id, { grow: "Try a longer pause after your first example." }));
    await deleteSpeechFeedback(reviewer, feedback.id);
    await revokeSpeechFeedbackRequest(speaker, { logId: log.id, requestId: request.id });
    await invite(speaker, reviewer, log.id);
    await saveSpeechFeedback(reviewer, feedbackInput(log.id));
    expect(await rewardRows(speaker.id, "speech_logged")).toHaveLength(1);
    expect(await rewardRows(reviewer.id, "feedback_given")).toHaveLength(1);
    expect((await getTestStats(t.db, speaker.id))?.xp).toBe(economy.REWARDS.speech_logged.xp);
    expect((await getTestStats(t.db, reviewer.id))?.xp).toBe(economy.REWARDS.feedback_given.xp);
  });

  it("does not reward repeated approval or a capped log edited on a later reward day", async () => {
    const speaker = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    for (let index = 0; index < 3; index++) await makeLog(speaker);
    const data = logInput();
    const capped = await createSpeechLog(speaker, data);
    expect(await rewardRows(speaker.id, "speech_logged")).toHaveLength(3);
    // Simulate the old cap window passing without faking PGlite's asynchronous clock.
    await t.db.update(ledger).set({ createdAt: new Date("2000-01-01T00:00:00Z") }).where(eq(ledger.userId, speaker.id));
    await updateSpeechLog(speaker, data);
    await moderateSpeechLog(capped.id, "hidden", admin.id);
    await moderateSpeechLog(capped.id, "published", admin.id);
    await moderateSpeechLog(capped.id, "published", admin.id);
    expect(await rewardRows(speaker.id, "speech_logged")).toHaveLength(3);
  });

  it("awards milestone badges at five distinct speeches and five distinct reviews", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    for (let index = 0; index < 5; index++) {
      const log = await makeLog(speaker);
      await invite(speaker, reviewer, log.id);
      await saveSpeechFeedback(reviewer, feedbackInput(log.id));
      if (index === 3) {
        expect(await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "feedback-giver"))).toHaveLength(0);
        expect(await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "speeches-5"))).toHaveLength(0);
      }
    }
    expect(await t.db.select().from(userBadges).where(and(eq(userBadges.userId, speaker.id), eq(userBadges.badgeId, "first-speech")))).toHaveLength(1);
    expect(await t.db.select().from(userBadges).where(and(eq(userBadges.userId, speaker.id), eq(userBadges.badgeId, "speeches-5")))).toHaveLength(1);
    expect(await t.db.select().from(userBadges).where(and(eq(userBadges.userId, reviewer.id), eq(userBadges.badgeId, "feedback-giver")))).toHaveLength(1);
    const summary = await getSpeechSummary(speaker.id);
    expect(summary.totalSpeeches).toBe(5);
    expect(summary.totalDurationSec).toBe(450);
    expect(summary.publishedFeedbackReceived).toBe(5);
    expect((await getSpeechSummary(reviewer.id)).totalSpeeches).toBe(0);
  });

  it("counts feedback in the Writing Lab toward the feedback badge", async () => {
    const speaker = await createTestUser(t.db);
    const reviewer = await createTestUser(t.db);
    const drafts = await t.db.insert(writingDrafts).values(["One", "Two", "Three", "Four"].map((title) => ({ authorId: speaker.id, title, genre: "persuasive" as const }))).returning();
    await t.db.insert(writingReviews).values(drafts.map((draft) => ({
      draftId: draft.id, version: 1, reviewerId: reviewer.id, glow: "Clear", grow: "Add a fact", question: "Why now?", status: "published" as const, firstPublishedAt: new Date(),
    })));
    const log = await makeLog(speaker);
    await invite(speaker, reviewer, log.id);
    await saveSpeechFeedback(reviewer, feedbackInput(log.id));
    expect(await t.db.select().from(userBadges).where(and(eq(userBadges.userId, reviewer.id), eq(userBadges.badgeId, "feedback-giver")))).toHaveLength(1);
  });

  it("rolls back content and audit when the reward service fails", async () => {
    const speaker = await createTestUser(t.db);
    vi.spyOn(economy, "award").mockRejectedValueOnce(new Error("Reward service unavailable"));
    await expect(makeLog(speaker)).rejects.toThrow("Reward service unavailable");
    expect(await t.db.select().from(speechLogs)).toHaveLength(0);
    expect(await t.db.select().from(auditLog)).toHaveLength(0);
    expect((await getTestStats(t.db, speaker.id))?.xp).toBe(0);
  });
});
