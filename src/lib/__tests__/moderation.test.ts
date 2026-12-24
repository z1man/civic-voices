import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { reports } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { createReport, initialStatusFor, screenContent, visibleStatuses } from "@/lib/moderation";
import { statusAfterEdit } from "@/lib/moderation/types";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";

const t = setupTestDb();

describe("initialStatusFor", () => {
  it("publishes leader/admin posts and pre-moderates members by default", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db, { role: "member" });
    expect(await initialStatusFor(leader, "Welcome back, everyone!")).toBe("published");
    expect(await initialStatusFor(member, "Here is my first post.")).toBe("pending");
  });

  it("publishes member posts directly when pre-moderation is off", async () => {
    await setTestSetting(t.db, "premoderation", false);
    const alumni = await createTestUser(t.db, { role: "alumni" });
    expect(await initialStatusFor(alumni, "Hello from college!")).toBe("published");
  });

  it("holds flagged text for review, even from leaders", async () => {
    await setTestSetting(t.db, "premoderation", false);
    const leader = await createTestUser(t.db, { role: "leader" });
    expect(await screenContent(leader, "text me at 425-555-0123")).toEqual({ status: "pending", flags: ["phone"] });
  });

  it("refuses guests and members awaiting parental consent", async () => {
    const guest = await createTestUser(t.db, { role: "guest" });
    const young = await createTestUser(t.db, { ageBand: "under13" });
    expect(young.consentStatus).toBe("pending");
    await expect(initialStatusFor(guest, "hi")).rejects.toBeInstanceOf(UserFacingError);
    await expect(initialStatusFor(young, "hi")).rejects.toThrow(/parent/);
  });
});

describe("statusAfterEdit", () => {
  it("leaves it to a moderator to bring back hidden text, however often its author edits it", () => {
    const edited = statusAfterEdit("hidden", "published");
    expect(edited).toBe("pending");
    expect(statusAfterEdit(edited, "published")).toBe("pending");
    expect(statusAfterEdit("rejected", "published")).toBe("pending");
  });

  it("goes by the screening for new and for published text", () => {
    expect(statusAfterEdit(null, "published")).toBe("published");
    expect(statusAfterEdit("published", "published")).toBe("published");
    expect(statusAfterEdit("published", "pending")).toBe("pending");
  });
});

describe("visibleStatuses", () => {
  it("shows authors their own items, moderators everything, others only published", async () => {
    const author = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    expect(visibleStatuses(author, author.id)).toEqual(["pending", "published", "hidden", "rejected"]);
    expect(visibleStatuses(other, author.id)).toEqual(["published"]);
    expect(visibleStatuses(null, author.id)).toEqual(["published"]);
    expect(visibleStatuses(leader, author.id)).toHaveLength(4);
  });
});

describe("createReport", () => {
  it("stores a report once per reporter and item while it is open", async () => {
    const reporter = await createTestUser(t.db);
    const first = await createReport({ reporterId: reporter.id, targetType: "forum_post", targetId: "p1", reason: "unkind", details: " mean " });
    const again = await createReport({ reporterId: reporter.id, targetType: "forum_post", targetId: "p1", reason: "spam" });
    expect(again).toEqual({ id: first.id, duplicate: true });
    const rows = await t.db.select().from(reports).where(eq(reports.targetId, "p1"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "open", reason: "unkind", details: "mean" });
  });
});
