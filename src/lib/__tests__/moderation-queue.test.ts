import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, notifications, reports } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { createReport } from "@/lib/moderation";
import { countOpenReports, countQueue, listQueue, listReports, resolveReport, setContentStatus } from "@/lib/moderation/queue";
import type { ContentStatus, ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";

const t = setupTestDb();

/** In-memory ModerationSource standing in for a module (e.g. the forum). */
function fakeSource(items: ModerationItem[]): ModerationSource {
  return {
    type: "test_post",
    label: "Test posts",
    async listPending(limit = 50) {
      return items.filter((i) => i.status === "pending").slice(0, limit);
    },
    async countPending() {
      return items.filter((i) => i.status === "pending").length;
    },
    async getItem(id) {
      return items.find((i) => i.id === id) ?? null;
    },
    async setStatus(id, status: ContentStatus) {
      const item = items.find((i) => i.id === id);
      if (item) item.status = status;
    },
  };
}

function item(id: string, authorId: string, status: ContentStatus, minutesAgo: number): ModerationItem {
  return {
    id,
    type: "test_post",
    title: `Post ${id}`,
    excerpt: "…",
    authorId,
    authorName: "Author",
    createdAt: new Date(Date.now() - minutesAgo * 60_000),
    status,
    href: `/test/${id}`,
  };
}

describe("moderation queue", () => {
  it("lists pending items oldest first and counts them (moderators only)", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const sources = [fakeSource([item("a", member.id, "pending", 5), item("b", member.id, "published", 9), item("c", member.id, "pending", 20)])];
    expect((await listQueue(leader, { sources })).map((i) => i.id)).toEqual(["c", "a"]);
    expect(await countQueue(leader, { sources })).toEqual({ total: 2, bySource: [{ type: "test_post", label: "Test posts", count: 2 }] });
    await expect(listQueue(member, { sources })).rejects.toBeInstanceOf(UserFacingError);
  });

  it("approves an item, audits it and tells the author", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const author = await createTestUser(t.db);
    const sources = [fakeSource([item("a", author.id, "pending", 5)])];
    const updated = await setContentStatus(leader, "test_post", "a", "published", "Looks great", { sources });
    expect(updated?.status).toBe("published");
    const [entry] = await t.db.select().from(auditLog).where(eq(auditLog.targetId, "a"));
    expect(entry).toMatchObject({ actorId: leader.id, action: "content.status_changed", meta: { from: "pending", to: "published", note: "Looks great" } });
    const [note] = await t.db.select().from(notifications).where(eq(notifications.userId, author.id));
    expect(note).toMatchObject({ type: "moderation", href: "/test/a" });
  });

  it("resolves a report by hiding the item and closes the other open reports on it", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const author = await createTestUser(t.db);
    const r1 = await createTestUser(t.db);
    const r2 = await createTestUser(t.db);
    const sources = [fakeSource([item("a", author.id, "published", 5)])];
    const first = await createReport({ reporterId: r1.id, targetType: "test_post", targetId: "a", reason: "unkind" });
    await createReport({ reporterId: r2.id, targetType: "test_post", targetId: "a", reason: "personal-info" });

    const open = await listReports(admin, {}, { sources });
    expect(open).toHaveLength(2);
    expect(open[0]).toMatchObject({ sourceLabel: "Test posts", openReportsForItem: 2, item: { id: "a", status: "published" } });

    await resolveReport(admin, first.id, { outcome: "resolved", contentStatus: "hidden", note: "Removed" }, { sources });
    expect((await sources[0].getItem("a"))?.status).toBe("hidden");
    const rows = await t.db.select().from(reports);
    expect(rows.every((r) => r.status === "resolved" && r.resolvedBy === admin.id)).toBe(true);
    expect(await listReports(admin, {}, { sources })).toHaveLength(0);
  });
});

describe("student leaders never moderate themselves", () => {
  it("keeps a leader's own pending items out of their queue and counts (the advisor sees them)", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const sources = [fakeSource([item("mine", leader.id, "pending", 30), item("theirs", member.id, "pending", 10)])];

    expect((await listQueue(leader, { sources })).map((i) => i.id)).toEqual(["theirs"]);
    expect((await countQueue(leader, { sources })).total).toBe(1);
    expect((await listQueue(admin, { sources })).map((i) => i.id)).toEqual(["mine", "theirs"]);
    expect((await countQueue(admin, { sources })).total).toBe(2);
  });

  it("won't let a leader approve, hide or reject their own post", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const sources = [fakeSource([item("mine", leader.id, "pending", 5)])];

    for (const status of ["published", "hidden", "rejected"] as const) {
      await expect(setContentStatus(leader, "test_post", "mine", status, undefined, { sources })).rejects.toThrow(UserFacingError);
    }
    expect((await sources[0].getItem("mine"))?.status).toBe("pending");
    expect(await t.db.select().from(auditLog)).toHaveLength(0);

    expect((await setContentStatus(admin, "test_post", "mine", "published", undefined, { sources }))?.status).toBe("published");
  });

  it("routes reports about a leader or their posts to the advisor and hides reporters from leaders", async () => {
    const admin = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const reporter = await createTestUser(t.db);
    const sources = [fakeSource([item("mine", leader.id, "published", 30), item("theirs", member.id, "published", 20)])];
    const report = (targetType: string, targetId: string) => createReport({ reporterId: reporter.id, targetType, targetId, reason: "unkind" });
    const aboutLeader = await report("user", leader.id);
    const aboutLeadersPost = await report("test_post", "mine");
    const aboutDeletedPost = await report("test_post", "gone"); // author unknown → advisor only
    const aboutMember = await report("user", member.id);
    const aboutMembersPost = await report("test_post", "theirs");

    const leaderView = await listReports(leader, { status: "all" }, { sources });
    expect(leaderView.map((r) => r.id).sort()).toEqual([aboutMember.id, aboutMembersPost.id].sort());
    expect(leaderView.every((r) => r.reporter === null)).toBe(true);
    expect(await countOpenReports(leader, { sources })).toBe(2);

    for (const { id } of [aboutLeader, aboutLeadersPost, aboutDeletedPost]) {
      await expect(resolveReport(leader, id, { outcome: "dismissed" }, { sources })).rejects.toThrow(UserFacingError);
    }
    await expect(resolveReport(leader, aboutLeadersPost.id, { outcome: "resolved", contentStatus: "published" }, { sources })).rejects.toThrow(
      UserFacingError,
    );
    expect(await t.db.select().from(reports).where(eq(reports.status, "open"))).toHaveLength(5);
    await resolveReport(leader, aboutMembersPost.id, { outcome: "resolved", contentStatus: "hidden" }, { sources });
    expect((await sources[0].getItem("theirs"))?.status).toBe("hidden");

    const adminView = await listReports(admin, {}, { sources });
    expect(adminView.map((r) => r.id).sort()).toEqual([aboutLeader.id, aboutLeadersPost.id, aboutDeletedPost.id, aboutMember.id].sort());
    expect(adminView.every((r) => r.reporter?.id === reporter.id)).toBe(true);
    expect(await countOpenReports(admin, { sources })).toBe(4);
    await resolveReport(admin, aboutLeadersPost.id, { outcome: "resolved", contentStatus: "hidden" }, { sources });
    expect((await sources[0].getItem("mine"))?.status).toBe("hidden");
  });
});
