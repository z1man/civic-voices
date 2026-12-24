/**
 * Autosave for the editor, without React or the network, so every failure can be tested.
 *
 * - Waits for a pause in typing (never longer than `maxWaitMs`), then sends one save at a time.
 * - A failed save is retried with growing pauses. What was typed stays on screen and in a per-tab backup. The status stays
 *   "error" until a save works, so it doesn't flicker (or talk to screen readers) on every try.
 * - Every save names the revision it is based on. When the server has newer text (another tab or device), saving
 *   stops and the writer chooses, so nothing is overwritten silently.
 * - When the page closes during a save, the newest words go out right away in a second one. Saves are numbered, so the
 *   server drops one that arrives after a newer one, and only the answer to the newest one counts here.
 */
import { formatSaveId, MAX_LOST_PAGES, sameText, type DraftSnapshot, type DraftText } from "./types";

export type SaveReply =
  | { kind: "saved"; revision: number; savedAt: string }
  | { kind: "conflict"; current: DraftSnapshot }
  /** `retry`: try again by itself (network trouble). Otherwise wait for the next change or "Try again". */
  | { kind: "failed"; message: string; retry: boolean; retryAfterMs?: number };

export type SaveOptions = {
  /** The page may be gone in a moment, so the request has to outlive it. */
  closing: boolean;
  /** Rises with every save. */
  number: number;
  /** After a reload: the newest saves of the lost pages (`formatSaveId`), until one of this page worked. */
  continues: string[];
  /** Aborted when no answer comes in time. */
  signal: AbortSignal;
};

export type SaveRequest = (text: DraftText, revision: number, options: SaveOptions) => Promise<SaveReply>;

export type AutosaveState = {
  text: DraftText;
  /** The server revision the text is based on. */
  revision: number;
  status: "saved" | "saving" | "error" | "conflict";
  /** What went wrong, in plain words (status "error"). */
  message: string | null;
  /** Trying again without being asked. */
  retrying: boolean;
  savedAt: string;
  /** The newer text on the server (status "conflict"). */
  conflict: DraftSnapshot | null;
};

/** Unsaved text, the revision it is based on, and the newest save of every page that worked on it (`formatSaveId`). */
export type Kept = { revision: number; text: DraftText; saves: string[] };

/** Where unsaved text survives a reload or a crash of this tab. */
export type Backup = {
  read(): Kept | null;
  write(value: Kept): void;
  clear(): void;
};

/** A save without an answer yet. */
type Sent = { number: number; text: DraftText; closing: boolean; answered: Promise<boolean> };

export type AutosaveOptions = {
  snapshot: DraftSnapshot;
  /** Random id of this editor. */
  editor: string;
  save: SaveRequest;
  backup?: Backup;
  /** Called with the newest text the server has confirmed. */
  onSaved?: (snapshot: DraftSnapshot) => void;
  delayMs?: number;
  maxWaitMs?: number;
  /** A save without an answer after this time counts as failed, so it never holds up the next one. */
  answerMs?: number;
  retryMs?: readonly number[];
};

const textOf = ({ title, body, genre, wordTarget }: DraftText): DraftText => ({ title, body, genre, wordTarget });
const NO_BACKUP: Backup = { read: () => null, write: () => {}, clear: () => {} };

export class DraftAutosave {
  private state: AutosaveState;
  /** What the server has, as far as this tab knows. */
  private base: DraftSnapshot;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Oldest first. One at a time, plus a second one when the page closes meanwhile. */
  private sent: Sent[] = [];
  private lastNumber = 0;
  /** The newest save that was answered. Late answers to older ones don't change anything any more. */
  private answeredNumber = 0;
  private continues: string[] = [];
  private waitingSince: number | null = null;
  private attempts = 0;
  /** The last try failed, and nothing has been saved since. */
  private failing = false;
  /** Server text that arrived while a save was on its way (it may simply be that save). */
  private arrived: DraftSnapshot | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly options: Required<Omit<AutosaveOptions, "snapshot">>;

  constructor({ snapshot, ...options }: AutosaveOptions) {
    this.options = {
      backup: NO_BACKUP,
      onSaved: () => {},
      delayMs: 1200,
      maxWaitMs: 10_000,
      answerMs: 20_000,
      retryMs: [2000, 5000, 10_000, 20_000, 30_000],
      ...options,
    };
    this.base = snapshot;
    this.state = {
      text: textOf(snapshot),
      revision: snapshot.revision,
      status: "saved",
      message: null,
      retrying: false,
      savedAt: snapshot.savedAt,
      conflict: null,
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = (): AutosaveState => this.state;

  /** An open editor shows this text (and how saving goes). */
  isOnScreen(): boolean {
    return this.listeners.size > 0;
  }

  hasUnsavedText(): boolean {
    return !sameText(this.state.text, this.base);
  }

  /** Leaving now could lose words: saving keeps failing, or waits until the writer has chosen a text. */
  isStuck(): boolean {
    return this.hasUnsavedText() && (this.failing || this.state.status === "conflict");
  }

  /** The writer changed something. */
  edit(change: Partial<DraftText>): void {
    const text = { ...this.state.text, ...change };
    if (sameText(text, this.state.text)) return;
    this.update({ text });
    if (!this.hasUnsavedText() && !this.waitingFor() && this.state.status !== "conflict") {
      // Typed something and took it back: nothing to save.
      this.settleSaved();
      return;
    }
    this.keep();
    // While the writer has to choose, or a retry is planned, more typing doesn't change the plan.
    if (this.state.status === "conflict" || (this.state.status === "error" && this.state.retrying)) return;
    if (this.state.status !== "error") this.update({ status: "saving", message: null });
    if (!this.waitingFor()) this.schedule();
  }

  /** Save now. True once everything typed so far is on the server. With `closing`, the page may be gone in a moment. */
  async flush(closing = false): Promise<boolean> {
    if (closing) this.sendBeforeClosing();
    while (this.waitingFor() || this.hasUnsavedText()) {
      if (this.state.status === "conflict") return false;
      if (!(await (this.waitingFor()?.answered ?? this.send(closing)))) return false;
    }
    return true;
  }

  /** For a save that takes another way (settling a conflict), so late autosaves are recognized as older. */
  nextNumber(): number {
    this.lastNumber += 1;
    return this.lastNumber;
  }

  /** The writer pressed "Try again", so show that something is happening. */
  retry(): Promise<boolean> {
    this.update({ status: "saving", message: null, retrying: false });
    return this.flush();
  }

  /**
   * Text that came from the server by another route: the page re-rendered, or this tab looked again after being in the
   * background. Newer text replaces what is on screen only when nothing here is unsaved. Returns true if it did.
   * Otherwise the next save finds out: only the server knows whether that newer text is an own save whose answer got lost.
   */
  reconcile(server: DraftSnapshot): boolean {
    if (server.revision <= this.base.revision) return false;
    if (this.waitingFor()) {
      this.arrived = server;
      return false;
    }
    const known = sameText(this.state.text, server);
    if (known || !this.hasUnsavedText()) {
      this.adopt(server);
      return !known;
    }
    if (this.state.status === "conflict") this.stopFor(server);
    return false;
  }

  /** Show this server text and continue from it (after a restore, or once a conflict is settled). */
  adopt(server: DraftSnapshot): void {
    this.clearTimer();
    this.base = server;
    this.arrived = null;
    this.continues = [];
    this.answeredNumber = this.lastNumber;
    this.update({ text: textOf(server), revision: server.revision, savedAt: server.savedAt });
    this.settleSaved();
  }

  /**
   * Bring back text that this tab never managed to save, e.g. after a crash or a reload. Returns true if there was any.
   * It is sent at once, as based on what the lost page knew: the server can tell that page's own late saves from
   * someone else's newer text.
   */
  recover(): boolean {
    const kept = this.options.backup.read();
    if (!kept || this.hasUnsavedText() || this.waitingFor()) return false;
    if (sameText(kept.text, this.base)) {
      this.options.backup.clear();
      return false;
    }
    this.base = { ...this.base, revision: kept.revision };
    this.continues = kept.saves;
    this.update({ text: kept.text, revision: kept.revision });
    void this.send(false);
    return true;
  }

  /** The newest save, while its answer is still to come. */
  private waitingFor(): Sent | null {
    const newest = this.sent.at(-1);
    return newest && newest.number > this.answeredNumber ? newest : null;
  }

  /**
   * The browser drops ordinary requests together with the page, and the save on its way may have older words. So the
   * text goes out as it is now, in a request that outlives the page. Not twice: closing a tab fires several events.
   */
  private sendBeforeClosing(): void {
    if (this.state.status === "conflict") return;
    const newest = this.waitingFor();
    const safe = newest ? newest.closing && sameText(newest.text, this.state.text) : !this.hasUnsavedText();
    if (!safe) void this.send(true);
  }

  private keep(): void {
    const { editor, backup } = this.options;
    const saves = [...this.continues, formatSaveId({ editor, number: this.lastNumber })].slice(-MAX_LOST_PAGES);
    backup.write({ revision: this.base.revision, text: this.state.text, saves });
  }

  private stopFor(server: DraftSnapshot): void {
    this.clearTimer();
    this.failing = false;
    this.update({ status: "conflict", conflict: server, message: null, retrying: false });
  }

  private settleSaved(): void {
    this.clearTimer();
    this.waitingSince = null;
    this.attempts = 0;
    this.failing = false;
    this.options.backup.clear();
    this.update({ status: "saved", message: null, retrying: false, conflict: null });
    this.options.onSaved(this.base);
  }

  private schedule(): void {
    const now = Date.now();
    this.waitingSince ??= now;
    const wait = Math.min(this.options.delayMs, Math.max(0, this.waitingSince + this.options.maxWaitMs - now));
    this.startTimer(wait);
  }

  private startTimer(wait: number): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.send(false);
    }, wait);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private send(closing: boolean): Promise<boolean> {
    const number = this.nextNumber();
    const { text } = this.state;
    this.clearTimer();
    this.waitingSince = null;
    if (this.state.status !== "error") this.update({ status: "saving", message: null });
    this.keep();
    const patience = new AbortController();
    const limit = setTimeout(() => patience.abort(), this.options.answerMs);
    const answered = this.options
      .save(text, this.base.revision, { closing, number, continues: this.continues, signal: patience.signal })
      .catch((): SaveReply => ({ kind: "failed", message: "No connection right now.", retry: true }))
      .then((reply) => {
        clearTimeout(limit);
        return this.settle(number, text, reply);
      });
    this.sent.push({ number, text, closing, answered });
    return answered;
  }

  /** False when the writer's words aren't safe and nothing else is on its way. */
  private settle(number: number, text: DraftText, reply: SaveReply): boolean {
    this.sent = this.sent.filter((save) => save.number !== number);
    if (reply.kind === "saved" && reply.revision >= this.base.revision) {
      this.base = { ...text, revision: reply.revision, savedAt: reply.savedAt, wordCount: this.base.wordCount };
      this.update({ revision: reply.revision, savedAt: reply.savedAt });
    }
    // A newer save is still on its way or was answered first: how things stand depends on that one.
    const newest = this.sent.at(-1);
    if (number <= this.answeredNumber || (newest && newest.number > number)) return true;
    this.answeredNumber = number;
    if (reply.kind === "conflict") {
      this.arrived = null;
      this.stopFor(reply.current);
      return false;
    }
    if (reply.kind === "failed") {
      this.failing = true;
      this.update({ status: "error", message: reply.message, retrying: reply.retry });
      if (reply.retry) {
        const { retryMs } = this.options;
        this.startTimer(reply.retryAfterMs ?? retryMs[Math.min(this.attempts, retryMs.length - 1)]);
        this.attempts += 1;
      }
      return false;
    }
    this.attempts = 0;
    this.failing = false;
    this.continues = [];
    if (this.hasUnsavedText()) {
      // Typed more while this save was on its way.
      this.update({ status: "saving", message: null, retrying: false });
      this.keep();
      this.options.onSaved(this.base);
      this.schedule();
    } else {
      this.settleSaved();
    }
    const { arrived } = this;
    this.arrived = null;
    if (arrived) this.reconcile(arrived);
    return true;
  }

  private update(change: Partial<AutosaveState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
