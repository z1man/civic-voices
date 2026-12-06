import "server-only";
import { and, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { checkText } from "@/lib/moderation";
import { notify, notifyRoles } from "@/lib/notifications";
import { requireFeedbackAuthor, requireFeedbackManager } from "./access";
import { AGENT_LABEL, FEEDBACK_KIND_META, FEEDBACK_STATUS_META, type FeedbackStatus } from "./constants";
import { feedbackItems, feedbackReplies, feedbackUpdateItems, feedbackUpdates } from "./schema";
import { buildContext, deriveTitle, sanitizePagePath, truncateWords } from "./service";
import {
  createFeedbackSchema, feedbackNumberSchema, memberReplySchema, replyIdSchema, statusChangeSchema,
  teamReplySchema, updateIdSchema, updateInputSchema,
} from "./validation";

/** Who is acting for the club team: a signed-in admin, or the token-authenticated AI dev assistant. */
export type TeamActor = { kind: "staff"; user: Pick<SessionUser, "id"> } | { kind: "agent" };

export const AGENT_ACTOR: TeamActor = { kind: "agent" };

const unavailable = () => new UserFacingError("That feedback isn't available.");

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockItem(database: Database, number: number) {
  const [item] = await database.select().from(feedbackItems).where(eq(feedbackItems.number, number)).for("update");
  return item ?? null;
}

async function teamMember(actor: TeamActor, database: Database): Promise<SessionUser | null> {
  return actor.kind === "staff" ? requireFeedbackManager(actor.user, database) : null;
}

/** Recompute the activity timestamps from what is still visible (after hiding/unhiding a reply). */
async function refreshItemActivity(database: Database, itemId: string): Promise<void> {
  await database.execute(sql`
    update "feedback_items" i set
      member_activity_at = greatest(i.created_at, coalesce((select max(r.created_at) from "feedback_replies" r
        where r.item_id = i.id and r.author_kind = 'member' and r.hidden_at is null), i.created_at)),
      team_reply_at = (select max(r.created_at) from "feedback_replies" r
        where r.item_id = i.id and r.author_kind in ('staff', 'agent') and r.internal = false and r.hidden_at is null),
      last_activity_at = greatest(i.created_at, coalesce((select max(r.created_at) from "feedback_replies" r
        where r.item_id = i.id and r.internal = false and r.hidden_at is null), i.created_at)),
      updated_at = now()
    where i.id = ${itemId}`);
}

const STATUS_EMOJI: Record<FeedbackStatus, string> = {
  new: "thought-balloon",
  acknowledged: "check-mark",
  planned: "clipboard",
  in_progress: "rocket",
  done: "party-popper",
  declined: "speech-balloon",
};

function statusNotice(status: FeedbackStatus) {
  return status === "done"
    ? "Your feedback is marked Done — thank you!"
    : `Your feedback is now "${FEEDBACK_STATUS_META[status].label}"`;
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export async function createFeedback(
  viewer: Pick<SessionUser, "id">,
  input: unknown,
  server: { userAgent?: string | null; appVersion?: string | null } = {},
): Promise<{ id: string; number: number }> {
  const data = validated(createFeedbackSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireFeedbackAuthor(viewer, tx);
    const title = deriveTitle(data.title, data.body);
    const details = data.includeContext ? { viewport: data.viewport, theme: data.theme, reducedMotion: data.reducedMotion } : null;
    const [item] = await tx
      .insert(feedbackItems)
      .values({
        authorId: actor.id,
        kind: data.kind,
        title,
        body: data.body,
        pagePath: data.includeContext ? sanitizePagePath(data.pagePath) : null,
        context: buildContext(details, server),
        flags: checkText(`${title}\n${data.body}`).flags,
      })
      .returning({ id: feedbackItems.id, number: feedbackItems.number });
    const kind = FEEDBACK_KIND_META[data.kind];
    await notifyRoles(rolesWith("feedback.manage"), {
      type: "feedback_new",
      title: `New feedback #${item.number} · ${kind.short}`,
      body: truncateWords(title, 140),
      href: `/admin/feedback/${item.number}`,
      emoji: kind.emoji,
    }, { db: tx, exceptUserId: actor.id });
    return item;
  });
}

/** A follow-up message from the item's author. */
export async function addMemberReply(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; number: number }> {
  const data = validated(memberReplySchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireFeedbackAuthor(viewer, tx);
    const item = await lockItem(tx, data.number);
    if (!item || item.authorId !== actor.id) throw unavailable();
    const [reply] = await tx
      .insert(feedbackReplies)
      .values({ itemId: item.id, authorId: actor.id, authorKind: "member", body: data.body, flags: checkText(data.body).flags })
      .returning({ id: feedbackReplies.id });
    await tx
      .update(feedbackItems)
      .set({ memberActivityAt: sql`now()`, lastActivityAt: sql`now()`, updatedAt: sql`now()` })
      .where(eq(feedbackItems.id, item.id));
    await notifyRoles(rolesWith("feedback.manage"), {
      type: "feedback_followup",
      title: `New follow-up on feedback #${item.number}`,
      body: truncateWords(item.title, 140),
      href: `/admin/feedback/${item.number}`,
      emoji: "speech-balloon",
    }, { db: tx, exceptUserId: actor.id });
    return { id: reply.id, number: item.number };
  });
}

// ---------------------------------------------------------------------------------------------
// Club team: admins and the AI dev assistant
// ---------------------------------------------------------------------------------------------

/**
 * A reply (or a team-only note when `internal`). The first public reply to a "new" item marks it
 * "Seen"; `status` changes it in the same step (not allowed for internal notes).
 */
export async function addTeamReply(
  actor: TeamActor,
  input: unknown,
): Promise<{ id: string; number: number; status: FeedbackStatus }> {
  const data = validated(teamReplySchema, input);
  if (data.internal && data.status) throw new UserFacingError("Change the status with a visible reply, not an internal note.");
  return db.transaction(async (tx) => {
    const staff = await teamMember(actor, tx);
    const item = await lockItem(tx, data.number);
    if (!item) throw unavailable();
    let statusTo: FeedbackStatus | null = data.status && data.status !== item.status ? data.status : null;
    if (!statusTo && !data.internal && item.status === "new") statusTo = "acknowledged";
    const [reply] = await tx
      .insert(feedbackReplies)
      .values({
        itemId: item.id,
        authorId: staff?.id ?? null,
        authorKind: actor.kind,
        body: data.body,
        internal: data.internal,
        statusTo,
        flags: checkText(data.body).flags,
      })
      .returning({ id: feedbackReplies.id });
    if (!data.internal) {
      await tx
        .update(feedbackItems)
        .set({ teamReplyAt: sql`now()`, lastActivityAt: sql`now()`, updatedAt: sql`now()`, ...(statusTo ? { status: statusTo } : {}) })
        .where(eq(feedbackItems.id, item.id));
      if (item.authorId !== staff?.id) {
        await notify(item.authorId, {
          type: "feedback_reply",
          title: actor.kind === "agent" ? `The ${AGENT_LABEL} replied to your feedback` : "The club team replied to your feedback",
          body: truncateWords(item.title, 140),
          href: `/feedback/${item.number}`,
          emoji: "speech-balloon",
        }, { db: tx });
      }
    }
    await audit(staff?.id ?? null, data.internal ? "feedback.note_added" : "feedback.replied", {
      targetType: "feedback_item",
      targetId: item.id,
      meta: { number: item.number, by: actor.kind, ...(statusTo ? { status: statusTo } : {}) },
    }, { db: tx });
    return { id: reply.id, number: item.number, status: statusTo ?? item.status };
  });
}

/** Change the status, optionally with a visible note to the author. */
export async function setFeedbackStatus(
  actor: TeamActor,
  input: unknown,
): Promise<{ number: number; status: FeedbackStatus }> {
  const data = validated(statusChangeSchema, input);
  return db.transaction(async (tx) => {
    const staff = await teamMember(actor, tx);
    const item = await lockItem(tx, data.number);
    if (!item) throw unavailable();
    const changed = data.status !== item.status;
    if (!changed && !data.note) throw new UserFacingError(`It's already "${FEEDBACK_STATUS_META[data.status].label}".`);
    await tx.insert(feedbackReplies).values({
      itemId: item.id,
      authorId: staff?.id ?? null,
      authorKind: actor.kind,
      body: data.note,
      statusTo: changed ? data.status : null,
      flags: data.note ? checkText(data.note).flags : [],
    });
    await tx
      .update(feedbackItems)
      .set({ status: data.status, teamReplyAt: sql`now()`, lastActivityAt: sql`now()`, updatedAt: sql`now()` })
      .where(eq(feedbackItems.id, item.id));
    if (item.authorId !== staff?.id) {
      await notify(item.authorId, {
        type: changed ? "feedback_status" : "feedback_reply",
        title: changed ? statusNotice(data.status) : "The club team replied to your feedback",
        body: truncateWords(data.note || item.title, 140),
        href: `/feedback/${item.number}`,
        emoji: STATUS_EMOJI[data.status],
      }, { db: tx });
    }
    await audit(staff?.id ?? null, "feedback.status_changed", {
      targetType: "feedback_item",
      targetId: item.id,
      meta: { number: item.number, by: actor.kind, from: item.status, to: data.status },
    }, { db: tx });
    return { number: item.number, status: data.status };
  });
}

/** Hide or restore any reply (e.g. an AI reply that missed the mark). Admins only. */
export async function setReplyHidden(viewer: Pick<SessionUser, "id">, input: { replyId: string; hidden: boolean }): Promise<{ number: number }> {
  const replyId = validated(replyIdSchema, input.replyId);
  return db.transaction(async (tx) => {
    const staff = await requireFeedbackManager(viewer, tx);
    const [reply] = await tx
      .select({ id: feedbackReplies.id, itemId: feedbackReplies.itemId, hiddenAt: feedbackReplies.hiddenAt, number: feedbackItems.number })
      .from(feedbackReplies)
      .innerJoin(feedbackItems, eq(feedbackItems.id, feedbackReplies.itemId))
      .where(eq(feedbackReplies.id, replyId))
      .for("update", { of: feedbackReplies });
    if (!reply) throw new UserFacingError("That reply isn't available.");
    if (!!reply.hiddenAt === input.hidden) return { number: reply.number };
    await tx
      .update(feedbackReplies)
      .set(input.hidden ? { hiddenAt: sql`now()`, hiddenBy: staff.id } : { hiddenAt: null, hiddenBy: null })
      .where(eq(feedbackReplies.id, reply.id));
    await refreshItemActivity(tx, reply.itemId);
    await audit(staff.id, input.hidden ? "feedback.reply_hidden" : "feedback.reply_restored", {
      targetType: "feedback_reply",
      targetId: reply.id,
      meta: { number: reply.number },
    }, { db: tx });
    return { number: reply.number };
  });
}

/** Permanently delete an item and its conversation (spam, duplicates, family requests). Admins only. */
export async function deleteFeedback(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const number = validated(feedbackNumberSchema, input);
  await db.transaction(async (tx) => {
    const staff = await requireFeedbackManager(viewer, tx);
    const item = await lockItem(tx, number);
    if (!item) throw unavailable();
    await tx.delete(feedbackItems).where(eq(feedbackItems.id, item.id));
    await audit(staff.id, "feedback.deleted", { targetType: "feedback_item", targetId: item.id, meta: { number, kind: item.kind } }, { db: tx });
  });
}

// ---------------------------------------------------------------------------------------------
// Updates ("You said, we did")
// ---------------------------------------------------------------------------------------------

async function notifyLinkedAuthors(database: Database, update: { id: string; title: string }, exceptUserId?: string): Promise<number> {
  const pending = await database
    .select({ itemId: feedbackUpdateItems.itemId, authorId: feedbackItems.authorId })
    .from(feedbackUpdateItems)
    .innerJoin(feedbackItems, eq(feedbackItems.id, feedbackUpdateItems.itemId))
    .where(and(eq(feedbackUpdateItems.updateId, update.id), isNull(feedbackUpdateItems.notifiedAt)));
  if (!pending.length) return 0;
  const authors = [...new Set(pending.map((row) => row.authorId))].filter((id) => id !== exceptUserId);
  for (const authorId of authors) {
    await notify(authorId, {
      type: "feedback_update",
      title: "Something you suggested just shipped!",
      body: truncateWords(update.title, 140),
      href: `/feedback/updates#update-${update.id}`,
      emoji: "sparkles",
    }, { db: database });
  }
  await database
    .update(feedbackUpdateItems)
    .set({ notifiedAt: sql`now()` })
    .where(and(eq(feedbackUpdateItems.updateId, update.id), inArray(feedbackUpdateItems.itemId, pending.map((row) => row.itemId))));
  return authors.length;
}

/**
 * Create a draft update (staff or agent), or edit one (staff only). Linked feedback numbers must
 * exist. Editing a published update tells newly linked authors right away.
 */
export async function saveUpdate(actor: TeamActor, input: unknown): Promise<{ id: string; status: "draft" | "published" }> {
  const data = validated(updateInputSchema, input);
  return db.transaction(async (tx) => {
    const staff = await teamMember(actor, tx);
    const numbers = [...new Set(data.items)];
    const items = numbers.length
      ? await tx.select({ id: feedbackItems.id, number: feedbackItems.number }).from(feedbackItems).where(inArray(feedbackItems.number, numbers))
      : [];
    const missing = numbers.filter((number) => !items.some((item) => item.number === number));
    if (missing.length) throw new UserFacingError(`Feedback ${missing.map((n) => `#${n}`).join(", ")} wasn't found.`);
    const itemIds = items.map((item) => item.id);

    let id: string;
    let status: "draft" | "published" = "draft";
    if (data.id) {
      if (!staff) throw new UserFacingError("The AI dev assistant can only create drafts.");
      const [existing] = await tx.select().from(feedbackUpdates).where(eq(feedbackUpdates.id, data.id)).for("update");
      if (!existing) throw new UserFacingError("That update isn't available.");
      id = existing.id;
      status = existing.status;
      await tx
        .update(feedbackUpdates)
        .set({ title: data.title, body: data.body, kind: data.kind, updatedAt: sql`now()` })
        .where(eq(feedbackUpdates.id, id));
      await tx
        .delete(feedbackUpdateItems)
        .where(and(eq(feedbackUpdateItems.updateId, id), itemIds.length ? notInArray(feedbackUpdateItems.itemId, itemIds) : undefined));
    } else {
      const [created] = await tx
        .insert(feedbackUpdates)
        .values({ title: data.title, body: data.body, kind: data.kind, authorKind: actor.kind, createdBy: staff?.id ?? null })
        .returning({ id: feedbackUpdates.id });
      id = created.id;
    }
    if (itemIds.length) {
      await tx.insert(feedbackUpdateItems).values(itemIds.map((itemId) => ({ updateId: id, itemId }))).onConflictDoNothing();
    }
    if (status === "published") await notifyLinkedAuthors(tx, { id, title: data.title }, staff?.id);
    await audit(staff?.id ?? null, data.id ? "feedback.update_edited" : "feedback.update_drafted", {
      targetType: "feedback_update",
      targetId: id,
      meta: { by: actor.kind, items: numbers },
    }, { db: tx });
    return { id, status };
  });
}

export async function publishUpdate(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; notified: number }> {
  const id = validated(updateIdSchema, input);
  return db.transaction(async (tx) => {
    const staff = await requireFeedbackManager(viewer, tx);
    const [update] = await tx.select().from(feedbackUpdates).where(eq(feedbackUpdates.id, id)).for("update");
    if (!update) throw new UserFacingError("That update isn't available.");
    if (update.status !== "published") {
      await tx
        .update(feedbackUpdates)
        .set({ status: "published", publishedAt: sql`now()`, publishedBy: staff.id, updatedAt: sql`now()` })
        .where(eq(feedbackUpdates.id, id));
    }
    const notified = await notifyLinkedAuthors(tx, update, staff.id);
    await audit(staff.id, "feedback.update_published", { targetType: "feedback_update", targetId: id, meta: { notified } }, { db: tx });
    return { id, notified };
  });
}

export async function unpublishUpdate(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const id = validated(updateIdSchema, input);
  await db.transaction(async (tx) => {
    const staff = await requireFeedbackManager(viewer, tx);
    const [update] = await tx
      .update(feedbackUpdates)
      .set({ status: "draft", publishedAt: null, updatedAt: sql`now()` })
      .where(eq(feedbackUpdates.id, id))
      .returning({ id: feedbackUpdates.id });
    if (!update) throw new UserFacingError("That update isn't available.");
    await audit(staff.id, "feedback.update_unpublished", { targetType: "feedback_update", targetId: id }, { db: tx });
  });
}

export async function deleteUpdate(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const id = validated(updateIdSchema, input);
  await db.transaction(async (tx) => {
    const staff = await requireFeedbackManager(viewer, tx);
    const [deleted] = await tx.delete(feedbackUpdates).where(eq(feedbackUpdates.id, id)).returning({ id: feedbackUpdates.id });
    if (!deleted) throw new UserFacingError("That update isn't available.");
    await audit(staff.id, "feedback.update_deleted", { targetType: "feedback_update", targetId: id }, { db: tx });
  });
}
