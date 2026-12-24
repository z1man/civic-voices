import "server-only";
import { and, eq, gt, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { audit } from "@/lib/audit";
import type { AccountChange, AccountHook } from "@/lib/auth/account-hooks";
import { can } from "@/lib/auth/permissions";
import { notify } from "@/lib/notifications";
import { truncate } from "@/lib/text";
import { canManageAudience, reloadAccount } from "./access";
import { ANNOUNCEMENT_AUDIENCES } from "./constants";
import { announcementsPosts as posts } from "./schema";

/**
 * A scheduled announcement goes out on the word of the person who scheduled it (`edited_by`). Once that person may no
 * longer publish it, it goes back to Drafts, and the advisor who made the change gets one notice. Live posts stay.
 */

const notLiveYet = (now: Date) => and(eq(posts.status, "published"), gt(posts.publishAt, now))!;

async function backToDrafts({ actorId, now }: AccountChange, name: string, which: SQL): Promise<void> {
  await db.transaction(async (tx) => {
    const moved = await tx
      .update(posts)
      .set({ status: "draft", editedBy: actorId, version: sql`${posts.version} + 1`, updatedAt: now })
      .where(and(which, notLiveYet(now)))
      .returning({ id: posts.id, title: posts.title, audience: posts.audience });
    if (moved.length === 0) return;
    for (const post of moved) {
      await audit(
        actorId,
        "announcement.unscheduled",
        { targetType: "announcement", targetId: post.id, meta: { title: post.title, audience: post.audience, reason: "account" } },
        { db: tx },
      );
    }
    const text =
      moved.length === 1
        ? {
            title: "A scheduled announcement is a draft again",
            body: `“${truncate(moved[0].title, 80)}” won't go out by itself, because ${name} scheduled it. Check it, then schedule it again or delete it.`,
          }
        : {
            title: `${moved.length} scheduled announcements are drafts again`,
            body: `They won't go out by themselves, because ${name} scheduled them. Check them, then schedule them again or delete them.`,
          };
    await notify(actorId, { type: "announcement_unscheduled", ...text, href: "/admin/announcements?view=drafts", emoji: "megaphone" }, { db: tx });
  });
}

export const accountHook: AccountHook = {
  module: "announcements",

  /**
   * The rule for writing: posting permission (it goes when a parent's permission is withdrawn) and the right to manage
   * that audience. So an advisor who becomes a student leader only loses public posts.
   */
  async changed(change) {
    const account = await reloadAccount(change.userId);
    const lost = ANNOUNCEMENT_AUDIENCES.filter((audience) => !can(account, "content.post") || !canManageAudience(account, audience));
    if (!account || lost.length === 0) return;
    await backToDrafts(change, account.displayName, and(eq(posts.editedBy, change.userId), inArray(posts.audience, lost))!);
  },

  async deleting(change) {
    const [account, scheduled] = await Promise.all([
      reloadAccount(change.userId),
      db.select({ id: posts.id }).from(posts).where(and(eq(posts.editedBy, change.userId), notLiveYet(change.now))),
    ]);
    if (!account || scheduled.length === 0) return undefined;
    const ids = scheduled.map((post) => post.id);
    // Deleting the account clears `edited_by`. A post someone else schedules in the meantime carries their name, and stays.
    return () => backToDrafts(change, account.displayName, and(inArray(posts.id, ids), isNull(posts.editedBy))!);
  },
};
