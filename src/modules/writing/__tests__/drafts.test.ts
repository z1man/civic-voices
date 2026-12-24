import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { auditLog, blogPosts, user } from "@/db/schema";
import { parseForm } from "@/lib/actions";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { WRITING_LIMITS } from "../constants";
import { PROMPTS } from "../content";
import { moderationSources } from "../moderation";
import {
  askForFeedback,
  createDraft,
  deleteDraft,
  finishDraft,
  OvertakenSaveError,
  reopenDraft,
  resolveConflict,
  restoreVersion,
  saveDraft,
  saveVersion,
  sendToBlog,
  StaleDraftError,
  takeBack,
} from "../mutations";
import { getDraftSnapshot, getMyDraft, getMyVersion, getReaderPage, getWritingDesk, listMyDrafts, listPrompts } from "../queries";
import { writingDrafts, writingPrompts, writingVersions } from "../schema";
import { searchSources } from "../search";
import { seed } from "../seed";
import { formatSaveId } from "../types";
import { newDraftSchema } from "../validation";
import { BODY, edit, sharePiece, writePiece } from "./helpers";

const t = setupTestDb();
beforeEach(async () => {
  await setTestSetting(t.db, "premoderation", false);
});

const versionsOf = (draftId: string) =>
  t.db.select().from(writingVersions).where(eq(writingVersions.draftId, draftId)).orderBy(writingVersions.number);
const find = async (viewer: Parameters<(typeof searchSources)[number]["search"]>[0], text: string) =>
  (await Promise.all(searchSources.map((source) => source.search(viewer, parseSearchQuery(text)!, 10)))).flat();

describe("a draft is private to its writer", () => {
  it("can't be read, changed, searched or moderated by anyone else, leaders and the advisor included", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer, { title: "A secret plan", body: `${BODY} zebrafish` });
    await saveVersion(writer, { id: piece.id, revision: piece.revision, note: "" });
    const [version] = await versionsOf(piece.id);

    for (const role of ["member", "leader", "admin"] as const) {
      const other = await createTestUser(t.db, { role });
      expect(await getMyDraft(other, piece.id)).toBeNull();
      expect(await getDraftSnapshot(other, piece.id)).toBeNull();
      expect(await getMyVersion(other, piece.id, 1)).toBeNull();
      expect(await getReaderPage(other, piece.id)).toBeNull();
      expect(await getReaderPage(other, piece.id, 1)).toBeNull();
      expect(await find(other, "zebrafish")).toEqual([]);
      const attempts = [
        saveDraft(other, { ...piece, number: 2, title: "Mine now", body: "x", genre: "speech", wordTarget: null }),
        saveVersion(other, { id: piece.id, revision: piece.revision }),
        restoreVersion(other, { id: piece.id, revision: piece.revision, number: 1 }),
        askForFeedback(other, { id: piece.id, revision: piece.revision }),
        finishDraft(other, { id: piece.id, revision: piece.revision }),
        takeBack(other, piece.id),
        sendToBlog(other, piece.id),
        deleteDraft(other, piece.id),
      ];
      for (const attempt of attempts) await expect(attempt).rejects.toThrow("isn't available");
    }
    // A saved version that never went to readers isn't moderation material either.
    for (const source of moderationSources) {
      expect(await source.listPending()).toEqual([]);
      expect(await source.getItem(version.id)).toBeNull();
    }
    expect((await getMyDraft(writer, piece.id))?.snapshot.title).toBe("A secret plan");
    expect((await find(writer, "zebrafish")).map((result) => result.href)).toEqual([`/writing/${piece.id}`]);
  });

  it("lets guests and members waiting for parent permission write privately, but not share", async () => {
    for (const options of [{ role: "guest" as const }, { consentStatus: "pending" as const }]) {
      const writer = await createTestUser(t.db, options);
      const piece = await writePiece(writer);
      expect((await getMyDraft(writer, piece.id))?.snapshot.wordCount).toBe(40);
      await expect(askForFeedback(writer, { id: piece.id, revision: piece.revision })).rejects.toThrow(options.role ? "can't post" : "parent");
      expect((await getMyDraft(writer, piece.id))?.stage).toBe("drafting");
    }
    for (const options of [{ banned: true }, { mustChangePassword: true }]) {
      const blocked = await createTestUser(t.db, options);
      await expect(createDraft(blocked, { id: crypto.randomUUID(), genre: "speech" })).rejects.toThrow("Writing Lab");
    }
  });
});

describe("autosave", () => {
  it("creates one draft per form id and takes the genre from the prompt", async () => {
    const writer = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    await t.db.insert(writingPrompts).values({ ...PROMPTS[9], position: 0 });
    const form = { id: crypto.randomUUID(), promptId: PROMPTS[9].id, title: "", wordTarget: "600" };
    await createDraft(writer, form);
    await createDraft(writer, form);
    await expect(createDraft(other, form)).rejects.toThrow("isn't available");
    // A blank page needs a kind of writing, and the form shows that next to the choice.
    const blank = parseForm(newDraftSchema, { id: crypto.randomUUID() });
    expect(blank).toMatchObject({ success: false, result: { fieldErrors: { genre: ["Choose a kind of writing first."] } } });
    await expect(createDraft(writer, { id: crypto.randomUUID() })).rejects.toThrow("kind of writing");
    await expect(createDraft(writer, { id: crypto.randomUUID(), promptId: "wp-999" })).rejects.toThrow("prompt");
    const { drafts } = await listMyDrafts(writer);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ genre: "narrative", promptTitle: PROMPTS[9].title, wordTarget: 600 });
  });

  it("refuses a save from a tab that hasn't seen the newest text, and hands that text back", async () => {
    const writer = await createTestUser(t.db);
    const first = await writePiece(writer, { body: "Written in the first tab." });
    const stale = { id: first.id, revision: 1, editor: crypto.randomUUID(), number: 1, title: "Other tab", body: "Written in the second tab.", genre: "persuasive", wordTarget: null };
    const refused = await saveDraft(writer, stale).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(StaleDraftError);
    expect((refused as StaleDraftError).current).toMatchObject({ revision: 2, body: "Written in the first tab." });
    expect((await getDraftSnapshot(writer, first.id))?.body).toBe("Written in the first tab.");
    // The same words from both tabs are not a conflict.
    const same = await saveDraft(writer, { ...stale, title: "Shade for our park", body: "Written in the first tab." });
    expect(same.revision).toBe(2);
  });

  it("lets a tab repeat a save whose answer got lost", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer);
    // The tab still believes it is on revision 1, because the answer to its last save never arrived.
    const saved = await saveDraft(writer, { ...piece, revision: 1, number: 2, title: "Shade", body: "More words.", genre: "persuasive", wordTarget: 300 });
    expect(saved).toMatchObject({ revision: 3, body: "More words.", wordTarget: 300 });
  });

  it("drops a save that arrives after a newer one from the same tab", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer, { body: "The first words." });
    const save = (number: number, body: string) => saveDraft(writer, { ...piece, number, title: "Shade", body, genre: "persuasive", wordTarget: null });
    await save(3, "The first words, and the last ones.");
    await expect(save(2, "The first words, and")).rejects.toBeInstanceOf(OvertakenSaveError);
    // The newer save had nothing new to store, because the writer took back what the older one still carries.
    await save(5, "The first words, and the last ones.");
    await expect(save(4, "The first words, and the last ones. Oops")).rejects.toBeInstanceOf(OvertakenSaveError);
    expect(await getDraftSnapshot(writer, piece.id)).toMatchObject({ body: "The first words, and the last ones.", revision: 3 });
  });

  it("lets a reloaded page go on from the save it was closed with, but never over newer text from somewhere else", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer, { body: "Stored while the page reloaded." });
    // The new page still has revision 1, and the words of the old page that didn't make it.
    const reloaded = { id: piece.id, revision: 1, editor: crypto.randomUUID(), number: 1, title: "Shade", body: "The rest of it.", genre: "persuasive" as const, wordTarget: null };
    const lost = formatSaveId(piece);
    await expect(saveDraft(writer, reloaded)).rejects.toBeInstanceOf(StaleDraftError);
    expect(await saveDraft(writer, { ...reloaded, continues: [lost] })).toMatchObject({ revision: 3, body: "The rest of it." });

    // The old page was open after all (a duplicated tab) and saved once more.
    const twin = await writePiece(writer);
    await edit(writer, twin, { body: "Newer words in the first tab." });
    await expect(saveDraft(writer, { ...reloaded, id: twin.id, continues: [lost, formatSaveId(twin)] })).rejects.toBeInstanceOf(StaleDraftError);
  });

  it("settles a conflict either way without losing the other text", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer, { body: "Stored text." });
    const mine = { id: piece.id, editor: crypto.randomUUID(), number: 1, title: "Mine", body: "Text on my screen.", genre: "persuasive" as const, wordTarget: null };
    await expect(resolveConflict(writer, { ...mine, revision: 1, keep: "mine" })).rejects.toBeInstanceOf(StaleDraftError);

    const theirs = await resolveConflict(writer, { ...mine, revision: 2, keep: "theirs" });
    expect(theirs).toMatchObject({ body: "Stored text.", revision: 2, savedAs: 1 });
    const kept = await resolveConflict(writer, { ...mine, revision: 2, keep: "mine" });
    expect(kept).toMatchObject({ body: "Text on my screen.", revision: 3, savedAs: 2 });
    expect((await versionsOf(piece.id)).map((version) => version.body)).toEqual(["Text on my screen.", "Stored text."]);
  });
});

describe("versions", () => {
  it("saves the text on screen before going back to an earlier version", async () => {
    const writer = await createTestUser(t.db);
    let piece = await writePiece(writer, { body: "First try." });
    expect(await saveVersion(writer, { id: piece.id, revision: piece.revision, note: "Before class" })).toEqual({ number: 1, created: true });
    expect(await saveVersion(writer, { id: piece.id, revision: piece.revision })).toEqual({ number: 1, created: false });
    piece = await edit(writer, piece, { title: "Better title", body: "Second try." });

    const restored = await restoreVersion(writer, { id: piece.id, revision: piece.revision, number: 1 });
    expect(restored).toMatchObject({ title: "Shade for our park", body: "First try.", savedAs: 2 });
    expect(await getMyVersion(writer, piece.id, 2)).toMatchObject({ title: "Better title", body: "Second try." });
    // The tab that restored carries on; one that missed it can't overwrite the restored text.
    await expect(edit(writer, { ...piece, editor: crypto.randomUUID() }, { body: "Old tab" })).rejects.toBeInstanceOf(StaleDraftError);
    await expect(restoreVersion(writer, { id: piece.id, revision: restored.revision, number: 9 })).rejects.toThrow("version");
  });

  it("keeps the latest 20, plus the one with readers and the one being restored", async () => {
    const writer = await createTestUser(t.db);
    let piece: Awaited<ReturnType<typeof writePiece>> = await sharePiece(writer);
    for (let index = 2; index <= 24; index += 1) {
      piece = await edit(writer, piece, { body: `${BODY} Change ${index}.` });
      await saveVersion(writer, { id: piece.id, revision: piece.revision });
    }
    const numbers = async () => (await versionsOf(piece.id)).map((version) => version.number);
    expect(await numbers()).toEqual([1, ...Array.from({ length: 19 }, (_, index) => index + 6)]);

    piece = await edit(writer, piece, { body: `${BODY} Unsaved.` });
    const restored = await restoreVersion(writer, { id: piece.id, revision: piece.revision, number: 6 });
    expect(restored.body).toContain("Change 6.");
    const after = await numbers();
    expect(after).toHaveLength(WRITING_LIMITS.versions);
    expect(after).toEqual(expect.arrayContaining([1, 6, 25]));
    expect(after).not.toContain(7);
  });
});

describe("finishing and the blog", () => {
  it("locks a finished piece, ends sharing, and opens it again on request", async () => {
    const writer = await createTestUser(t.db);
    const reader = await createTestUser(t.db);
    const piece = await sharePiece(writer);
    expect(await getReaderPage(reader, piece.id)).not.toBeNull();
    await finishDraft(writer, { id: piece.id, revision: piece.revision });
    expect(await getReaderPage(reader, piece.id)).toBeNull();
    await expect(edit(writer, piece, { body: "Sneaky edit" })).rejects.toThrow("finished");
    await expect(askForFeedback(writer, { id: piece.id, revision: piece.revision })).rejects.toThrow("finished");
    expect(await listMyDrafts(writer)).toMatchObject({ view: "finished", counts: { all: 1, active: 0, finished: 1 } });
    expect((await getWritingDesk(writer)).draft).toBeNull();

    await reopenDraft(writer, piece.id);
    expect((await getMyDraft(writer, piece.id))?.share).toBeNull();
    await edit(writer, piece, { body: "One more pass." });
  });

  it("hands a finished piece to Blog Studio once, as a private draft", async () => {
    const writer = await createTestUser(t.db);
    const piece = await writePiece(writer);
    await expect(sendToBlog(writer, piece.id)).rejects.toThrow("Finish the piece first");
    await finishDraft(writer, { id: piece.id, revision: piece.revision });
    const sent = await sendToBlog(writer, piece.id);
    expect(await sendToBlog(writer, piece.id)).toEqual({ href: sent.href, created: false });
    const posts = await t.db.select().from(blogPosts);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ authorId: writer.id, status: "draft", source: "writing_lab", sourceRef: piece.id, title: "Shade for our park", body: BODY });
    expect(sent.href).toBe(`/studio/blog/${posts[0].id}`);
    // Deleting the blog draft makes room for a new copy.
    await t.db.delete(blogPosts).where(eq(blogPosts.id, posts[0].id));
    expect((await sendToBlog(writer, piece.id)).created).toBe(true);

    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, writer.id));
    const second = await writePiece(writer);
    await finishDraft(writer, { id: second.id, revision: second.revision });
    await expect(sendToBlog(writer, second.id)).rejects.toThrow("parent");
    expect((await getMyDraft(writer, second.id))?.blogHref).toBeNull();
  });

  it("deletes everything, and only leaves an audit trace when members could read it", async () => {
    const writer = await createTestUser(t.db);
    const hidden = await writePiece(writer);
    const shared = await sharePiece(writer);
    await deleteDraft(writer, hidden.id);
    await deleteDraft(writer, shared.id);
    expect(await t.db.select().from(writingDrafts)).toHaveLength(0);
    expect(await t.db.select().from(writingVersions)).toHaveLength(0);
    const entries = await t.db.select().from(auditLog).where(and(eq(auditLog.action, "writing.draft_deleted"), eq(auditLog.actorId, writer.id)));
    expect(entries.map((entry) => entry.targetId)).toEqual([shared.id]);
    expect(JSON.stringify(await t.db.select().from(auditLog))).not.toContain("Shade");
  });
});

describe("seed", () => {
  it("can run again: no duplicates, changed prompts are updated and removed ones switched off", async () => {
    const [member, leader, admin] = [await createTestUser(t.db), await createTestUser(t.db, { role: "leader" }), await createTestUser(t.db, { role: "admin" })];
    const context = { db: t.db, env: "development" as const, adminId: admin.id, demo: { memberId: member.id, leaderId: leader.id }, log: () => {} };
    await seed(context);
    await t.db.update(writingPrompts).set({ title: "Old title" }).where(eq(writingPrompts.id, "wp-001"));
    await t.db.insert(writingPrompts).values({ ...PROMPTS[0], id: "wp-900", position: 99 });
    await seed(context);
    const { prompts, counts } = await listPrompts();
    expect(prompts).toHaveLength(PROMPTS.length);
    expect(counts.all).toBe(50);
    expect(prompts[0].title).toBe(PROMPTS[0].title);
    expect((await listPrompts({ genre: "speech", q: "council microphone" })).prompts.map((prompt) => prompt.id)).toEqual(["wp-048"]);
    expect(await t.db.select().from(writingDrafts)).toHaveLength(3);
    // Production gets the prompts and nothing else.
    await t.db.delete(writingDrafts);
    await seed({ ...context, env: "production" });
    expect(await t.db.select().from(writingDrafts)).toHaveLength(0);
  });
});
