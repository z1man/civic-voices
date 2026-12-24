import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/actions";
import { NOTE_MAX } from "../constants";
import { createNoteAutosave, LONGEST_WAIT_MS, RETRY_DELAYS_MS, TYPING_PAUSE_MS, type NoteBackup } from "../note-autosave";
import type { NoteSaveResult, SavedNote } from "../types";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-05T18:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

/** The server side of `saveNote`, with switches for a bad connection. */
function setup({ initial = null, kept = null }: { initial?: SavedNote | null; kept?: NoteBackup | null } = {}) {
  const server = { note: initial, mode: "ok" as "ok" | "offline" | "lost-answer" | "refuse" | "other-account", delay: 0 };
  const calls: { body: string; basedOn: string | null; leaving: boolean }[] = [];
  const tab = { kept };
  let version = 0;

  async function save(note: { body: string; basedOn: string | null }, leaving: boolean): Promise<ActionResult<NoteSaveResult>> {
    calls.push({ ...note, leaving });
    if (server.delay) await new Promise((resolve) => setTimeout(resolve, server.delay));
    if (server.mode === "offline") throw new Error("Failed to fetch");
    if (server.mode === "refuse") return { ok: false, error: "You're signed out." };
    if (server.mode === "other-account") return { ok: true, data: { status: "other-account" } };
    let result: NoteSaveResult;
    if (server.note && server.note.body !== note.body && server.note.savedAt !== note.basedOn) {
      result = { status: "conflict", note: server.note };
    } else {
      if (server.note?.body !== note.body) server.note = note.body ? { body: note.body, savedAt: `v${++version}` } : null;
      result = { status: "saved", savedAt: server.note?.savedAt ?? null };
    }
    if (server.mode === "lost-answer") throw new Error("The connection was reset");
    return { ok: true, data: result };
  }

  const autosave = createNoteAutosave({
    initial, save,
    backup: { read: () => tab.kept, write: (backup) => { tab.kept = backup; }, clear: () => { tab.kept = null; } },
  });
  autosave.start();
  return { autosave, server, calls, tab };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("note autosave", () => {
  it("waits for a pause in typing, but not forever", async () => {
    const { autosave, calls } = setup();
    autosave.edit("H");
    autosave.edit("Hello");
    expect(autosave.getState().status).toBe("saving");
    await wait(TYPING_PAUSE_MS - 1);
    expect(calls).toHaveLength(0);
    await wait(1);
    expect(calls).toEqual([{ body: "Hello", basedOn: null, leaving: false }]);
    expect(autosave.getState()).toMatchObject({ status: "saved", savedAt: "v1" });

    let text = "Hello";
    for (let elapsed = 0; elapsed < LONGEST_WAIT_MS; elapsed += 500) {
      autosave.edit((text += "!"));
      await wait(500);
    }
    expect(calls.length).toBe(2);
    await wait(TYPING_PAUSE_MS);
    expect(calls.at(-1)).toMatchObject({ body: text });
  });

  it("saves one version at a time and never loses what was typed meanwhile", async () => {
    const { autosave, server, calls, tab } = setup();
    server.delay = 3_000;
    autosave.edit("One");
    await wait(TYPING_PAUSE_MS);
    autosave.edit("One two");
    await wait(1_500);
    expect(calls).toHaveLength(1);
    expect(tab.kept).toEqual({ text: "One two", basedOn: null });
    await wait(1_500);
    expect(autosave.getState()).toMatchObject({ text: "One two", status: "saving", savedAt: "v1" });
    await wait(TYPING_PAUSE_MS + 3_000);
    expect(calls.map((call) => [call.body, call.basedOn])).toEqual([["One", null], ["One two", "v1"]]);
    expect(autosave.getState().status).toBe("saved");
    expect(autosave.hasUnsavedText()).toBe(false);
    expect(tab.kept).toBeNull();
  });

  it("keeps the text and retries with growing pauses while the connection or the server fails", async () => {
    const { autosave, server, calls, tab } = setup();
    server.mode = "offline";
    autosave.edit("Important");
    await wait(TYPING_PAUSE_MS);
    expect(autosave.getState()).toMatchObject({ text: "Important", status: "retrying", problem: null });
    expect(autosave.hasUnsavedText()).toBe(true);
    server.mode = "refuse";
    await wait(RETRY_DELAYS_MS[0]);
    expect(autosave.getState()).toMatchObject({ status: "retrying", problem: "You're signed out." });
    // Typing on doesn't turn into a burst of attempts.
    autosave.edit("Important idea");
    await wait(RETRY_DELAYS_MS[1] - 1);
    expect(calls).toHaveLength(2);
    server.mode = "ok";
    await wait(1);
    expect(server.note?.body).toBe("Important idea");
    expect(autosave.getState()).toMatchObject({ status: "saved", problem: null });
    expect(tab.kept).toBeNull();
  });

  it("saves at once on request, and right after coming back online", async () => {
    const { autosave, server, calls } = setup();
    autosave.edit("Leaving the field");
    autosave.flush();
    await wait(0);
    expect(server.note?.body).toBe("Leaving the field");
    autosave.flush();
    expect(calls).toHaveLength(1);
    server.mode = "offline";
    autosave.edit("Offline text");
    autosave.flush();
    await wait(0);
    server.mode = "ok";
    autosave.flush();
    await wait(0);
    expect(server.note?.body).toBe("Offline text");
  });

  it("doesn't mistake its own save for someone else's when the answer got lost", async () => {
    const { autosave, server } = setup();
    server.mode = "lost-answer";
    autosave.edit("First");
    await wait(TYPING_PAUSE_MS);
    autosave.edit("First and second");
    server.mode = "offline";
    await wait(RETRY_DELAYS_MS[0]);
    server.mode = "ok";
    await wait(RETRY_DELAYS_MS[1] + TYPING_PAUSE_MS);
    expect(autosave.getState()).toMatchObject({ status: "saved", other: null });
    expect(server.note?.body).toBe("First and second");
  });

  it("stops when someone else is signed in, keeps the text, and saves once the member is back", async () => {
    const { autosave, server, calls, tab } = setup();
    server.mode = "other-account";
    autosave.edit("Mine");
    await wait(TYPING_PAUSE_MS);
    expect(autosave.getState()).toMatchObject({ text: "Mine", status: "other-account" });
    autosave.edit("Mine, and more");
    await wait(600_000);
    expect(calls).toHaveLength(1);
    expect(autosave.getState()).toMatchObject({ text: "Mine, and more", status: "other-account" });
    expect(tab.kept?.text).toBe("Mine, and more");
    expect(autosave.hasUnsavedText()).toBe(true);
    server.mode = "ok";
    autosave.flush();
    await wait(0);
    expect(server.note?.body).toBe("Mine, and more");
    expect(autosave.getState().status).toBe("saved");
    expect(tab.kept).toBeNull();
  });

  it("shows both versions when the note changed elsewhere, and does what the member picks", async () => {
    for (const choice of ["mine", "other"] as const) {
      const { autosave, server, calls } = setup({ initial: { body: "Start", savedAt: "v0" } });
      server.note = { body: "From the phone", savedAt: "phone" };
      autosave.edit("From the laptop");
      await wait(TYPING_PAUSE_MS);
      expect(autosave.getState()).toMatchObject({ text: "From the laptop", status: "conflict", other: { body: "From the phone" } });
      autosave.edit("From the laptop, more");
      autosave.flush();
      await wait(60_000);
      expect(calls).toHaveLength(1);
      expect(server.note.body).toBe("From the phone");
      if (choice === "mine") autosave.keepMine();
      else autosave.takeOther();
      await wait(0);
      const expected = choice === "mine" ? "From the laptop, more" : "From the phone";
      expect(autosave.getState()).toMatchObject({ text: expected, status: "saved", other: null });
      expect(server.note.body).toBe(expected);
    }
  });

  it("pauses above the limit instead of cutting text off", async () => {
    const { autosave, calls, tab } = setup();
    const long = "x".repeat(NOTE_MAX + 1);
    autosave.edit(long);
    await wait(60_000);
    expect(calls).toHaveLength(0);
    expect(autosave.getState()).toMatchObject({ text: long, status: "too-long" });
    expect(tab.kept?.text).toBe(long);
    autosave.edit(long.slice(1));
    await wait(TYPING_PAUSE_MS);
    expect(autosave.getState().status).toBe("saved");
  });

  it("restores unsaved text after a reload, as a choice when the note changed since", async () => {
    const stored = { body: "Stored", savedAt: "v0" };
    const same = setup({ initial: stored, kept: { text: "Stored, plus unsaved words", basedOn: "v0" } });
    expect(same.autosave.getState().text).toBe("Stored, plus unsaved words");
    await wait(TYPING_PAUSE_MS);
    expect(same.server.note?.body).toBe("Stored, plus unsaved words");

    const changed = setup({ initial: stored, kept: { text: "Older unsaved words", basedOn: "before" } });
    expect(changed.autosave.getState()).toMatchObject({ text: "Older unsaved words", status: "conflict", other: stored });

    const saved = setup({ initial: stored, kept: { text: "Stored", basedOn: "before" } });
    expect(saved.autosave.getState()).toMatchObject({ text: "Stored", status: "saved" });
  });

  it("saves the rest when the member leaves, refreshes note lists once, and keeps a failed save in the tab", async () => {
    const { autosave, server, calls, tab } = setup();
    autosave.stop();
    expect(calls).toHaveLength(0);
    autosave.start();
    autosave.edit("Saved while reading");
    await wait(TYPING_PAUSE_MS);
    autosave.stop();
    await wait(0);
    expect(calls.map((call) => call.leaving)).toEqual([false, true]);
    autosave.stop();
    expect(calls).toHaveLength(2);

    autosave.start();
    autosave.edit("Typed just before leaving");
    autosave.stop();
    await wait(0);
    expect(calls).toHaveLength(3);
    expect(calls.at(-1)).toMatchObject({ body: "Typed just before leaving", leaving: true });

    autosave.start();
    server.mode = "offline";
    autosave.edit("Typed without a connection");
    autosave.stop();
    await wait(120_000);
    expect(calls).toHaveLength(4);
    expect(tab.kept?.text).toBe("Typed without a connection");
  });
});
