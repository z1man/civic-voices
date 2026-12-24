import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DraftAutosave, type Backup, type Kept, type SaveOptions, type SaveReply, type SaveRequest } from "../autosave";
import type { DraftSnapshot } from "../types";

const SERVER: DraftSnapshot = {
  title: "Shade",
  body: "Start.",
  genre: "persuasive",
  wordTarget: null,
  revision: 3,
  wordCount: 1,
  savedAt: "2027-01-05T20:00:00.000Z",
};

type Call = SaveOptions & { body: string; revision: number; answer: (reply: SaveReply) => void; drop: () => void };

/** A stand-in for the server: answers each save by hand, or automatically. */
function setup(options: { auto?: boolean; stored?: Kept | null; editor?: string } = {}) {
  const calls: Call[] = [];
  let revision = SERVER.revision;
  let kept = options.stored ?? null;
  const backup: Backup = { read: () => kept, write: (value) => void (kept = value), clear: () => void (kept = null) };
  const save: SaveRequest = (text, base, sent) =>
    new Promise((resolve, reject) => {
      const drop = () => reject(new TypeError("Failed to fetch"));
      sent.signal.addEventListener("abort", drop);
      calls.push({ ...sent, body: text.body, revision: base, answer: resolve, drop });
      if (options.auto) resolve({ kind: "saved", revision: ++revision, savedAt: "2027-01-05T20:01:00.000Z" });
    });
  const autosave = new DraftAutosave({ snapshot: SERVER, editor: options.editor ?? "first", save, backup });
  return { autosave, calls, backup: () => kept, state: () => autosave.getState() };
}

const saved = (revision: number): SaveReply => ({ kind: "saved", revision, savedAt: "2027-01-05T20:02:00.000Z" });
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("saving while someone types", () => {
  it("waits for a pause, then sends the newest text once", async () => {
    const { autosave, calls, state } = setup({ auto: true });
    for (const body of ["S", "Sh", "Sha"]) {
      autosave.edit({ body });
      await tick(500);
    }
    expect(calls).toHaveLength(0);
    expect(state().status).toBe("saving");
    await tick(1200);
    expect(calls).toMatchObject([{ body: "Sha", revision: 3 }]);
    expect(state()).toMatchObject({ status: "saved", revision: 4 });
  });

  it("doesn't wait forever when the typing never pauses", async () => {
    const { autosave, calls } = setup({ auto: true });
    for (let index = 0; index < 22; index += 1) {
      autosave.edit({ body: `Word ${index}` });
      await tick(500);
    }
    expect(calls).toHaveLength(1);
  });

  it("sends one save at a time and follows up with what was typed meanwhile", async () => {
    const { autosave, calls, state, backup } = setup();
    autosave.edit({ body: "One" });
    await tick(1200);
    autosave.edit({ body: "One two" });
    await tick(5000);
    expect(calls).toHaveLength(1);
    calls[0].answer(saved(4));
    await tick(0);
    expect(state()).toMatchObject({ status: "saving", revision: 4, text: { body: "One two" } });
    expect(backup()).toMatchObject({ revision: 4, text: { body: "One two" } });
    await tick(1200);
    expect(calls[1]).toMatchObject({ body: "One two", revision: 4 });
    calls[1].answer(saved(5));
    await tick(0);
    expect(state().status).toBe("saved");
    expect(backup()).toBeNull();
  });

  it("has nothing to save when the change was undone", async () => {
    const { autosave, calls, state } = setup({ auto: true });
    autosave.edit({ body: "Start. Oops" });
    autosave.edit({ body: "Start." });
    await tick(20_000);
    expect(calls).toHaveLength(0);
    expect(state().status).toBe("saved");
  });

  it("flushes on demand and reports whether everything is safe", async () => {
    const { autosave, calls } = setup();
    autosave.edit({ body: "One" });
    const flushed = autosave.flush();
    autosave.edit({ body: "One two" });
    calls[0].answer(saved(4));
    await tick(0);
    // Flushing doesn't stop at the first save: the words typed since go out right away.
    expect(calls[1]).toMatchObject({ body: "One two", revision: 4 });
    calls[1].answer(saved(5));
    expect(await flushed).toBe(true);
    expect(await autosave.flush()).toBe(true);
    expect(calls).toHaveLength(2);
  });
});

describe("when saving fails", () => {
  it("keeps the text, retries with longer pauses, and recovers with the newest words", async () => {
    const { autosave, calls, state, backup } = setup();
    autosave.edit({ body: "Precious" });
    await tick(1200);
    calls[0].drop();
    await tick(0);
    expect(state()).toMatchObject({ status: "error", retrying: true, message: "No connection right now." });
    expect(autosave.hasUnsavedText()).toBe(true);
    autosave.edit({ body: "Precious words" });
    expect(backup()).toMatchObject({ text: { body: "Precious words" } });
    await tick(1900);
    expect(calls).toHaveLength(1);
    await tick(100);
    expect(calls[1]).toMatchObject({ body: "Precious words", revision: 3 });
    calls[1].drop();
    await tick(4900);
    expect(calls).toHaveLength(2);
    await tick(100);
    calls[2].answer(saved(4));
    await tick(0);
    expect(state()).toMatchObject({ status: "saved", message: null, retrying: false });
    expect(backup()).toBeNull();
  });

  it("knows when leaving could lose words, also while another try is on its way", async () => {
    const { autosave, calls, state } = setup();
    autosave.edit({ body: "Precious" });
    expect(autosave.isStuck()).toBe(false);
    await tick(1200);
    calls[0].drop();
    await tick(0);
    expect(autosave.isStuck()).toBe(true);
    // Leaving the field tries again at once. The status doesn't jump to "Saving…" and back for that.
    void autosave.flush();
    expect(calls).toHaveLength(2);
    expect(state()).toMatchObject({ status: "error", retrying: true });
    expect(autosave.isStuck()).toBe(true);
    calls[1].drop();
    await tick(0);
    // The writer's own "Try again" does show it.
    void autosave.retry();
    expect(state()).toMatchObject({ status: "saving", message: null });
    expect(autosave.isStuck()).toBe(true);
    autosave.edit({ body: "Precious words" });
    calls[2].answer(saved(4));
    await tick(0);
    expect(state()).toMatchObject({ status: "saving", revision: 4 });
    expect(autosave.isStuck()).toBe(false);
  });

  it("respects the server's pause, and doesn't hammer a refusal that won't fix itself", async () => {
    const { autosave, calls, state } = setup();
    autosave.edit({ body: "Too fast" });
    await tick(1200);
    calls[0].answer({ kind: "failed", message: "Slow down.", retry: true, retryAfterMs: 60_000 });
    await tick(59_000);
    expect(calls).toHaveLength(1);
    await tick(1000);
    calls[1].answer({ kind: "failed", message: "You're signed out.", retry: false });
    await tick(300_000);
    expect(calls).toHaveLength(2);
    expect(state()).toMatchObject({ status: "error", retrying: false, message: "You're signed out." });
    // The next change tries again, and so does the writer's own "Try again".
    autosave.edit({ body: "Signed in again" });
    await tick(1200);
    calls[2].answer(saved(4));
    await tick(0);
    expect(state().status).toBe("saved");
  });

  it("gives up on a save that is never answered, so the next ones get through", async () => {
    const { autosave, calls, state } = setup();
    autosave.edit({ body: "One" });
    void autosave.flush(true);
    await tick(19_000);
    expect(state().status).toBe("saving");
    await tick(1000);
    expect(state()).toMatchObject({ status: "error", retrying: true });
    await tick(2000);
    expect(calls).toMatchObject([{ number: 1, closing: true }, { body: "One", number: 2 }]);
    calls[1].answer(saved(4));
    await tick();
    expect(state()).toMatchObject({ status: "saved", revision: 4 });
  });
});

describe("closing the page", () => {
  it("sends the newest words at once when an older save is still on its way", async () => {
    const { autosave, calls, state, backup } = setup();
    autosave.edit({ body: "One" });
    await tick(1200);
    autosave.edit({ body: "One two" });
    const closed = autosave.flush(true);
    // Closing a tab fires several events. The words go out once.
    void autosave.flush(true);
    expect(calls).toMatchObject([
      { body: "One", number: 1, closing: false },
      { body: "One two", number: 2, closing: true },
    ]);
    // The tab stays open after all, and the answers arrive in the wrong order: the older one changes nothing any more.
    calls[1].answer(saved(5));
    expect(await closed).toBe(true);
    calls[0].answer({ kind: "failed", message: "Overtaken.", retry: false });
    await tick(60_000);
    expect(state()).toMatchObject({ status: "saved", revision: 5, text: { body: "One two" } });
    expect(backup()).toBeNull();
    expect(calls).toHaveLength(2);
  });

  it("repeats a save that would be dropped together with the page, and sends nothing when all is saved", async () => {
    const { autosave, calls, state } = setup();
    void autosave.flush(true);
    expect(calls).toHaveLength(0);
    autosave.edit({ body: "One" });
    await tick(1200);
    void autosave.flush(true);
    expect(calls).toMatchObject([{ body: "One", closing: false }, { body: "One", closing: true }]);
    calls[0].answer(saved(4));
    await tick();
    expect(state().status).toBe("saving");
    calls[1].answer(saved(4));
    await tick();
    expect(state()).toMatchObject({ status: "saved", revision: 4 });
  });

  it("brings back the words that didn't make it, and names the saves of the lost page", async () => {
    const lost = setup();
    lost.autosave.edit({ body: "Typed" });
    await tick(1200);
    lost.autosave.edit({ body: "Typed before the reload." });

    // The page that comes up has the older save already, or not yet: the server knows, so ask it right away.
    const back = setup({ stored: lost.backup(), editor: "second" });
    expect(back.autosave.recover()).toBe(true);
    expect(back.state()).toMatchObject({ status: "saving", text: { body: "Typed before the reload." } });
    expect(back.calls).toMatchObject([{ body: "Typed before the reload.", revision: 3, number: 1, continues: ["first:1"] }]);
    // Reloaded again before the answer: both pages may have stored something.
    expect(back.backup()).toMatchObject({ saves: ["first:1", "second:1"] });
    back.calls[0].answer(saved(5));
    await tick();
    back.autosave.edit({ body: "Typed before the reload. And after." });
    await tick(1200);
    expect(back.calls[1]).toMatchObject({ revision: 5, continues: [] });
  });

  it("asks when the text was changed somewhere else meanwhile, and has nothing to bring back when it was saved", async () => {
    const text = { title: "Shade", body: "Typed before the crash.", genre: "persuasive" as const, wordTarget: null };
    const older = setup({ stored: { revision: 2, text, saves: ["lost:4"] } });
    expect(older.autosave.recover()).toBe(true);
    older.calls[0].answer({ kind: "conflict", current: SERVER });
    await tick();
    expect(older.state()).toMatchObject({ status: "conflict", conflict: { body: "Start." }, text: { body: "Typed before the crash." } });

    const clean = setup({ stored: { revision: 1, text: { ...text, body: "Start." }, saves: ["lost:4"] } });
    expect(clean.autosave.recover()).toBe(false);
    expect(clean.backup()).toBeNull();
  });
});

describe("two tabs", () => {
  const other: DraftSnapshot = { ...SERVER, revision: 8, body: "From my laptop." };

  it("stops saving when the server has newer text, until the writer chooses", async () => {
    const { autosave, calls, state } = setup();
    autosave.edit({ body: "From my phone." });
    await tick(1200);
    calls[0].answer({ kind: "conflict", current: other });
    await tick(0);
    autosave.edit({ body: "From my phone. More." });
    await tick(60_000);
    expect(calls).toHaveLength(1);
    expect(state()).toMatchObject({ status: "conflict", conflict: other, text: { body: "From my phone. More." } });
    expect(await autosave.flush()).toBe(false);
    autosave.adopt({ ...other, revision: 9, body: "From my phone. More." });
    expect(state()).toMatchObject({ status: "saved", revision: 9, conflict: null });
  });

  it("shows newer text from another device by itself only when nothing here is unsaved", async () => {
    const quiet = setup();
    expect(quiet.autosave.reconcile(other)).toBe(true);
    expect(quiet.state()).toMatchObject({ status: "saved", revision: 8, text: { body: "From my laptop." } });
    expect(quiet.autosave.reconcile({ ...SERVER, revision: 7, body: "Old page render." })).toBe(false);
    expect(quiet.state().text.body).toBe("From my laptop.");

    // The same words as on screen: an own save whose answer got lost. Nothing to announce.
    const lost = setup();
    lost.autosave.edit({ body: "From my laptop." });
    expect(lost.autosave.reconcile(other)).toBe(false);
    expect(lost.state()).toMatchObject({ status: "saved", revision: 8 });

    const busy = setup();
    busy.autosave.edit({ body: "Unsaved here." });
    expect(busy.autosave.reconcile(other)).toBe(false);
    // Only the server knows whether that text was this tab's own. The next save asks, still based on the older text.
    expect(busy.state()).toMatchObject({ status: "saving", text: { body: "Unsaved here." } });
    await tick(1200);
    expect(busy.calls[0]).toMatchObject({ body: "Unsaved here.", revision: 3 });
  });

  it("doesn't mistake its own save for another tab when the page re-renders before the answer arrives", async () => {
    const { autosave, calls, state } = setup();
    autosave.edit({ body: "Mine." });
    await tick(1200);
    autosave.edit({ body: "Mine. And more." });
    autosave.reconcile({ ...SERVER, revision: 4, body: "Mine." });
    calls[0].answer(saved(4));
    await tick(0);
    expect(state()).toMatchObject({ status: "saving", conflict: null, text: { body: "Mine. And more." } });
  });
});
