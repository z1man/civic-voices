import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyKey, deviceCopy, forgetOldCopies, forgetStoredCopy } from "../student/components/device-copy";
import {
  DraftSaver,
  RETRY_AFTER_MS,
  SAVE_AFTER_MS,
  SAVE_AT_LEAST_EVERY_MS,
  type Backup,
  type Kept,
  type SaveResult,
  type ServerText,
} from "../student/components/draft-saver";
import { BASED_ON_LIMIT, workVersion } from "../student/service";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-12T20:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const text = (body: string, savedAt: string | null = null, linkUrl: string | null = null): ServerText => ({
  body,
  linkUrl,
  version: workVersion({ body, linkUrl }),
  savedAt,
});
const EMPTY = text("");
type Sent = { body: string; linkUrl: string; basedOn: string[] };
const sleep = (ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : undefined);

/** Follows the server's rule: text is only replaced by an edit that builds on it. Failures can be switched on. */
function createServer(initial: ServerText = EMPTY) {
  const server = {
    stored: initial,
    sent: [] as Sent[],
    /** Answers instead of saving. */
    respond: null as null | (() => SaveResult | Promise<SaveResult>),
    /** Saves arrive, but their answers don't. */
    losesAnswers: false,
    /** How long a save, and then its answer, is on the way. */
    travel: (): number => 0,
    save: async (work: Sent): Promise<SaveResult> => {
      server.sent.push(work);
      if (server.respond) return server.respond();
      await sleep(server.travel());
      const next = text(work.body, new Date().toISOString(), work.linkUrl || null);
      const { stored } = server;
      if (stored.body && !work.basedOn.includes(stored.version) && stored.version !== next.version) {
        return { ok: true, data: { status: "conflict", stored } };
      }
      server.stored = next;
      const lost = server.losesAnswers;
      await sleep(server.travel());
      if (lost) throw new TypeError("Failed to fetch");
      return { ok: true, data: { status: "saved", version: next.version, savedAt: next.savedAt! } };
    },
  };
  return server;
}

/** The storage of one browser, for one student and assignment. */
function createDevice() {
  let list: Kept[] = [];
  const backup: Backup = {
    list: () => [...list],
    write: (kept) => {
      list = [kept, ...list.filter(({ id }) => id !== kept.id)];
    },
    remove: (gone) => {
      list = list.filter(({ id }) => id !== gone);
    },
  };
  return { backup, texts: () => list.map((kept) => kept.body) };
}

/** Opens the assignment: the page shows what the server has at that moment. */
function open(server = createServer(), device = createDevice()) {
  const saver = new DraftSaver({ initial: server.stored, backup: device.backup, save: server.save });
  saver.attach();
  return { saver, server, device, state: () => saver.getSnapshot().state };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** The same numbers for the same seed (mulberry32), so a failing run can be repeated. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

describe("autosave", () => {
  it("saves after a pause, and at least every few seconds while someone keeps typing", async () => {
    const { saver, server, state } = open();
    saver.edit({ body: "H" });
    expect(state()).toBe("unsaved");
    await wait(SAVE_AFTER_MS - 1);
    saver.edit({ body: "Hello" });
    await wait(SAVE_AFTER_MS - 1);
    expect(server.sent).toHaveLength(0);
    await wait(1);
    expect(server.sent).toEqual([{ body: "Hello", linkUrl: "", basedOn: [EMPTY.version] }]);
    expect(state()).toBe("saved");

    for (let typed = 0; typed < SAVE_AT_LEAST_EVERY_MS; typed += 1000) {
      saver.edit({ body: `Hello ${typed}` });
      await wait(1000);
    }
    expect(server.sent).toHaveLength(2);
    expect(server.sent[1].basedOn).toEqual([text("Hello").version]);
  });

  it("runs one save at a time and then saves what was typed meanwhile", async () => {
    const { saver, server, state } = open();
    let finish: (result: SaveResult) => void = () => {};
    server.respond = () => new Promise((resolve) => (finish = resolve));
    saver.edit({ body: "One" });
    await wait(SAVE_AFTER_MS);
    expect(state()).toBe("saving");
    saver.edit({ body: "One two" });
    await wait(60_000);
    expect(server.sent).toHaveLength(1);
    server.respond = null;
    server.stored = text("One");
    finish({ ok: true, data: { status: "saved", version: text("One").version, savedAt: new Date().toISOString() } });
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe("One two");
    expect(state()).toBe("saved");
  });

  it("doesn't send an unfinished link, and never loops over the way a finished one is written", async () => {
    const { saver, server, state } = open();
    saver.edit({ link: "https://docs" });
    await wait(SAVE_AFTER_MS * 2);
    expect(server.sent).toHaveLength(0);
    expect(state()).toBe("saved");
    saver.edit({ link: "https://docs.example.org" });
    await wait(60_000);
    expect(server.sent).toEqual([{ body: "", linkUrl: "https://docs.example.org/", basedOn: [EMPTY.version] }]);
    expect(saver.getSnapshot().text.link).toBe("https://docs.example.org");
  });
});

describe("when saving fails", () => {
  const offline = () => Promise.reject(new TypeError("Failed to fetch"));

  it("keeps the text on this device and tries again with growing pauses", async () => {
    const { saver, server, device, state } = open();
    server.respond = offline;
    saver.edit({ body: "Written offline" });
    await wait(SAVE_AFTER_MS);
    expect(state()).toBe("retrying");
    expect(device.texts()).toEqual(["Written offline"]);
    await wait(RETRY_AFTER_MS[0]);
    expect(server.sent).toHaveLength(2);
    // Typing doesn't restart the pause.
    saver.edit({ body: "Written offline, twice" });
    await wait(RETRY_AFTER_MS[1]);
    expect(server.sent).toHaveLength(3);
    server.respond = null;
    expect(await saver.flush()).toBe(true);
    expect(server.stored.body).toBe("Written offline, twice");
    expect(state()).toBe("saved");
    expect(device.texts()).toEqual([]);
  });

  it("counts as failing while it tries again, so leaving the page still asks", async () => {
    const { saver, server, state } = open();
    server.respond = offline;
    saver.edit({ body: "Written offline" });
    await wait(SAVE_AFTER_MS);
    server.respond = () => new Promise(() => {});
    void saver.flush();
    await wait(0);
    expect(state()).toBe("saving");
    expect(saver.getSnapshot().failing).toBe("retrying");
  });

  it("stops when the save is refused, until there is something new to try", async () => {
    const { saver, server, state } = open();
    server.respond = () => ({ ok: false, error: "You're signed out.", signedOut: true });
    saver.edit({ body: "Hi" });
    await wait(10 * 60_000);
    expect(server.sent).toHaveLength(1);
    expect(saver.getSnapshot()).toMatchObject({ state: "stopped", failing: "refused", error: "You're signed out.", signedOut: true });
    server.respond = null;
    saver.edit({ body: "Hi again" });
    await wait(SAVE_AFTER_MS);
    expect(state()).toBe("saved");
    expect(saver.getSnapshot().error).toBeNull();
  });

  it("saves once more when the editor closes, then leaves the rest to the copy on this device", async () => {
    const { saver, server, device } = open();
    server.respond = offline;
    saver.edit({ body: "Leaving now" });
    expect(await saver.detach()).toBe(false);
    await wait(10 * 60_000);
    expect(server.sent).toHaveLength(1);
    expect(device.texts()).toEqual(["Leaving now"]);

    server.respond = null;
    const later = open(server, device);
    expect(later.saver.getSnapshot()).toMatchObject({ text: { body: "Leaving now" }, restored: true, state: "unsaved" });
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe("Leaving now");
    expect(device.texts()).toEqual([]);
  });

  it("drops the copy when an edit is undone", () => {
    const { saver, device } = open();
    saver.edit({ body: "Oops" });
    expect(device.texts()).toEqual(["Oops"]);
    saver.edit({ body: "" });
    expect(device.texts()).toEqual([]);
  });

  it("recognizes its own save when only the answer got lost, now and on the next visit", async () => {
    const { saver, server, device, state } = open();
    server.losesAnswers = true;
    saver.edit({ body: "One" });
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe("One");
    expect(state()).toBe("retrying");
    // More was typed before the page heard back, and then the browser was closed.
    saver.edit({ body: "One two" });
    server.losesAnswers = false;

    const later = open(server, device);
    expect(later.saver.getSnapshot()).toMatchObject({ text: { body: "One two" }, restored: true, conflict: null });
    await wait(RETRY_AFTER_MS[0]);
    expect(server.stored.body).toBe("One two");
    expect(state()).toBe("saved");
    expect(later.state()).toBe("saved");
  });
});

describe("the same tab", () => {
  it("doesn't take the closed editor's last save for someone else's when the student is back before it arrived", async () => {
    const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
    server.travel = () => 750;
    const { saver, device } = open(server);
    saver.edit({ body: "Intro, one" });
    await wait(SAVE_AFTER_MS + 100);
    saver.edit({ body: "Intro, one, two" });
    const left = saver.detach();

    const back = open(server, device);
    expect(back.saver.getSnapshot()).toMatchObject({ text: { body: "Intro, one, two" }, restored: true });
    back.saver.edit({ body: "Intro, one, two, three" });
    await wait(60_000);
    // The page doesn't warn about text that the new editor has saved.
    expect(await left).toBe(true);
    expect(back.saver.getSnapshot()).toMatchObject({ state: "saved", conflict: null });
    expect(server.stored.body).toBe("Intro, one, two, three");
    expect(device.texts()).toEqual([]);
  });

  it("recognizes its own save after hours offline, also when a save can't name it anymore", async () => {
    const { saver, server, state } = open();
    server.losesAnswers = true;
    saver.edit({ body: "0" });
    await wait(SAVE_AFTER_MS);
    server.losesAnswers = false;
    server.respond = () => Promise.reject(new TypeError("Failed to fetch"));
    for (let n = 1; n <= 2 * BASED_ON_LIMIT; n++) {
      saver.edit({ body: `${saver.getSnapshot().text.body} ${n}` });
      await saver.flush();
      // Something the server got, but not one of the first or last saves.
      if (n === BASED_ON_LIMIT) server.stored = text(saver.getSnapshot().text.body, new Date().toISOString());
    }
    expect(Math.max(...server.sent.map(({ basedOn }) => basedOn.length))).toBe(BASED_ON_LIMIT);
    server.respond = null;
    await wait(60_000);
    expect(saver.getSnapshot()).toMatchObject({ state: "saved", conflict: null });
    expect(server.stored.body).toBe(saver.getSnapshot().text.body);
    expect(state()).toBe("saved");
  });

  it("never asks about the student's own text on a slow connection that loses answers", async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const random = createRandom(seed);
      const server = createServer();
      server.travel = () => random() * 1500;
      const device = createDevice();
      let page = open(server, device);
      let words = "";
      for (let step = 0; step < 25; step++) {
        const action = random();
        server.losesAnswers = random() < 0.2;
        if (action < 0.55) page.saver.edit({ body: (words += ` ${step}`) });
        else if (action < 0.75) {
          void page.saver.detach();
          await wait(random() * 1000);
          page = open(server, device);
        }
        await wait(random() * 2500);
        expect(page.saver.getSnapshot(), `seed ${seed}, step ${step}`).toMatchObject({ conflict: null, text: { body: words } });
      }
      server.losesAnswers = false;
      await wait(5 * 60_000);
      expect(server.stored.body, `seed ${seed}`).toBe(words);
      expect(device.texts(), `seed ${seed}`).toEqual([]);
    }
  });
});

describe("two tabs in one browser", () => {
  it("keeps what the second tab wrote when the first one still waits for an answer", async () => {
    const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
    const first = open(server);
    const { device } = first;
    open(server).saver.edit({ body: "From the phone" });
    first.saver.edit({ body: "Intro, first tab" });
    await wait(SAVE_AFTER_MS);
    expect(first.state()).toBe("conflict");

    const second = open(server, device);
    second.saver.edit({ body: "Intro, first tab, and a page from the second" });
    expect(await second.saver.detach()).toBe(false);
    // The first tab comes to the front, and the student settles its question there.
    await first.saver.flush();
    first.saver.takeStored();
    expect(device.texts()).toEqual(["Intro, first tab, and a page from the second"]);
    expect(open(server, device).saver.getSnapshot()).toMatchObject({ state: "conflict", text: { body: "Intro, first tab, and a page from the second" } });
  });

  it("doesn't ask about the text a second tab picked up before the first one had saved it", async () => {
    const first = open(createServer(text("Intro", "2027-01-12T19:00:00.000Z")));
    const { server, device } = first;
    first.saver.edit({ body: "Intro, one" });
    const second = open(server, device);
    await first.saver.flush();
    second.saver.edit({ body: "Intro, one, two" });
    await wait(SAVE_AFTER_MS);
    expect(second.state()).toBe("saved");
    expect(server.stored.body).toBe("Intro, one, two");
  });

  it("stops asking in the other tab once both texts are the same, and asks about a rejected text only once", async () => {
    const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
    const first = open(server);
    const { device } = first;
    open(server).saver.edit({ body: "From the phone" });
    first.saver.edit({ body: "Intro, laptop" });
    await wait(SAVE_AFTER_MS);
    const second = open(server, device);
    await wait(1000);
    second.saver.keepMine();
    await wait(0);
    expect(server.stored.body).toBe("Intro, laptop");
    expect(first.saver.adopt(server.stored)).toBe(false);
    expect(first.saver.getSnapshot()).toMatchObject({ state: "saved", conflict: null, text: { body: "Intro, laptop" } });
    expect(device.texts()).toEqual([]);

    // Both tabs keep the same words, and the student decides against them in one.
    open(server).saver.edit({ body: "Intro, laptop, phone again" });
    await wait(SAVE_AFTER_MS);
    first.saver.edit({ body: "Intro, laptop, other" });
    await wait(SAVE_AFTER_MS);
    await open(server, device).saver.detach();
    await first.saver.flush();
    expect(device.texts()).toHaveLength(2);
    first.saver.takeStored();
    expect(device.texts()).toEqual([]);
  });

  it("never loses a word the student didn't give up", async () => {
    for (let seed = 1; seed <= 150; seed++) {
      const random = createRandom(seed);
      const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
      server.travel = () => (random() < 0.5 ? 0 : random() * 1500);
      const device = createDevice();
      const tabs: (DraftSaver | null)[] = [open(server, device).saver, null];
      const typed: string[] = [];
      const givenUp = new Set<string>();
      const giveUp = (from: string, kept: string) => from.split(" ").forEach((word) => kept.split(" ").includes(word) || givenUp.add(word));
      for (let step = 0; step < 40; step++) {
        const index = random() < 0.5 ? 0 : 1;
        const tab = tabs[index];
        const action = random();
        if (!tab) {
          tabs[index] = open(server, device).saver;
        } else if (action < 0.45) {
          typed.push(`w${step}`);
          tab.edit({ body: `${tab.getSnapshot().text.body} w${step}` });
        } else if (action < 0.6) {
          // The student switches to this tab, and the page is refreshed.
          void tab.flush().then(() => tab.adopt(server.stored));
        } else if (action < 0.75) {
          void tab.detach();
          tabs[index] = null;
        } else {
          const { conflict, text: here } = tab.getSnapshot();
          if (conflict && action < 0.87) {
            giveUp(conflict.body, here.body);
            tab.keepMine();
          } else if (conflict) {
            giveUp(here.body, conflict.body);
            tab.takeStored();
          }
        }
        await wait(random() * 2000);
      }
      tabs.forEach((tab) => void tab?.detach());
      await wait(60_000);
      const kept = [server.stored.body, ...device.texts()].join(" ").split(" ");
      expect(typed.filter((word) => !kept.includes(word) && !givenUp.has(word)), `seed ${seed}`).toEqual([]);
    }
  });
});

describe("two devices", () => {
  const PHONE = "Eight hundred words from the phone";

  /** The laptop has "Intro" open while the student writes on the phone. */
  async function laptopLeftOpen() {
    const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
    const laptop = open(server);
    const phone = open(server);
    phone.saver.edit({ body: PHONE });
    await wait(SAVE_AFTER_MS);
    return { ...laptop, phone };
  }

  it("never lets an old tab replace newer work, also when the student leaves without choosing", async () => {
    const { saver, server, device } = await laptopLeftOpen();
    saver.edit({ body: "Intro x" });
    expect(await saver.detach()).toBe(false);
    await wait(10 * 60_000);
    expect(server.stored.body).toBe(PHONE);

    for (let visit = 0; visit < 2; visit++) {
      const later = open(server, device);
      expect(later.saver.getSnapshot()).toMatchObject({ state: "conflict", text: { body: "Intro x" }, conflict: { body: PHONE } });
      // Typing on is kept here, but not sent.
      later.saver.edit({ body: "Intro x" });
      await wait(10 * 60_000);
      expect(await later.saver.detach()).toBe(false);
      expect(server.stored.body).toBe(PHONE);
      expect(device.texts()).toEqual(["Intro x"]);
    }
  });

  it("replaces the stored text only once the student chose the one in the editor, and can go back", async () => {
    const { saver, server, device, state } = await laptopLeftOpen();
    saver.edit({ body: "Intro, rewritten" });
    await wait(SAVE_AFTER_MS);
    expect(state()).toBe("conflict");
    expect(server.stored.body).toBe(PHONE);
    saver.keepMine();
    await wait(0);
    expect(server.stored.body).toBe("Intro, rewritten");
    expect(saver.getSnapshot()).toMatchObject({ state: "saved", conflict: null, aside: { body: PHONE } });
    expect(device.texts()).toEqual([]);
    saver.swap();
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe(PHONE);
    expect(saver.getSnapshot().aside).toMatchObject({ body: "Intro, rewritten" });
  });

  it("changes nothing on the server when the student chose the stored text, and can go back", async () => {
    const { saver, server, device } = await laptopLeftOpen();
    saver.edit({ body: "Intro, rewritten" });
    await wait(SAVE_AFTER_MS);
    const saves = server.sent.length;
    saver.takeStored();
    await wait(10 * 60_000);
    expect(server.sent).toHaveLength(saves);
    expect(saver.getSnapshot()).toMatchObject({ state: "saved", text: { body: PHONE }, aside: { body: "Intro, rewritten" } });
    expect(device.texts()).toEqual([]);
    saver.swap();
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe("Intro, rewritten");
  });

  it("asks again when the other version moved on, and shows its newest state", async () => {
    const { saver, server, phone } = await laptopLeftOpen();
    saver.edit({ body: "Intro x" });
    await wait(SAVE_AFTER_MS);
    phone.saver.edit({ body: `${PHONE}, and more` });
    await wait(SAVE_AFTER_MS);
    saver.keepMine();
    await wait(0);
    expect(server.stored.body).toBe(`${PHONE}, and more`);
    expect(saver.getSnapshot()).toMatchObject({ state: "conflict", conflict: { body: `${PHONE}, and more` } });

    phone.saver.edit({ body: "The end" });
    await wait(SAVE_AFTER_MS);
    expect(saver.adopt(server.stored)).toBe(false);
    expect(saver.getSnapshot()).toMatchObject({ text: { body: "Intro x" }, conflict: { body: "The end" } });
  });

  it("takes over newer text only when nothing here is unsaved", async () => {
    const { saver, server } = await laptopLeftOpen();
    expect(saver.adopt(text("Older still", "2027-01-12T18:00:00.000Z"))).toBe(false);
    expect(saver.getSnapshot().text.body).toBe("Intro");
    expect(saver.adopt(server.stored)).toBe(true);
    expect(saver.getSnapshot().text.body).toBe(PHONE);
    saver.edit({ body: "Mine" });
    expect(saver.adopt(text("From the phone again", "2027-01-12T23:00:00.000Z"))).toBe(false);
    expect(saver.getSnapshot().text.body).toBe("Mine");
  });

  it("shows the stored text when turning in finds this page out of date", async () => {
    const { saver, server } = await laptopLeftOpen();
    saver.meet(server.stored);
    expect(saver.getSnapshot()).toMatchObject({ text: { body: PHONE }, aside: { body: "Intro" }, state: "saved", conflict: null });
    expect(saver.current()).toEqual({ body: PHONE, linkUrl: "", basedOn: [server.stored.version] });
  });

  it("saves nothing over work that was turned in", async () => {
    const { saver, server, device } = open();
    saver.edit({ body: "Final" });
    saver.finish();
    saver.edit({ body: "Too late" });
    expect(await saver.detach()).toBe(true);
    await wait(60_000);
    expect(server.sent).toHaveLength(0);
    expect(device.texts()).toEqual([]);
  });
});

describe("the copy on this device", () => {
  const maya = { userId: "maya", assignmentId: "essay" };
  const leo = { userId: "leo", assignmentId: "essay" };
  const copy = (body: string, id = "tab"): Kept => ({ id, body, link: "", basedOn: ["v0"], at: Date.now() });
  const bodies = (ref: typeof maya) =>
    deviceCopy(ref)
      .list()
      .map((kept) => kept.body);

  /** Only its keys are enumerable, like in a browser. */
  function useStorage(): Record<string, string> {
    const data: Record<string, string> = {};
    Object.defineProperties(data, {
      getItem: { value: (key: string) => data[key] ?? null },
      setItem: { value: (key: string, value: string) => void (data[key] = value) },
      removeItem: { value: (key: string) => void delete data[key] },
    });
    vi.stubGlobal("window", { localStorage: data });
    return data;
  }

  it("is only ever offered to the account that wrote it", () => {
    useStorage();
    deviceCopy(maya).write(copy("Maya's words"));
    expect(bodies(leo)).toEqual([]);
    deviceCopy(leo).remove("tab");
    expect(bodies(maya)).toEqual(["Maya's words"]);
  });

  it("is gone after 48 hours, whoever opens a class page next", async () => {
    const storage = useStorage();
    storage["another-module"] = "stays";
    deviceCopy(maya).write(copy("Two days ago"));
    await wait(47 * 3_600_000);
    deviceCopy(leo).write(copy("An hour ago"));
    forgetOldCopies();
    expect(bodies(maya)).toEqual(["Two days ago"]);
    await wait(3_600_000);
    forgetOldCopies();
    expect(Object.keys(storage)).toEqual(["another-module", copyKey(leo)]);
  });

  it("keeps the text of every tab until that text is stored", async () => {
    const storage = useStorage();
    const server = createServer(text("Intro", "2027-01-12T19:00:00.000Z"));
    const tab = () => open(server, { backup: deviceCopy(maya), texts: () => bodies(maya) }).saver;
    const first = tab();
    const second = tab();
    second.edit({ body: "Intro and a page" });
    await wait(SAVE_AFTER_MS);
    first.edit({ body: "Intro, from the forgotten tab" });
    await wait(SAVE_AFTER_MS);
    second.edit({ body: "Intro and two pages" });
    await wait(SAVE_AFTER_MS);
    expect(server.stored.body).toBe("Intro and two pages");
    expect(bodies(maya)).toEqual(["Intro, from the forgotten tab"]);

    // Turned in as it is on another device: the same text isn't needed here anymore.
    forgetStoredCopy(maya, { body: "Something else", linkUrl: null });
    expect(bodies(maya)).toHaveLength(1);
    forgetStoredCopy(maya, { body: "Intro, from the forgotten tab", linkUrl: null });
    expect(storage).toEqual({});
  });
});
