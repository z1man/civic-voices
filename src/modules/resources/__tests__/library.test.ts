import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, ledger, notifications, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { countQueue, listQueue, setContentStatus } from "@/lib/moderation/queue";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { loadLibraryContent } from "../content";
import { moderationSources } from "../moderation";
import {
  addToCollection, checkLink, deleteCollection, deleteOwnResource, DuplicateLinkError, markChecked, moveCollection, moveCollectionItem,
  removeFromCollection, saveClubResource, saveCollection, setCollectionPublished, setFeatured, setMark, shareResource,
  updateOwnResource,
} from "../mutations";
import {
  countMine, getCollection, getLibraryAttention, getOwnResource, getResource, listCollections, listCollectionsForStaff, listForStaff,
  listFreshResources, listLibrary, listResourceOptions, listSaved, listShared, listStaffPicks,
} from "../queries";
import { resourcesCollections, resourcesItems, resourcesMarks } from "../schema";
import { searchSources } from "../search";
import { seed, syncCollections, syncResources } from "../seed";
import { parseLibraryParams } from "../service";

const t = setupTestDb();
const sources = { sources: moderationSources };
const NOW = new Date("2026-12-24T18:00:00Z");
const everything = parseLibraryParams({});

const link = (changes: Record<string, unknown> = {}) => ({
  format: "link",
  kind: "article",
  topic: "civics",
  title: "How a city budget works",
  description: "A plain explanation of where city money comes from and who decides.",
  audience: "Grades 7 and up",
  url: "https://example.org/budget",
  ...changes,
});

const page = (changes: Record<string, unknown> = {}) => ({
  format: "page",
  kind: "guide",
  topic: "speaking",
  title: "Three warmups before a speech",
  description: "Short voice and breathing exercises that take two minutes in all.",
  audience: "",
  body: "# Warm up\n\n1. Breathe in for four counts and out for six.\n2. Hum your favorite song.\n3. Say your first line slowly, twice.",
  ...changes,
});

const rowOf = async (id: string) => (await t.db.select().from(resourcesItems).where(eq(resourcesItems.id, id)))[0];
const noticesFor = (userId: string, type: string) =>
  t.db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type)));
const xpEntries = (userId: string) =>
  t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, "resource_shared"), eq(ledger.currency, "xp")));

async function people() {
  return {
    member: await createTestUser(t.db),
    other: await createTestUser(t.db),
    leader: await createTestUser(t.db, { role: "leader" }),
    leader2: await createTestUser(t.db, { role: "leader" }),
    admin: await createTestUser(t.db, { role: "admin" }),
  };
}

/** Approve through the shared queue, like the moderation page does. */
const approve = (actor: SessionUser, id: string) => setContentStatus(actor, "resource", id, "published", undefined, sources);

async function shared(author: SessionUser, reviewer: SessionUser, changes: Record<string, unknown> = {}) {
  const { id } = await shareResource(author, link(changes));
  await approve(reviewer, id);
  return id;
}

describe("sharing", () => {
  it("always waits for approval, with pre-moderation off and whoever shares it", async () => {
    await setTestSetting(t.db, "premoderation", false);
    const { member, other, leader, admin } = await people();
    for (const [index, sharer] of [member, leader, admin].entries()) {
      const saved = await shareResource(sharer, link({ url: `https://example.org/${index}` }));
      expect(saved.status).toBe("pending");
      expect(await rowOf(saved.id)).toMatchObject({ status: "pending", source: "member", authorId: sharer.id, publishedAt: null, featured: false });
    }
    expect((await listLibrary(other, everything)).total).toBe(0);
    // Reviewers hear about it; the person who shared it doesn't get their own notice.
    expect(await noticesFor(leader.id, "resource_submitted")).toHaveLength(2);
    expect(await noticesFor(admin.id, "resource_submitted")).toHaveLength(2);
    expect(await noticesFor(member.id, "resource_submitted")).toHaveLength(0);
  });

  it("refuses guests, paused and consent-pending accounts, even with a stale session", async () => {
    const { member } = await people();
    for (const options of [{ role: "guest" as const }, { banned: true }, { consentStatus: "pending" as const }]) {
      await expect(shareResource(await createTestUser(t.db, options), link())).rejects.toThrow();
    }
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, member.id));
    await expect(shareResource(member, link())).rejects.toThrow("parent");
    expect(await t.db.select().from(resourcesItems)).toHaveLength(0);
  });

  it("only takes safe https links and stores them without tracking parameters", async () => {
    const { member } = await people();
    for (const url of ["http://example.org", "javascript:alert(1)", "https://bit.ly/3abc", "https://user:pw@example.org/"]) {
      await expect(shareResource(member, link({ url })), url).rejects.toThrow();
    }
    const { id } = await shareResource(member, link({ url: "https://www.example.org/budget/?utm_source=mail&id=4" }));
    expect(await rowOf(id)).toMatchObject({ url: "https://www.example.org/budget/?id=4", urlKey: "example.org/budget?id=4" });
  });

  it("keeps filter hits for the reviewer without blocking the member", async () => {
    const { member, leader } = await people();
    const { id } = await shareResource(member, link({ description: "Ask me about it, my number is 425-555-0123, any time." }));
    expect((await rowOf(id)).flags).toContain("phone");
    expect((await getResource(leader, id))?.flags).toContain("phone");
    expect((await getResource(member, id))?.flags).toEqual([]);
  });
});

describe("one row per link", () => {
  it("spots the same page behind tracking parameters, www, slashes and fragments", async () => {
    const { member, other, leader } = await people();
    const id = await shared(member, leader);
    for (const url of ["https://www.example.org/budget/", "https://example.org/budget?utm_source=x#top", "https://example.org/budget/index.html"]) {
      const error = await shareResource(other, link({ url })).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(DuplicateLinkError);
      expect(error).toMatchObject({ existing: { id, title: "How a city budget works" } });
    }
    expect((await checkLink(other, { url: "https://www.example.org/budget#a" })).duplicate?.existing?.id).toBe(id);
    expect((await checkLink(other, { url: "https://example.org/other" })).duplicate).toBeNull();
    expect(await t.db.select().from(resourcesItems)).toHaveLength(1);
  });

  it("doesn't reveal what the viewer can't open", async () => {
    const { member, other, leader } = await people();
    const { id } = await shareResource(member, link({ title: "Waiting for a look" }));
    const waiting = await checkLink(other, { url: "https://example.org/budget" });
    expect(waiting.duplicate).toMatchObject({ existing: null });
    expect(waiting.duplicate?.message).toContain("waiting for approval");
    expect((await checkLink(member, { url: "https://example.org/budget" })).duplicate?.existing?.id).toBe(id);
    await setContentStatus(leader, "resource", id, "rejected", undefined, sources);
    const rejected = await checkLink(other, { url: "https://example.org/budget" });
    expect(rejected.duplicate).toMatchObject({ existing: null });
    expect(rejected.duplicate?.message).toContain("reviewed before");
  });

  it("lets one of two members win when they share the same link at once", async () => {
    const { member, other } = await people();
    const results = await Promise.allSettled([shareResource(member, link()), shareResource(other, link({ url: "https://www.example.org/budget/" }))]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({ reason: { name: "DuplicateLinkError" } });
    expect(await t.db.select().from(resourcesItems)).toHaveLength(1);
  });

  it("frees the link when its author takes the resource down", async () => {
    const { member, other } = await people();
    const { id } = await shareResource(member, link());
    await expect(deleteOwnResource(other, id)).rejects.toThrow();
    await deleteOwnResource(member, id);
    expect((await shareResource(other, link())).status).toBe("pending");
  });
});

describe("visibility", () => {
  it("shows a waiting resource to its author and moderators only", async () => {
    const { member, other, leader } = await people();
    const guest = await createTestUser(t.db, { role: "guest" });
    const { id } = await shareResource(member, link());
    expect((await getResource(member, id))?.status).toBe("pending");
    expect(await getResource(leader, id)).not.toBeNull();
    expect(await getResource(other, id)).toBeNull();
    expect(await getResource(guest, id)).toBeNull();
    expect((await listShared(member)).map((item) => item.id)).toEqual([id]);
    expect(await listShared(other)).toEqual([]);
    expect(await getOwnResource(other, id)).toBeNull();

    // Lists, search and the hub widget hold approved resources only, for everyone.
    for (const viewer of [member, leader]) expect((await listLibrary(viewer, everything)).total).toBe(0);
    const query = parseSearchQuery("budget")!;
    expect(await searchSources[0].search(member, query, 5)).toEqual([]);
    expect(await listFreshResources()).toEqual([]);
    expect(await listResourceOptions()).toEqual([]);

    await approve(leader, id);
    expect((await listLibrary(guest, everything)).items.map((item) => item.id)).toEqual([id]);
    expect((await searchSources[0].search(guest, query, 5)).map((result) => result.href)).toEqual([`/resources/${id}`]);
    await setContentStatus(leader, "resource", id, "hidden", undefined, sources);
    expect(await getResource(other, id)).toBeNull();
    expect((await listLibrary(other, everything)).total).toBe(0);
  });

  it("sends an edited resource back to the reviewers", async () => {
    const { member, other, leader } = await people();
    const id = await shared(member, leader);
    await setFeatured(leader, { id, featured: true });
    await setMark(other, { itemId: id, kind: "save", active: true });
    expect(await updateOwnResource(member, id, link())).toMatchObject({ id, status: "published" });

    expect((await updateOwnResource(member, id, link({ description: "Now with a much better explanation of the budget." }))).status).toBe("pending");
    expect(await rowOf(id)).toMatchObject({ status: "pending", featured: false, reviewedAt: null });
    expect(await getResource(other, id)).toBeNull();
    expect(await listSaved(other)).toEqual([]);
    expect(await noticesFor(leader.id, "resource_submitted")).toHaveLength(2);
    await expect(updateOwnResource(other, id, link({ title: "Someone else's edit" }))).rejects.toThrow();
  });
});

describe("review", () => {
  it("rewards the first approval once", async () => {
    const { member, leader } = await people();
    const id = await shared(member, leader);
    expect((await xpEntries(member.id)).map((entry) => entry.amount)).toEqual([8]);
    expect(await t.db.select().from(userBadges).where(and(eq(userBadges.userId, member.id), eq(userBadges.badgeId, "resource-sharer")))).toHaveLength(1);
    const { publishedAt } = await rowOf(id);

    await setContentStatus(leader, "resource", id, "hidden", undefined, sources);
    await approve(leader, id);
    await updateOwnResource(member, id, link({ title: "How a city budget really works" }));
    await approve(leader, id);
    expect(await xpEntries(member.id)).toHaveLength(1);
    expect((await rowOf(id)).publishedAt).toEqual(publishedAt);
  });

  it("keeps student leaders away from what they added, everywhere", async () => {
    const { leader, leader2, admin } = await people();
    const own = await shareResource(leader, link());
    await expect(approve(leader, own.id)).rejects.toThrow("own");
    expect(await listQueue(leader, sources)).toEqual([]);
    expect((await countQueue(leader, sources)).total).toBe(0);
    expect(await getLibraryAttention(leader)).toMatchObject({ pending: 0 });
    expect(await getLibraryAttention(leader2)).toMatchObject({ pending: 1 });
    await approve(leader2, own.id);
    await expect(setFeatured(leader, { id: own.id, featured: true })).rejects.toThrow("yourself");
    await setFeatured(leader2, { id: own.id, featured: true });

    // The advisor may decide about anything, including their own.
    const advisors = await shareResource(admin, link({ url: "https://example.org/advisor" }));
    await approve(admin, advisors.id);
    expect((await rowOf(advisors.id)).status).toBe("published");
  });

  it("refuses to approve an edit made after the queue was loaded", async () => {
    const { member, leader } = await people();
    const { id } = await shareResource(member, link());
    const approveAsSeen = (item: { id: string; version?: string }) =>
      setContentStatus(leader, "resource", item.id, "published", undefined, { ...sources, expectedVersion: item.version });

    // Every part members will read counts: the link, and the words around it.
    for (const change of [{ url: "https://example.org/swapped" }, { url: "https://example.org/swapped", audience: "A different crowd" }]) {
      const [seen] = await listQueue(leader, sources);
      await updateOwnResource(member, id, link(change));
      await expect(approveAsSeen(seen)).rejects.toThrow("changed this after you opened it");
      expect((await rowOf(id)).status).toBe("pending");
    }

    const [fresh] = await listQueue(leader, sources);
    // The resource page approves with the same fingerprint as the queue.
    expect((await getResource(leader, id))?.staff?.version).toBe(fresh.version);
    await approveAsSeen(fresh);
    expect(await rowOf(id)).toMatchObject({ status: "published", url: "https://example.org/swapped", audience: "A different crowd" });
    const [notice] = await noticesFor(member.id, "moderation");
    expect(notice).toMatchObject({ title: "Your resource is in the library", href: `/resources/${id}` });
  });

  it("refuses an approval when the edit lands after the queue's own check", async () => {
    const { member, leader } = await people();
    const { id } = await shareResource(member, link());
    const [seen] = await listQueue(leader, sources);
    const [source] = moderationSources;
    const editedMeanwhile = {
      ...source,
      getItem: async (itemId: string) => {
        const item = await source.getItem(itemId);
        await updateOwnResource(member, itemId, link({ url: "https://example.org/swapped" }));
        return item;
      },
    };
    await expect(
      setContentStatus(leader, "resource", id, "published", undefined, { sources: [editedMeanwhile], expectedVersion: seen.version }),
    ).rejects.toThrow("changed this after you opened it");
    expect(await rowOf(id)).toMatchObject({ status: "pending", publishedAt: null, url: "https://example.org/swapped" });
    expect(await xpEntries(member.id)).toHaveLength(0);
  });

  it("shows reviewers the link first and the whole guide", async () => {
    const { member, leader } = await people();
    await shareResource(member, link());
    const ending = "The very last line of a long guide.";
    await shareResource(member, page({ body: `${"Breathe slowly and stand tall. ".repeat(60)}\n\n${ending}` }));
    const [first, second] = await listQueue(leader, sources);
    expect(first).toMatchObject({ authorId: member.id, title: "How a city budget works" });
    expect(first.fullText).toMatch(/^Link: https:\/\/example\.org\/budget\nA plain explanation/);
    expect(second.fullText).toMatch(/^Short voice and breathing exercises/);
    expect(second.fullText?.endsWith(ending)).toBe(true);
    expect(second.excerpt).not.toContain(ending);
  });
});
describe("marks", () => {
  it("keeps counts exact when many members click at once", async () => {
    const { member, leader } = await people();
    const id = await shared(member, leader);
    const crowd = await Promise.all(Array.from({ length: 8 }, () => createTestUser(t.db)));
    await Promise.all(
      crowd.flatMap((viewer) => [
        setMark(viewer, { itemId: id, kind: "helpful", active: true }),
        setMark(viewer, { itemId: id, kind: "helpful", active: true }),
        setMark(viewer, { itemId: id, kind: "save", active: true }),
      ]),
    );
    expect(await rowOf(id)).toMatchObject({ helpfulCount: 8, saveCount: 8 });
    await Promise.all(crowd.slice(0, 3).flatMap((viewer) => [1, 2].map(() => setMark(viewer, { itemId: id, kind: "helpful", active: false }))));
    expect(await rowOf(id)).toMatchObject({ helpfulCount: 5, saveCount: 8 });
    expect(await t.db.select().from(resourcesMarks).where(eq(resourcesMarks.kind, "helpful"))).toHaveLength(5);
  });

  it("lets everyone save, but only posting members vote, and never for themselves", async () => {
    const { member, leader } = await people();
    const id = await shared(member, leader);
    const guest = await createTestUser(t.db, { role: "guest" });
    const waiting = await createTestUser(t.db, { consentStatus: "pending" });
    for (const viewer of [guest, waiting]) {
      expect((await setMark(viewer, { itemId: id, kind: "save", active: true })).active).toBe(true);
      await expect(setMark(viewer, { itemId: id, kind: "helpful", active: true })).rejects.toThrow();
    }
    await expect(setMark(member, { itemId: id, kind: "helpful", active: true })).rejects.toThrow("your own");
    expect((await getResource(member, id))?.canMarkHelpful).toBe(false);
    await expect(setMark(await createTestUser(t.db, { banned: true }), { itemId: id, kind: "save", active: true })).rejects.toThrow();
    expect((await listSaved(guest)).map((item) => item.id)).toEqual([id]);
    expect(await listSaved(member)).toEqual([]);

    // A saved resource that left the library disappears from the list and the count, and can still be unsaved.
    await setContentStatus(leader, "resource", id, "hidden", undefined, sources);
    expect(await countMine(guest)).toEqual({ saved: 0, shared: 0, waiting: 0 });
    await expect(setMark(leader, { itemId: id, kind: "save", active: true })).rejects.toThrow();
    expect((await setMark(guest, { itemId: id, kind: "save", active: false })).saveCount).toBe(1);
  });
});

describe("club picks", () => {
  it("publishes the advisor's picks and asks a second person about a leader's", async () => {
    const { member, leader, leader2, admin } = await people();
    await expect(saveClubResource(member, null, link())).rejects.toThrow("Only club leaders");
    const first = await saveClubResource(admin, null, link(), { now: NOW });
    expect(await rowOf(first.id)).toMatchObject({ status: "published", source: "staff", authorId: null, verifiedAt: "2026-12" });
    const second = await saveClubResource(leader, null, page());
    expect(await rowOf(second.id)).toMatchObject({ status: "pending", authorId: null, createdBy: leader.id });
    await expect(approve(leader, second.id)).rejects.toThrow();
    await approve(leader2, second.id);
    expect((await getResource(member, second.id))?.author).toBeNull();
    // No reward for doing the job.
    expect(await xpEntries(leader.id)).toHaveLength(0);
    await expect(saveClubResource(admin, null, link({ url: "https://example.org/c", description: "Write to coach@example.org to get the answers." }))).rejects.toThrow("contact details");
  });

  it("holds a leader's new link for someone else, but not a wording fix", async () => {
    const { member, leader, leader2 } = await people();
    const id = await shared(member, leader2);
    expect((await saveClubResource(leader, id, link({ title: "How a city budget works, step by step" }))).status).toBe("published");
    expect((await saveClubResource(leader, id, link({ url: "https://example.org/elsewhere" }))).status).toBe("pending");
    await expect(approve(leader, id)).rejects.toThrow("own");
    // The member's name is on it, but the link is the leader's: it isn't in their queue either.
    expect(await listQueue(leader, sources)).toEqual([]);
    expect((await listQueue(leader2, sources)).map((item) => item.id)).toEqual([id]);
    await approve(leader2, id);
    expect(await xpEntries(member.id)).toHaveLength(1);

    const guide = await saveClubResource(leader2, null, page());
    await approve(leader, guide.id);
    const withLesson = `${page().body}\n\nMore: [breathing](/learn/speaking)`;
    expect((await saveClubResource(leader, guide.id, page({ body: withLesson }))).status).toBe("published");
    expect((await saveClubResource(leader, guide.id, page({ body: `${withLesson} and [warmups](//example.net/warmups)` }))).status).toBe("pending");
  });

  it("refuses the later of two edits instead of dropping the first", async () => {
    const { member, leader } = await people();
    const { id } = await shareResource(member, page());
    await approve(leader, id);
    const conflict = "Someone else changed this resource";
    const title = "Three quick warmups before a speech";
    const body = `${page().body}\n\n# Afterwards\n\nDrink some water and write down what went well.`;

    // Both opened the same text. The author adds a section, then the leader saves a title fix.
    const opened = { expectedVersion: (await getOwnResource(member, id))?.version };
    const edited = await updateOwnResource(member, id, page({ body }), opened);
    await expect(saveClubResource(leader, id, page({ title }), opened)).rejects.toThrow(conflict);
    expect(await rowOf(id)).toMatchObject({ title: page().title, body });

    // The other way around, and a type or topic counts as a change too.
    const reopened = { expectedVersion: edited.version };
    const fixed = await saveClubResource(leader, id, page({ title, body, topic: "study" }), reopened);
    await expect(updateOwnResource(member, id, page({ body: `${body} Then rest.` }), reopened)).rejects.toThrow(conflict);
    expect(await rowOf(id)).toMatchObject({ title, body, topic: "study" });

    // What a save returns is enough for the next one: the staff form stays on the page.
    await saveClubResource(leader, id, page({ title, body, topic: "study", audience: "First-time speakers" }), { expectedVersion: fixed.version });
    expect((await rowOf(id)).audience).toBe("First-time speakers");
  });

  it("doesn't mistake a browser's line breaks for an edit", async () => {
    const { leader, leader2 } = await people();
    const { id } = await saveClubResource(leader, null, page());
    await approve(leader2, id);
    // Opening your own pick and saving it untouched would otherwise take it out of the library.
    expect((await saveClubResource(leader, id, page({ body: page().body.replaceAll("\n", "\r\n") }))).status).toBe("published");
    expect((await rowOf(id)).editedAt).toBeNull();
  });

  it("sends a leader's own pick back for review after it was turned down, but leaves other decisions alone", async () => {
    const { leader, leader2 } = await people();
    const { id } = await saveClubResource(leader, null, link());
    await setContentStatus(leader2, "resource", id, "rejected", undefined, sources);
    expect((await saveClubResource(leader, id, link({ audience: "Before the budget hearing" }))).status).toBe("pending");
    await setContentStatus(leader2, "resource", id, "hidden", undefined, sources);
    expect((await saveClubResource(leader2, id, link({ title: "How the city budget works" }))).status).toBe("hidden");
  });

  it("clears a filter flag once staff removed what it was about", async () => {
    const { member, leader } = await people();
    const { id } = await shareResource(member, link({ description: "Ask my uncle about it, his number is 425-555-0142." }));
    expect((await rowOf(id)).flags).toContain("phone");
    await saveClubResource(leader, id, link());
    expect(await rowOf(id)).toMatchObject({ flags: [], status: "pending" });
  });

  it("features published resources only and unfeatures what leaves the library", async () => {
    const { member, leader, admin } = await people();
    const waiting = await shareResource(member, link());
    await expect(setFeatured(leader, { id: waiting.id, featured: true })).rejects.toThrow("Approve it first");
    await approve(leader, waiting.id);
    await setFeatured(leader, { id: waiting.id, featured: true });
    expect((await listStaffPicks(member)).map((item) => item.id)).toEqual([waiting.id]);
    await setContentStatus(admin, "resource", waiting.id, "hidden", undefined, sources);
    expect(await rowOf(waiting.id)).toMatchObject({ featured: false, featuredAt: null });
    const actions = (await t.db.select({ action: auditLog.action }).from(auditLog)).map((entry) => entry.action);
    expect(actions).toContain("resource.featured");
  });

  it("lists links that are due for another look", async () => {
    const { member, leader, admin } = await people();
    const old = await saveClubResource(admin, null, link(), { now: new Date("2026-05-10T18:00:00Z") });
    await saveClubResource(admin, null, link({ url: "https://example.org/new" }), { now: NOW });
    await saveClubResource(admin, null, page(), { now: new Date("2026-01-10T18:00:00Z") });
    const params = { view: "check", q: "", topic: null, source: null, page: 1 } as const;
    expect((await listForStaff(leader, params, NOW)).items.map((item) => item.id)).toEqual([old.id]);
    expect(await getLibraryAttention(leader, NOW)).toEqual({ pending: 0, dueForCheck: 1 });
    await markChecked(leader, old.id, { now: NOW });
    expect((await listForStaff(leader, params, NOW)).counts.check).toBe(0);
    await expect(listForStaff(member, params, NOW)).rejects.toThrow("Only club leaders");
  });
});

describe("collections", () => {
  const input = { title: "Budget season", description: "Understand the city budget before the hearing.", emoji: "classical-building", tone: "teal" };

  it("starts as a draft, holds approved resources in order, and hides what isn't approved", async () => {
    const { member, leader, admin } = await people();
    const [a, b] = [await shared(member, leader), await shared(member, leader, { url: "https://example.org/b", title: "Budget glossary" })];
    const waiting = await shareResource(member, link({ url: "https://example.org/c" }));
    await expect(saveCollection(member, input)).rejects.toThrow("Only club leaders");
    const { id, slug } = await saveCollection(leader, input);
    expect(slug).toBe("budget-season");
    expect((await saveCollection(leader, input)).slug).toBe("budget-season-2");
    await expect(setCollectionPublished(leader, { id, published: true })).rejects.toThrow("Add at least one");
    await expect(addToCollection(leader, { collectionId: id, itemId: waiting.id })).rejects.toThrow("Approve it first");
    for (const itemId of [a, b, a]) await addToCollection(leader, { collectionId: id, itemId });
    expect(await getCollection(member, slug)).toBeNull();
    expect((await getCollection(leader, slug))?.published).toBe(false);

    await setCollectionPublished(leader, { id, published: true });
    await moveCollectionItem(leader, { collectionId: id, itemId: b, direction: "up" });
    expect((await getCollection(member, slug))?.items.map((item) => item.id)).toEqual([b, a]);
    await setContentStatus(admin, "resource", b, "hidden", undefined, sources);
    expect(await getCollection(member, slug)).toMatchObject({ itemCount: 1, items: [{ id: a }] });
    await removeFromCollection(leader, { collectionId: id, itemId: a });
    expect((await listCollections()).map((collection) => collection.slug)).toEqual([]);
  });

  it("orders the list and only deletes collections staff made", async () => {
    const { leader } = await people();
    const library = loadLibraryContent();
    await syncCollections(t.db, library.collections, (await syncResources(t.db, library.resources, NOW)).ids, NOW);
    const own = await saveCollection(leader, input);
    await moveCollection(leader, { id: own.id, direction: "up" });
    const order = (await listCollectionsForStaff(leader)).map((collection) => collection.slug);
    expect(order).toEqual([...library.collections.slice(0, -1).map((collection) => collection.slug), "budget-season", library.collections.at(-1)?.slug]);
    const [starter] = await listCollectionsForStaff(leader);
    await expect(deleteCollection(leader, starter.id)).rejects.toThrow("Unpublish");
    await deleteCollection(leader, own.id);
    expect(await listCollectionsForStaff(leader)).toHaveLength(library.collections.length);
  });
});

describe("seed", () => {
  const library = loadLibraryContent();

  it("adds the starter library once and lists it in the file's order", async () => {
    const { member } = await people();
    const first = await syncResources(t.db, library.resources, NOW);
    expect(first).toMatchObject({ added: library.resources.length, updated: 0, archived: 0, skipped: [] });
    expect(await syncCollections(t.db, library.collections, first.ids, NOW)).toEqual({ added: library.collections.length, updated: 0 });
    const again = await syncResources(t.db, library.resources);
    expect(again).toMatchObject({ added: 0, updated: 0, archived: 0, skipped: [] });
    expect(await syncCollections(t.db, library.collections, again.ids)).toEqual({ added: 0, updated: 0 });
    const list = await listLibrary(member, everything);
    expect(list.items[0].title).toBe(library.resources[0].title);
    expect(list.topicCounts.all).toBe(library.resources.length);
    expect(Object.values(list.topicCounts).every((n) => n > 0)).toBe(true);
    expect((await listCollections()).map((collection) => collection.itemCount)).toEqual(library.collections.map((collection) => collection.items.length));
  });

  it("keeps staff edits, archives and unfeatured picks, and follows the file for the rest", async () => {
    const { admin } = await people();
    const { ids } = await syncResources(t.db, library.resources, NOW);
    await syncCollections(t.db, library.collections, ids, NOW);
    const [edited, archived, unfeatured, plain] = ["rumorguard", "cornell-notes", "speech-outline", "unc-argument"].map((key) => ids.get(key)!);
    const source = library.resources.find((entry) => entry.key === "rumorguard")!;
    await saveClubResource(admin, edited, link({ kind: source.kind, topic: source.topic, title: "RumorGuard, our favorite", description: source.description, audience: source.audience, url: source.url }));
    await setContentStatus(admin, "resource", archived, "hidden", undefined, sources);
    await setFeatured(admin, { id: unfeatured, featured: false });
    const [collection] = await t.db.select().from(resourcesCollections).where(eq(resourcesCollections.slug, "write-an-op-ed"));
    await removeFromCollection(admin, { collectionId: collection.id, itemId: plain });
    await setCollectionPublished(admin, { id: collection.id, published: false });

    const later = library.resources
      .filter((entry) => entry.key !== "hamilton-debating")
      .map((entry) => ({ ...entry, description: `${entry.description} Updated.` }));
    const result = await syncResources(t.db, later, NOW);
    expect(result).toMatchObject({ added: 0, archived: 1, updated: later.length - 1 });
    await syncCollections(t.db, library.collections, result.ids, NOW);
    expect(await rowOf(edited)).toMatchObject({ title: "RumorGuard, our favorite", description: source.description });
    expect((await rowOf(archived)).status).toBe("hidden");
    expect((await rowOf(unfeatured)).featured).toBe(false);
    expect((await rowOf(plain)).description).toMatch(/Updated\.$/);
    expect((await rowOf(ids.get("hamilton-debating")!)).status).toBe("hidden");
    const kept = (await listCollectionsForStaff(admin)).find((row) => row.slug === "write-an-op-ed");
    expect(kept).toMatchObject({ published: false, totalItems: collection ? 5 : 0 });

    // Back in the file: shown again, because no person archived it.
    await syncResources(t.db, library.resources, NOW);
    expect((await rowOf(ids.get("hamilton-debating")!)).status).toBe("published");
    expect((await rowOf(archived)).status).toBe("hidden");
  });

  it("never turns back a link check, except for a new address", async () => {
    const { leader } = await people();
    const { ids } = await syncResources(t.db, library.resources, NOW);
    const id = ids.get("rumorguard")!;
    const sync = (changes: Partial<(typeof library.resources)[number]> = {}) =>
      syncResources(t.db, library.resources.map((entry) => (entry.key === "rumorguard" ? { ...entry, ...changes } : entry)), NOW);
    const month = async () => (await rowOf(id)).verifiedAt;

    await markChecked(leader, id, { now: new Date("2027-07-10T18:00:00Z") });
    expect((await sync()).updated).toBe(0);
    await sync({ description: "A better description of the same page, written later." });
    expect(await month()).toBe("2027-07");
    await sync({ verifiedAt: "2027-09" });
    expect(await month()).toBe("2027-09");
    await sync({ url: "https://example.org/moved", urlKey: "example.org/moved", verifiedAt: "2027-08" });
    expect(await month()).toBe("2027-08");
  });

  it("leaves a link to the member who shared it first", async () => {
    const { member, leader } = await people();
    const entry = library.resources.find((candidate) => candidate.key === "rumorguard")!;
    const id = await shared(member, leader, { url: entry.url });
    const result = await syncResources(t.db, library.resources, NOW);
    expect(result.skipped).toEqual(["rumorguard"]);
    await syncCollections(t.db, library.collections, result.ids, NOW);
    expect((await getCollection(member, "check-before-you-share"))?.items.map((item) => item.id)).toContain(id);
    expect(await rowOf(id)).toMatchObject({ authorId: member.id, source: "member" });
  });

  it("adds demo activity in development only, once", async () => {
    const { member, leader, admin } = await people();
    const context = { db: t.db, adminId: admin.id, demo: { memberId: member.id, leaderId: leader.id }, log: () => {} };
    await seed({ ...context, env: "production" });
    expect(await listShared(member)).toEqual([]);
    await seed({ ...context, env: "development" });
    await seed({ ...context, env: "development" });
    expect((await listShared(member)).map((item) => item.status).sort()).toEqual(["pending", "published"]);
    expect(await xpEntries(member.id)).toHaveLength(1);
    expect(await countMine(member)).toEqual({ saved: 2, shared: 2, waiting: 1 });
    const [{ helpfulCount }] = await t.db.select().from(resourcesItems).where(and(eq(resourcesItems.authorId, member.id), inArray(resourcesItems.status, ["published"])));
    expect(helpfulCount).toBe(1);
  });
});
