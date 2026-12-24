import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import type { SessionUser } from "@/lib/auth/types";
import { parseSearchQuery } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { NOTE_MAX } from "../constants";
import { deleteNote, getNote, listNotes, saveNote } from "../notes";
import { getLearningProgress } from "../queries";
import { learnCourses, learnLessons, learnNotes } from "../schema";
import { searchSources } from "../search";
import { publishedCourse } from "./fixtures";

const t = setupTestDb();
const query = (text: string) => parseSearchQuery(text)!;
/** What the member's own page sends. */
const save = (viewer: SessionUser, lessonId: string, body: string, basedOn: string | null = null) =>
  saveNote(viewer, { lessonId, account: viewer.id, body, basedOn });
const remove = (viewer: SessionUser, lessonId: string) => deleteNote(viewer, { lessonId, account: viewer.id });
const notesSearch = searchSources.find((source) => source.type === "lesson_note")!;

describe("lesson notes", () => {
  it("can be read, found, changed and deleted by their owner only, not by classmates, leaders or the advisor", async () => {
    const member = await createTestUser(t.db);
    const others = [await createTestUser(t.db), await createTestUser(t.db, { role: "leader" }), await createTestUser(t.db, { role: "admin" })];
    const { lessons } = await publishedCourse(t.db, 1);
    await save(member, lessons[0].id, "My marmalade plan for the speech");
    expect(await getNote(member, lessons[0].id)).toMatchObject({ body: "My marmalade plan for the speech" });
    expect(await notesSearch.search(member, query("marmalade"), 5)).toHaveLength(1);

    for (const viewer of others) {
      expect(await getNote(viewer, lessons[0].id)).toBeNull();
      expect(await listNotes(viewer)).toEqual([]);
      expect(await notesSearch.search(viewer, query("marmalade"), 5)).toEqual([]);
      expect((await getLearningProgress(viewer.id)).recentNotes).toEqual([]);
      expect(await remove(viewer, lessons[0].id)).toBe(false);
      // Writing on the same lesson starts their own note.
      await save(viewer, lessons[0].id, "Mine");
    }
    expect(await getNote(member, lessons[0].id)).toMatchObject({ body: "My marmalade plan for the speech" });
    expect(await t.db.select().from(learnNotes)).toHaveLength(4);
    await t.db.delete(user).where(eq(user.id, member.id));
    expect(await t.db.select().from(learnNotes)).toHaveLength(3);
  });

  it("refuses text and deletions from a page that was opened with another account", async () => {
    const maya = await createTestUser(t.db);
    const leo = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 2);
    await save(leo, lessons[0].id, "Leo's private idea");
    // Maya's tab is still open, but Leo has signed in on the same computer.
    for (const lesson of lessons) {
      for (const body of ["Maya's private idea", ""]) {
        expect(await saveNote(leo, { lessonId: lesson.id, account: maya.id, body, basedOn: null })).toEqual({ status: "other-account" });
      }
      await expect(deleteNote(leo, { lessonId: lesson.id, account: maya.id })).rejects.toThrow("opened with another account");
    }
    await expect(saveNote(leo, { lessonId: lessons[0].id, body: "No account", basedOn: null })).rejects.toThrow("Reload the page");
    expect(await t.db.select().from(learnNotes)).toMatchObject([{ userId: leo.id, lessonId: lessons[0].id, body: "Leo's private idea" }]);
  });

  it("keeps one note per lesson and removes it when it's cleared", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 1);
    const first = await save(member, lessons[0].id, "First idea");
    if (first.status !== "saved") throw new Error("Expected the first save to work.");
    const second = await save(member, lessons[0].id, "First idea, and a second", first.savedAt);
    if (second.status !== "saved") throw new Error("Expected the second save to work.");
    expect(new Date(second.savedAt!).getTime()).toBeGreaterThan(new Date(first.savedAt!).getTime());
    expect(await t.db.select().from(learnNotes)).toHaveLength(1);
    expect(await save(member, lessons[0].id, "  \n ", second.savedAt)).toEqual({ status: "saved", savedAt: null });
    expect(await t.db.select().from(learnNotes)).toHaveLength(0);
    expect(await save(member, lessons[0].id, "")).toEqual({ status: "saved", savedAt: null });
  });

  it("never overwrites a newer version from another device, and accepts a repeated save", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 1);
    const laptop = await save(member, lessons[0].id, "Written on the laptop");
    if (laptop.status !== "saved") throw new Error("Expected a save.");
    // A phone that loaded the page before the laptop's note existed.
    const phone = await save(member, lessons[0].id, "Written on the phone");
    expect(phone).toEqual({ status: "conflict", note: { body: "Written on the laptop", savedAt: laptop.savedAt } });
    // Clearing the field on the phone doesn't erase the laptop's text either.
    expect(await save(member, lessons[0].id, "")).toMatchObject({ status: "conflict" });
    expect(await getNote(member, lessons[0].id)).toMatchObject({ body: "Written on the laptop" });
    // The same text again (its first answer got lost) is fine, and so is a decision to replace the other version.
    expect(await save(member, lessons[0].id, "Written on the laptop")).toEqual(laptop);
    expect(await save(member, lessons[0].id, "Written on the phone", laptop.savedAt)).toMatchObject({ status: "saved" });
    // Deleted elsewhere: the text still on screen is kept.
    await remove(member, lessons[0].id);
    expect(await save(member, lessons[0].id, "Still here", laptop.savedAt)).toMatchObject({ status: "saved" });
  });

  it("lets a race between two first saves end with one note and one conflict", async () => {
    const member = await createTestUser(t.db);
    const { lessons } = await publishedCourse(t.db, 1);
    const results = await Promise.all(["From one tab", "From another tab"].map((body) => save(member, lessons[0].id, body)));
    expect(results.map((result) => result.status).sort()).toEqual(["conflict", "saved"]);
    expect(await t.db.select().from(learnNotes)).toHaveLength(1);
  });

  it("refuses drafts, unknown lessons, bad input and paused accounts, but keeps notes on lessons hidden later", async () => {
    const member = await createTestUser(t.db);
    const { course, lessons } = await publishedCourse(t.db, 2, { title: "A title nobody should see" });
    await t.db.update(learnLessons).set({ status: "draft" }).where(eq(learnLessons.id, lessons[1].id));
    await expect(save(member, lessons[1].id, "On a draft")).rejects.toThrow("isn't available");
    await expect(save(member, crypto.randomUUID(), "On nothing")).rejects.toThrow("isn't available");
    await expect(save(member, "not-an-id", "Text")).rejects.toThrow(UserFacingError);
    await expect(save(member, lessons[0].id, "x".repeat(NOTE_MAX + 1))).rejects.toThrow("5,000 characters");
    await expect(save(member, lessons[0].id, "Text", "yesterday")).rejects.toThrow(UserFacingError);
    expect(await t.db.select().from(learnNotes)).toHaveLength(0);

    const saved = await save(member, lessons[0].id, `${"x".repeat(NOTE_MAX - 6)}\u0000 apple`);
    if (saved.status !== "saved") throw new Error("Expected a save.");
    await t.db.update(learnCourses).set({ status: "draft" }).where(eq(learnCourses.id, course.id));
    const [hidden] = await listNotes(member);
    expect(hidden).toMatchObject({ lesson: null, course: null });
    expect(hidden.body).toHaveLength(NOTE_MAX);
    expect(await listNotes(member, { query: query("nobody should see") })).toEqual([]);
    expect(await listNotes(member, { query: query("apple") })).toHaveLength(1);
    expect(await save(member, lessons[0].id, "Edited while hidden", saved.savedAt)).toMatchObject({ status: "saved" });

    await t.db.update(user).set({ banned: true }).where(eq(user.id, member.id));
    await expect(save(member, lessons[0].id, "From a stale session", saved.savedAt)).rejects.toThrow(UserFacingError);
    await expect(remove(member, lessons[0].id)).rejects.toThrow(UserFacingError);
  });

  it("lets guests and members waiting for consent keep notes, and lists them in course order", async () => {
    const pending = await createTestUser(t.db, { ageBand: "under13" });
    const guest = await createTestUser(t.db, { role: "guest" });
    const second = await publishedCourse(t.db, 1, { position: 2, title: "Second course" });
    const first = await publishedCourse(t.db, 2, { position: 1, title: "First course" });
    for (const viewer of [pending, guest]) {
      for (const lesson of [second.lessons[0], first.lessons[1], first.lessons[0]]) await save(viewer, lesson.id, `Note on ${lesson.slug}`);
      expect((await listNotes(viewer)).map((item) => [item.course?.title, item.lesson?.href])).toEqual([
        ["First course", `/learn/${first.course.slug}/lesson-1`],
        ["First course", `/learn/${first.course.slug}/lesson-2`],
        ["Second course", `/learn/${second.course.slug}/lesson-1`],
      ]);
      expect(await listNotes(viewer, { query: query("second course") })).toHaveLength(1);
    }
  });
});
