import "server-only";
import { and, eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost, screenContent } from "@/lib/moderation";
import { statusAfterEdit, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion, contentVersion } from "@/lib/moderation/version";
import { requireAccount, requireEventStaff, requireParticipant } from "./access";
import { EVENT_IDEA_TYPE, EVENT_LIMITS, type IdeaOutcome } from "./constants";
import { assertCleanText, sendNotice, validated, type Opts } from "./internal";
import { eventsEvents, eventsIdeas, eventsIdeaVotes } from "./schema";
import { ideaHref } from "./service";
import { createIdeaSchema, ideaOutcomeSchema, ideaRefSchema, updateIdeaSchema, voteSchema } from "./validation";

/**
 * The idea board. Ideas are user-generated content: screened on every save, waiting for approval when the filter
 * or the pre-moderation setting says so, reportable, and hidden through the shared moderation queue. The team's
 * answer (planned, not this time) is separate from moderation.
 */

type Viewer = Pick<SessionUser, "id">;
export type IdeaRow = typeof eventsIdeas.$inferSelect;

const IDEA_GONE = "That idea isn't available anymore.";

async function lockIdea(tx: Database, ideaId: string): Promise<IdeaRow> {
  const [idea] = await tx.select().from(eventsIdeas).where(eq(eventsIdeas.id, ideaId)).for("update");
  if (!idea) throw new UserFacingError(IDEA_GONE);
  return idea;
}

const screened = (title: string, details: string) => `${title}\n${details}`;

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export async function createIdea(viewer: Viewer, input: unknown): Promise<{ id: string; status: ContentStatus }> {
  const data = validated(createIdeaSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const { status, flags } = await screenContent(actor, screened(data.title, data.details), { db: tx });
    const [idea] = await tx
      .insert(eventsIdeas)
      .values({ authorId: actor.id, title: data.title, details: data.details, status, flags })
      .returning({ id: eventsIdeas.id, status: eventsIdeas.status });
    return idea;
  });
}

/**
 * Authors can edit until the team has answered. An idea that isn't on the board (waiting, hidden or not approved) waits for
 * a moderator after every edit, however often it's edited.
 */
export async function updateIdea(viewer: Viewer, input: unknown): Promise<{ id: string; status: ContentStatus }> {
  const data = validated(updateIdeaSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    assertCanPost(actor);
    const idea = await lockIdea(tx, data.ideaId);
    if (idea.authorId !== actor.id) throw new UserFacingError(IDEA_GONE);
    if (idea.outcome !== "open") throw new UserFacingError("The team already answered this idea, so it can't be edited. You can suggest a new one.");
    if (idea.title === data.title && idea.details === data.details) return { id: idea.id, status: idea.status };
    const screening = await screenContent(actor, screened(data.title, data.details), { db: tx });
    const status = statusAfterEdit(idea.status, screening.status);
    const now = new Date();
    await tx
      .update(eventsIdeas)
      .set({ title: data.title, details: data.details, status, flags: screening.flags, editedAt: now, updatedAt: now })
      .where(eq(eventsIdeas.id, idea.id));
    return { id: idea.id, status };
  });
}

/** Authors can always take their own idea back (its votes go with it; an event made from it stays). */
export async function deleteIdea(viewer: Viewer, input: unknown): Promise<void> {
  const { ideaId } = validated(ideaRefSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const idea = await lockIdea(tx, ideaId);
    if (idea.authorId !== actor.id) throw new UserFacingError(IDEA_GONE);
    await tx.delete(eventsIdeas).where(eq(eventsIdeas.id, idea.id));
    await audit(actor.id, "event.idea_deleted", { targetType: EVENT_IDEA_TYPE, targetId: idea.id, meta: { status: idea.status } }, { db: tx });
  });
}

/** Vote for an idea, or take the vote back (idempotent). Only approved, open ideas by someone else. */
export async function voteForIdea(viewer: Viewer, input: unknown): Promise<{ voted: boolean; votes: number }> {
  const data = validated(voteSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireParticipant(viewer, tx);
    const idea = await lockIdea(tx, data.ideaId);
    if (idea.status !== "published") throw new UserFacingError(IDEA_GONE);
    if (idea.authorId === actor.id) throw new UserFacingError("This one is your idea, so your support is already clear.");
    if (idea.outcome !== "open") throw new UserFacingError("The team already answered this idea, so voting is closed.");
    if (data.voted) {
      await tx
        .insert(eventsIdeaVotes)
        .values({ ideaId: idea.id, userId: actor.id })
        .onConflictDoNothing({ target: [eventsIdeaVotes.ideaId, eventsIdeaVotes.userId] });
    } else {
      await tx.delete(eventsIdeaVotes).where(and(eq(eventsIdeaVotes.ideaId, idea.id), eq(eventsIdeaVotes.userId, actor.id)));
    }
    const votes = await tx.$count(eventsIdeaVotes, eq(eventsIdeaVotes.ideaId, idea.id));
    return { voted: data.voted, votes };
  });
}

// ---------------------------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------------------------

/** Lock an approved idea that isn't planned yet (used while creating an event from it). */
export async function lockPlannableIdea(tx: Database, ideaId: string): Promise<IdeaRow> {
  const idea = await lockIdea(tx, ideaId);
  if (idea.status !== "published") throw new UserFacingError("Approve this idea before you plan it.");
  if (idea.outcome === "planned") throw new UserFacingError("This idea already has an event.");
  return idea;
}

/** Link an idea to the event it became and tell its author. */
export async function markIdeaPlanned(tx: Database, idea: IdeaRow, eventId: string, actorId: string, now: Date): Promise<void> {
  await tx
    .update(eventsIdeas)
    .set({ outcome: "planned", eventId, staffNote: null, decidedBy: actorId, decidedAt: now, updatedAt: now })
    .where(eq(eventsIdeas.id, idea.id));
  if (idea.authorId === actorId) return;
  await sendNotice(tx, [idea.authorId], {
    type: "event_idea",
    title: `Your idea is being planned: ${idea.title}`,
    body: "Club leaders are working on it. You'll hear from us when sign-ups open.",
    href: ideaHref(idea.id),
    emoji: "light-bulb",
  });
}

/** Answer "not this time" with a note members can read, or open the idea for votes again. */
export async function setIdeaOutcome(viewer: Viewer, input: unknown, opts: Opts = {}): Promise<{ id: string; outcome: IdeaOutcome }> {
  const data = validated(ideaOutcomeSchema, input);
  if (data.outcome === "declined" && data.note.length < EVENT_LIMITS.ideaNoteMin) {
    throw new UserFacingError("Add a short, kind reason. Members can read it.");
  }
  assertCleanText("note", data.note);
  return db.transaction(async (tx) => {
    const actor = await requireEventStaff(viewer, tx, { writesText: data.outcome === "declined" });
    const idea = await lockIdea(tx, data.ideaId);
    const now = opts.now ?? new Date();
    if (idea.outcome === data.outcome) return { id: idea.id, outcome: idea.outcome };
    if (idea.outcome === "planned" && idea.eventId) {
      const [event] = await tx.select({ status: eventsEvents.status }).from(eventsEvents).where(eq(eventsEvents.id, idea.eventId)).limit(1);
      if (event && event.status !== "cancelled") throw new UserFacingError("This idea has an event. Cancel the event, or delete its draft, first.");
    }
    if (data.outcome === "declined" && idea.status !== "published") throw new UserFacingError("This idea is still waiting for approval.");
    const declined = data.outcome === "declined";
    await tx
      .update(eventsIdeas)
      .set({
        outcome: data.outcome,
        eventId: null,
        staffNote: declined ? data.note : null,
        decidedBy: declined ? actor.id : null,
        decidedAt: declined ? now : null,
        updatedAt: now,
      })
      .where(eq(eventsIdeas.id, idea.id));
    if (declined && idea.authorId !== actor.id) {
      await sendNotice(tx, [idea.authorId], {
        type: "event_idea",
        title: `About your idea: ${idea.title}`,
        body: data.note,
        href: ideaHref(idea.id),
        emoji: "light-bulb",
      });
    }
    await audit(
      actor.id,
      declined ? "event.idea_declined" : "event.idea_reopened",
      { targetType: EVENT_IDEA_TYPE, targetId: idea.id, meta: { title: idea.title, ...(declined ? { note: data.note } : {}) } },
      { db: tx },
    );
    return { id: idea.id, outcome: data.outcome };
  });
}

/**
 * `ModerationSource.setStatus`: called by the shared queue, which audits and tells the author. Checks again, with the
 * idea locked, that student leaders never moderate their own and that an approval is for the text the moderator read.
 */
export async function moderateIdea(ideaId: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  await db.transaction(async (tx) => {
    const actor = await requireAccount({ id: actorId }, tx);
    if (!can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
    const idea = await lockIdea(tx, ideaId);
    if (idea.authorId === actor.id && actor.role !== "admin") {
      throw new UserFacingError("You can't moderate your own ideas. The advisor will review them.");
    }
    assertSameVersion(expectedVersion, contentVersion(idea.title, idea.details));
    await tx.update(eventsIdeas).set({ status, updatedAt: new Date() }).where(eq(eventsIdeas.id, idea.id));
  });
}
