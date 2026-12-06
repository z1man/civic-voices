import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, notifications, user } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import {
  addMemberReply, addTeamReply, AGENT_ACTOR, createFeedback, deleteFeedback, publishUpdate, saveUpdate,
  setFeedbackStatus, setReplyHidden, unpublishUpdate,
} from "../mutations";
import {
  getFeedbackForStaff, getInboxCounts, getMyFeedback, listFeedbackInbox, listMyFeedback, listPublishedUpdates,
} from "../queries";
import { feedbackItems, feedbackReplies } from "../schema";

const t = setupTestDb();

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function submit(author: SessionUser, changes: Record<string, unknown> = {}) {
  return createFeedback(author, {
    kind: "bug",
    title: "",
    body: "The quiz page froze after I answered the third question.",
    includeContext: true,
    pagePath: "/practice/quiz?attempt=abc#q3",
    viewport: "390x844",
    theme: "dark",
    ...changes,
  }, { userAgent: CHROME, appVersion: "abc123" });
}

const staff = (actor: SessionUser) => ({ kind: "staff" as const, user: actor });

async function notificationsFor(userId: string, type?: string) {
  const rows = await t.db.select().from(notifications).where(eq(notifications.userId, userId));
  return type ? rows.filter((row) => row.type === type) : rows;
}

describe("private feedback", () => {
  it("is visible only to its author and admins, with a sanitized page and device context", async () => {
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const { number } = await submit(author);

    const mine = await getMyFeedback(author, number);
    expect(mine).toMatchObject({ number, kind: "bug", status: "new", title: "The quiz page froze after I answered the third question.", pagePath: "/practice/quiz" });
    expect(mine?.context).toEqual({ viewport: "390x844", theme: "dark", userAgent: CHROME, appVersion: "abc123" });
    expect(await getMyFeedback(other, number)).toBeNull();
    expect((await listMyFeedback(other)).items).toHaveLength(0);
    expect((await listMyFeedback(author)).items.map((item) => item.number)).toEqual([number]);
    await expect(listFeedbackInbox(leader)).rejects.toThrow("Only the club advisor");
    await expect(getFeedbackForStaff(leader, number)).rejects.toThrow("Only the club advisor");

    const inbox = await listFeedbackInbox(admin);
    expect(inbox.items).toHaveLength(1);
    expect(inbox.items[0].author).toMatchObject({ id: author.id, username: author.username });
    expect(inbox.items[0].needsReply).toBe(true);

    expect(await notificationsFor(admin.id, "feedback_new")).toHaveLength(1);
    expect(await notificationsFor(leader.id)).toHaveLength(0);
    expect(await notificationsFor(author.id)).toHaveLength(0);
  });

  it("leaves out device details when the member opts out", async () => {
    const author = await createTestUser(t.db);
    const { number } = await submit(author, { includeContext: false });
    const mine = await getMyFeedback(author, number);
    expect(mine?.pagePath).toBeNull();
    expect(mine?.context).toEqual({ appVersion: "abc123" });
  });

  it("hides internal notes and hidden replies from the author but not from admins", async () => {
    const author = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const { number } = await submit(author);

    await addTeamReply(staff(admin), { number, body: "Probably the timer bug from last week.", internal: true });
    expect((await getMyFeedback(author, number))?.status).toBe("new");
    const visible = await addTeamReply(staff(admin), { number, body: "Thanks! Which quiz was it?" });
    expect(visible.status).toBe("acknowledged");
    const agent = await addTeamReply(AGENT_ACTOR, { number, body: "I reproduced it on a phone-sized screen and I'm fixing it now.", status: "in_progress" });
    expect(agent.status).toBe("in_progress");
    await setReplyHidden(admin, { replyId: agent.id, hidden: true });

    const mine = await getMyFeedback(author, number);
    expect(mine?.replies.map((reply) => reply.body)).toEqual(["Thanks! Which quiz was it?"]);
    expect(mine?.status).toBe("in_progress");
    const full = await getFeedbackForStaff(admin, number);
    expect(full?.replies.map((reply) => [reply.authorKind, reply.internal, reply.hidden])).toEqual([
      ["staff", true, false], ["staff", false, false], ["agent", false, true],
    ]);
    expect(full?.replies[2].author).toBeNull();

    const replies = await notificationsFor(author.id, "feedback_reply");
    expect(replies.map((row) => row.title)).toEqual(["The club team replied to your feedback", "The AI dev assistant replied to your feedback"]);
    const [entry] = await t.db.select().from(auditLog).where(eq(auditLog.action, "feedback.reply_hidden"));
    expect(entry).toMatchObject({ actorId: admin.id, targetId: agent.id });
  });

  it("tracks which conversations need a reply", async () => {
    const author = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const { number } = await submit(author);
    expect(await getInboxCounts(admin)).toMatchObject({ open: 1, new: 1, "needs-reply": 1 });

    const agent = await addTeamReply(AGENT_ACTOR, { number, body: "Thanks — which device were you on?" });
    expect(await getInboxCounts(admin)).toMatchObject({ new: 0, "needs-reply": 0 });

    await addMemberReply(author, { number, body: "My school Chromebook." });
    expect(await getInboxCounts(admin)).toMatchObject({ "needs-reply": 1 });
    expect(await notificationsFor(admin.id, "feedback_followup")).toHaveLength(1);

    await setReplyHidden(admin, { replyId: agent.id, hidden: true });
    const [item] = await t.db.select().from(feedbackItems).where(eq(feedbackItems.number, number));
    expect(item.teamReplyAt).toBeNull();
    await setReplyHidden(admin, { replyId: agent.id, hidden: false });

    await setFeedbackStatus(staff(admin), { number, status: "done", note: "Fixed in today's update." });
    expect(await getInboxCounts(admin)).toMatchObject({ open: 0, "needs-reply": 0, done: 1 });
    const [status] = await notificationsFor(author.id, "feedback_status");
    expect(status.title).toBe("Your feedback is marked Done — thank you!");
    expect((await listFeedbackInbox(admin, { view: "done" })).items.map((row) => row.number)).toEqual([number]);
  });

  it("checks who may send, follow up and manage", async () => {
    const author = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const guest = await createTestUser(t.db, { role: "guest" });
    const { number } = await submit(author);

    expect((await submit(guest)).number).toBeGreaterThan(number);
    await expect(submit(await createTestUser(t.db, { consentStatus: "pending" }))).rejects.toThrow("parent");
    await expect(submit(await createTestUser(t.db, { banned: true }))).rejects.toThrow("can't send feedback");
    await expect(submit(await createTestUser(t.db, { mustChangePassword: true }))).rejects.toThrow("sign in again");
    await expect(addMemberReply(await createTestUser(t.db), { number, body: "Me too!" })).rejects.toThrow("isn't available");
    await expect(setFeedbackStatus(staff(leader), { number, status: "planned" })).rejects.toThrow("Only the club advisor");
    await expect(addTeamReply(staff(leader), { number, body: "On it" })).rejects.toThrow("Only the club advisor");
    await expect(addTeamReply(staff(admin), { number, body: "Note", internal: true, status: "planned" })).rejects.toThrow("internal note");
    await expect(setFeedbackStatus(staff(admin), { number, status: "new" })).rejects.toThrow("already");
    await expect(submit(author, { body: "short" })).rejects.toThrow("at least 10");

    // A revoked admin role takes effect immediately, even with an old session object.
    await t.db.update(user).set({ role: "member" }).where(eq(user.id, admin.id));
    await expect(addTeamReply(staff(admin), { number, body: "Still here?" })).rejects.toThrow("Only the club advisor");
  });

  it("publishes updates and tells linked authors exactly once", async () => {
    const first = await createTestUser(t.db);
    const second = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const a = await submit(first, { kind: "idea", body: "Please add a streak calendar to the daily challenge." });
    const b = await submit(second, { kind: "idea", body: "A calendar of finished challenges would be fun." });

    await expect(saveUpdate(AGENT_ACTOR, { title: "Streak calendar", body: "You can now see your week.", kind: "new", items: [999] }))
      .rejects.toThrow("#999 wasn't found");
    const draft = await saveUpdate(AGENT_ACTOR, { title: "Streak calendar", body: "You can now see which days you finished.", kind: "new", items: [a.number, b.number] });
    expect(draft.status).toBe("draft");
    expect((await listPublishedUpdates(first)).updates).toHaveLength(0);
    await expect(saveUpdate(AGENT_ACTOR, { id: draft.id, title: "Edited", body: "Edited by the assistant.", kind: "new" }))
      .rejects.toThrow("only create drafts");

    expect((await publishUpdate(admin, draft.id)).notified).toBe(2);
    const [post] = (await listPublishedUpdates(first)).updates;
    expect(post).toMatchObject({ id: draft.id, linkedCount: 2, mine: [a.number], authorKind: "agent" });
    expect((await listPublishedUpdates(admin)).updates[0].mine).toEqual([]);
    expect((await getMyFeedback(first, a.number))?.updates.map((update) => update.id)).toEqual([draft.id]);

    await unpublishUpdate(admin, draft.id);
    expect((await listPublishedUpdates(first)).updates).toHaveLength(0);
    expect((await publishUpdate(admin, draft.id)).notified).toBe(0);
    expect(await notificationsFor(first.id, "feedback_update")).toHaveLength(1);
    expect(await notificationsFor(second.id, "feedback_update")).toHaveLength(1);

    // Linking a new item to a live post tells only the new author.
    const c = await submit(first, { kind: "idea", body: "Could it also show weekends in another color?" });
    await saveUpdate(staff(admin), { id: draft.id, title: "Streak calendar", body: "You can now see which days you finished.", kind: "new", items: [a.number, c.number] });
    expect(await notificationsFor(first.id, "feedback_update")).toHaveLength(2);
    expect(await notificationsFor(second.id, "feedback_update")).toHaveLength(1);
    expect((await listPublishedUpdates(second)).updates[0]).toMatchObject({ linkedCount: 2, mine: [] });
  });

  it("deletes a conversation completely and audits it without its text", async () => {
    const author = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const { number } = await submit(author);
    await addTeamReply(AGENT_ACTOR, { number, body: "Looking into it." });
    await deleteFeedback(admin, number);
    expect(await t.db.select().from(feedbackItems)).toHaveLength(0);
    expect(await t.db.select().from(feedbackReplies)).toHaveLength(0);
    const [entry] = await t.db.select().from(auditLog).where(and(eq(auditLog.action, "feedback.deleted"), eq(auditLog.actorId, admin.id)));
    expect(entry.meta).toEqual({ number, kind: "bug" });
  });

  it("removes a member's feedback when the account is deleted", async () => {
    const author = await createTestUser(t.db);
    const { number } = await submit(author);
    await addMemberReply(author, { number, body: "One more detail about the freeze." });
    await t.db.delete(user).where(eq(user.id, author.id));
    expect(await t.db.select().from(feedbackItems)).toHaveLength(0);
    expect(await t.db.select().from(feedbackReplies)).toHaveLength(0);
  });
});
