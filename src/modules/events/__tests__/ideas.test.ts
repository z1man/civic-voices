import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { notifications } from "@/db/schema";
import { setContentStatus } from "@/lib/moderation/queue";
import type { ContentStatus } from "@/lib/moderation/types";
import { clubDateTime } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { EVENT_IDEA_TYPE, type StaffIdeaFilter } from "../constants";
import { createIdea, deleteIdea, setIdeaOutcome, updateIdea, voteForIdea } from "../idea-mutations";
import { moderationSources } from "../moderation";
import { getIdea, listIdeas, listTopIdeas } from "../queries";
import { eventsIdeas, eventsIdeaVotes } from "../schema";
import { cancelEvent, createEvent, deleteDraft, publishEvent } from "../staff-mutations";

const t = setupTestDb();
const NOW = clubDateTime("2027-01-11", "12:00");

const IDEA = { title: "Debate night with parents", details: "Two short debates, with parents as judges." };
const EVENT = {
  title: "Debate night",
  summary: "Two friendly debates and a vote.",
  kind: "workshop",
  emoji: "microphone",
  tone: "coral",
  audience: "members",
  date: "2027-01-23",
  startTime: "18:00",
  endTime: "19:30",
  location: "School library",
};

const people = async () => {
  const [author, member, leader, admin] = await Promise.all([
    createTestUser(t.db),
    createTestUser(t.db),
    createTestUser(t.db, { role: "leader" }),
    createTestUser(t.db, { role: "admin" }),
  ]);
  return { author, member, leader, admin };
};

const board = async (viewer: Parameters<typeof listIdeas>[0], filter: Parameters<typeof listIdeas>[1]["filter"] = "open") =>
  (await listIdeas(viewer, { filter })).ideas;
const notesFor = async (userId: string, type: string) =>
  (await t.db.select().from(notifications).where(eq(notifications.userId, userId))).filter((row) => row.type === type);

describe("moderation", () => {
  it("holds members' ideas for approval; until then only the author and moderators see them", async () => {
    const { author, member, leader } = await people();
    const { id, status } = await createIdea(author, IDEA);
    expect(status).toBe("pending");
    expect(await board(member)).toEqual([]);
    expect(await getIdea(member, id)).toBeNull();
    expect(await board(author)).toMatchObject([{ id, status: "pending", isOwn: true, canModerate: false }]);
    expect(await board(leader)).toMatchObject([{ id, canModerate: true }]);
    await expect(voteForIdea(member, { ideaId: id, voted: true })).rejects.toThrow("isn't available");

    await setContentStatus(leader, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources });
    expect(await board(member)).toMatchObject([{ id, title: IDEA.title }]);
    await setContentStatus(leader, EVENT_IDEA_TYPE, id, "hidden", undefined, { sources: moderationSources });
    expect(await board(member)).toEqual([]);
    expect((await board(author)).map((idea) => idea.status)).toEqual(["hidden"]);
  });

  it("keeps an idea a moderator took down in review, however often it's edited, until someone approves it", async () => {
    const { author, member, leader, admin } = await people();
    await setTestSetting(t.db, "premoderation", false);
    for (const [writer, takenDown] of [[author, "hidden"], [leader, "rejected"]] as const) {
      const { id, status } = await createIdea(writer, IDEA);
      expect(status).toBe("published");
      await setContentStatus(admin, EVENT_IDEA_TYPE, id, takenDown, undefined, { sources: moderationSources });
      expect(await updateIdea(writer, { ideaId: id, ...IDEA, details: "A kinder version." })).toMatchObject({ status: "pending" });
      expect(await updateIdea(writer, { ideaId: id, ...IDEA, details: "And one more change." })).toMatchObject({ status: "pending" });
      expect(await board(member)).toEqual([]);
      await setContentStatus(admin, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources });
      expect(await updateIdea(writer, { ideaId: id, ...IDEA, details: "Fine again." })).toMatchObject({ status: "published" });
      await deleteIdea(writer, { ideaId: id });
    }
  });

  it("flags personal details even from trusted accounts, and never lets leaders approve their own idea", async () => {
    const { leader, admin } = await people();
    const { id, status } = await createIdea(leader, { title: "Picnic at my place", details: "Text me at 425-555-0123" });
    expect(status).toBe("pending");
    expect((await getIdea(leader, id))?.flags).toEqual(["phone"]);
    await expect(setContentStatus(leader, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources })).rejects.toThrow("your own");
    await expect(moderationSources[0].setStatus(id, "published", leader.id)).rejects.toThrow("your own ideas");
    await setContentStatus(admin, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources });
    expect(await moderationSources[0].getItem(id)).toMatchObject({ authorId: leader.id, status: "published" });
    expect(await moderationSources[0].countPending()).toBe(0);
  });

  it("refuses to approve an idea the author changed after the moderator read it", async () => {
    const { author, leader } = await people();
    const { id } = await createIdea(author, IDEA);
    const [read] = await moderationSources[0].listPending();
    expect(read).toMatchObject({ fullText: IDEA.details, version: (await getIdea(leader, id))?.version });
    const approve = (expectedVersion?: string) =>
      setContentStatus(leader, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources, expectedVersion });

    await updateIdea(author, { ideaId: id, ...IDEA, details: "Something nobody has read yet." });
    await expect(approve(read.version)).rejects.toThrow("changed this after you opened it");
    // The edit can also land between the queue's first look and the change itself.
    await expect(moderationSources[0].setStatus(id, "published", leader.id, undefined, read.version)).rejects.toThrow("changed this after you opened it");
    expect((await getIdea(author, id))?.status).toBe("pending");
    await approve((await getIdea(leader, id))?.version ?? "");
    expect((await getIdea(author, id))?.status).toBe("published");
  });

  it("is closed to guests and members waiting for consent", async () => {
    await expect(createIdea(await createTestUser(t.db, { role: "guest" }), IDEA)).rejects.toThrow("can't post");
    await expect(createIdea(await createTestUser(t.db, { ageBand: "under13" }), IDEA)).rejects.toThrow("parent's permission");
  });
});

describe("votes", () => {
  it("count once per person, never your own, and never show who voted", async () => {
    const { author, member, leader } = await people();
    const { id } = await createIdea(leader, IDEA);
    await voteForIdea(member, { ideaId: id, voted: true });
    expect(await voteForIdea(member, { ideaId: id, voted: true })).toEqual({ voted: true, votes: 1 });
    expect(await voteForIdea(author, { ideaId: id, voted: true })).toEqual({ voted: true, votes: 2 });
    await expect(voteForIdea(leader, { ideaId: id, voted: true })).rejects.toThrow("your idea");
    await expect(voteForIdea(await createTestUser(t.db, { role: "guest" }), { ideaId: id, voted: true })).rejects.toThrow("Guests can look around");

    const [idea] = await board(author);
    expect(idea).toMatchObject({ votes: 2, voted: true });
    expect(JSON.stringify(idea)).not.toContain(member.username);
    expect(await voteForIdea(author, { ideaId: id, voted: false })).toEqual({ voted: false, votes: 1 });
  });

  it("put the most wanted ideas first", async () => {
    const { member, leader, admin } = await people();
    const quiet = await createIdea(leader, { title: "Quiet reading hour", details: "" });
    const loud = await createIdea(admin, { title: "Karaoke for civics", details: "" });
    await voteForIdea(member, { ideaId: quiet.id, voted: true });
    expect((await board(member)).map((idea) => idea.id)).toEqual([quiet.id, loud.id]);
    expect((await listTopIdeas(member, 1)).map((idea) => idea.id)).toEqual([quiet.id]);
  });
});

describe("answers from the team", () => {
  it("turn an idea into a draft event, keep the draft secret, and tell supporters when it's published", async () => {
    const { author, member, leader, admin } = await people();
    const { id } = await createIdea(author, IDEA);
    await expect(createEvent(leader, { ...EVENT, ideaId: id }, { now: NOW })).rejects.toThrow("Approve this idea");
    await setContentStatus(leader, EVENT_IDEA_TYPE, id, "published", undefined, { sources: moderationSources });
    await voteForIdea(member, { ideaId: id, voted: true });

    const draft = await createEvent(leader, { ...EVENT, ideaId: id }, { now: NOW });
    const [planned] = await board(member, "planned");
    expect(planned).toMatchObject({ id, outcome: "planned", event: null });
    expect((await board(leader, "planned"))[0].event).toMatchObject({ id: draft.id });
    expect(await notesFor(author.id, "event_idea")).toHaveLength(1);
    await expect(createEvent(leader, { ...EVENT, ideaId: id }, { now: NOW })).rejects.toThrow("already has an event");
    await expect(updateIdea(author, { ideaId: id, ...IDEA, details: "Changed" })).rejects.toThrow("already answered");
    await expect(voteForIdea(admin, { ideaId: id, voted: true })).rejects.toThrow("voting is closed");
    await expect(setIdeaOutcome(leader, { ideaId: id, outcome: "open" })).rejects.toThrow("has an event");

    expect(await publishEvent(leader, { eventId: draft.id, version: 1 }, { now: NOW })).toMatchObject({ notified: 2 });
    expect((await notesFor(member.id, "event_new"))[0].title).toContain("An idea you supported is happening");
    expect((await board(member, "planned"))[0].event).toMatchObject({ slug: draft.slug });

    await cancelEvent(leader, { eventId: draft.id, reason: "No room that day." }, { now: NOW });
    await setIdeaOutcome(leader, { ideaId: id, outcome: "open" });
    expect((await board(member))[0]).toMatchObject({ id, event: null });
  });

  it("open the idea again when its draft is deleted", async () => {
    const { leader } = await people();
    const { id } = await createIdea(leader, IDEA);
    const draft = await createEvent(leader, { ...EVENT, ideaId: id }, { now: NOW });
    await deleteDraft(leader, { eventId: draft.id });
    expect((await t.db.select().from(eventsIdeas))[0]).toMatchObject({ outcome: "open", eventId: null });
  });

  it("explain a no with a clean note, from organizers only", async () => {
    const { author, member, leader } = await people();
    await setTestSetting(t.db, "premoderation", false);
    const { id } = await createIdea(author, IDEA);
    await expect(setIdeaOutcome(member, { ideaId: id, outcome: "declined", note: "No thanks" })).rejects.toThrow("Only club leaders");
    await expect(setIdeaOutcome(leader, { ideaId: id, outcome: "declined", note: "" })).rejects.toThrow("Add a short, kind reason");
    await expect(setIdeaOutcome(leader, { ideaId: id, outcome: "declined", note: "Email me: leo@example.com" })).rejects.toThrow("personal contact details");
    await setIdeaOutcome(leader, { ideaId: id, outcome: "declined", note: "We can't host evenings this term." });
    expect(await board(member, "declined")).toMatchObject([{ staffNote: "We can't host evenings this term." }]);
    expect(await notesFor(author.id, "event_idea")).toHaveLength(1);
    await setIdeaOutcome(leader, { ideaId: id, outcome: "open" });
    expect(await board(member)).toMatchObject([{ staffNote: null }]);
  });

  it("survive hiding: the idea counts only under Hidden until someone other than a leader who wrote it puts it back", async () => {
    const { author, member, leader, admin } = await people();
    await setTestSetting(t.db, "premoderation", false);
    const { id: planned } = await createIdea(author, IDEA);
    const { id: declined } = await createIdea(leader, { title: "Quiet reading hour", details: "" });
    await createEvent(leader, { ...EVENT, ideaId: planned }, { now: NOW });
    await setIdeaOutcome(leader, { ideaId: declined, outcome: "declined", note: "The library is closed then." });
    const moderate = (actor: typeof leader, id: string, status: ContentStatus) =>
      setContentStatus(actor, EVENT_IDEA_TYPE, id, status, undefined, { sources: moderationSources });
    const staffBoard = (filter: StaffIdeaFilter) => listIdeas(leader, { filter, staff: true });

    await moderate(leader, planned, "hidden");
    await moderate(admin, declined, "rejected");
    for (const filter of ["planned", "declined"] as const) {
      expect(await listIdeas(member, { filter })).toMatchObject({ ideas: [], total: 0, counts: { open: 0, planned: 0, declined: 0 } });
      expect(await staffBoard(filter)).toMatchObject({ ideas: [], total: 0, counts: { open: 0, planned: 0, declined: 0, hidden: 2 } });
    }
    const hidden = (await staffBoard("hidden")).ideas;
    expect(hidden).toHaveLength(2);
    expect(hidden.find((idea) => idea.id === planned)).toMatchObject({ status: "hidden", outcome: "planned", canModerate: true });
    expect(hidden.find((idea) => idea.id === declined)).toMatchObject({ status: "rejected", outcome: "declined", canModerate: false });
    await expect(moderate(leader, declined, "published")).rejects.toThrow("your own");

    await moderate(leader, planned, "published");
    await moderate(admin, declined, "published");
    expect(await staffBoard("planned")).toMatchObject({ ideas: [{ id: planned }], counts: { open: 0, planned: 1, declined: 1, hidden: 0 } });
    expect(await board(member, "declined")).toMatchObject([{ id: declined, staffNote: "The library is closed then." }]);
  });
});

describe("authors", () => {
  it("can delete their own idea with its votes, and nobody else's", async () => {
    const { author, member } = await people();
    await setTestSetting(t.db, "premoderation", false);
    const { id } = await createIdea(author, IDEA);
    await voteForIdea(member, { ideaId: id, voted: true });
    await expect(deleteIdea(member, { ideaId: id })).rejects.toThrow("isn't available");
    await expect(updateIdea(member, { ideaId: id, title: "Hijacked idea", details: "" })).rejects.toThrow("isn't available");
    await deleteIdea(author, { ideaId: id });
    expect([await t.db.$count(eventsIdeas), await t.db.$count(eventsIdeaVotes)]).toEqual([0, 0]);
  });
});
