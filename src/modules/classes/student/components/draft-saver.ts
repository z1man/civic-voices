import { BASED_ON_LIMIT, readWorkLink, workVersion } from "../service";

/**
 * Autosave for a student's work. Plain TypeScript, so its timing is tested without a browser; `use-draft.ts` connects
 * it to React.
 *
 * - Saves after a short pause in typing, and at least every few seconds while someone keeps typing.
 * - One save runs at a time. What was typed meanwhile is saved right after it.
 * - A failed save is tried again by itself with growing pauses. Until a save succeeds the text is also kept on this
 *   device (`Backup`), so a closed tab or a lost connection never loses it.
 * - Every save names the versions it builds on. When the server has other text (another tab or device), nothing is
 *   replaced: saving pauses until the student has chosen one of the two (`conflict`). The text here stays on the device
 *   meanwhile, so leaving without choosing only puts the question off until the next visit.
 */

/** What the fields hold. The link is what was typed, finished or not. */
export type WorkText = { body: string; link: string };

export type ServerText = { body: string; linkUrl: string | null; version: string; savedAt: string | null };

export type OtherText = { body: string; linkUrl: string | null; savedAt: string | null };

export type SaveResult =
  | { ok: true; data: { status: "saved"; version: string; savedAt: string } | { status: "conflict"; stored: ServerText } }
  | { ok: false; error: string; retryAfterSec?: number; signedOut?: boolean };

/** Unsaved text on this device: which editor wrote it, when, and the versions it builds on. */
export type Kept = WorkText & { id: string; basedOn: string[]; at: number };
export type Backup = {
  /** What this student left behind on this assignment, newest first. */
  list(): Kept[];
  /** Takes the place of what the same editor kept before. */
  write(kept: Kept): void;
  remove(id: string): void;
};

export type SaveState =
  /** Everything is stored (or nothing was written yet). */
  | "saved"
  | "unsaved"
  | "saving"
  /** The last save failed and is tried again by itself. */
  | "retrying"
  /** The last save was refused. Trying again needs an edit or a click. */
  | "stopped"
  /** Other text is stored. Saving is paused until the student chooses. */
  | "conflict";

export type DraftSnapshot = {
  text: WorkText;
  state: SaveState;
  savedAt: string | null;
  /** The last save didn't work, and is tried again by itself or was refused. Stays set while the next try runs. */
  failing: "retrying" | "refused" | null;
  error: string | null;
  signedOut: boolean;
  /** What is stored instead of the text in the editor, while the student has to choose. */
  conflict: ServerText | null;
  /** The version the student didn't choose. It stays at hand, so a wrong click can be undone. */
  aside: OtherText | null;
  /** The editor picked up text that hadn't reached the server last time. */
  restored: boolean;
};

export const SAVE_AFTER_MS = 1200;
export const SAVE_AT_LEAST_EVERY_MS = 8000;
export const RETRY_AFTER_MS = [2000, 5000, 10_000, 20_000, 30_000] as const;

const OFFLINE = "Couldn't reach the site.";

/** Versions an editor remembers. Far more than a save may name, for someone who writes offline for hours. */
const REMEMBERED = 500;

const isEmpty = (work: { body: string; linkUrl: string | null }) => !work.body.trim() && !work.linkUrl;

/**
 * Leaves out versions from the middle when there are too many. The first ones were sent before the connection got lost,
 * so they are the likeliest to have arrived.
 */
const keepEnds = (versions: string[], limit: number) =>
  versions.length <= limit ? versions : [...versions.slice(0, limit / 2), ...versions.slice(-limit / 2)];

export type DraftSaverOptions = {
  initial: ServerText;
  save: (work: { body: string; linkUrl: string; basedOn: string[] }) => Promise<SaveResult>;
  backup?: Backup;
  /** Called with what the server has, whenever this editor learns about it. */
  onStored?: (stored: ServerText) => void;
};

export class DraftSaver {
  private text: WorkText;
  /** The link as it is stored: the last complete one. */
  private link: string | null;
  /** The text this editor and the server agreed on last. */
  private server: ServerText;
  /**
   * The versions the text here builds on: the one agreed on last, and those sent since whose answer never came. Any of
   * them may be what the server has, and replacing it loses nothing.
   */
  private basedOn: string[];
  private conflict: ServerText | null = null;
  private aside: OtherText | null = null;
  private restored = false;
  private problem: { error: string; retry: boolean; signedOut: boolean } | null = null;
  private failures = 0;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private unsavedSince: number | null = null;
  /** Names this editor's copy on the device, so two tabs don't overwrite each other's. */
  private id = Math.random().toString(36).slice(2);
  private editedAt = 0;
  private isAttached = false;
  /** The editor closed with unsaved text, and its copy was on the device then. */
  private leftCopy = false;
  private finished = false;
  private readonly listeners = new Set<() => void>();
  private snapshot: DraftSnapshot;

  constructor(private readonly options: DraftSaverOptions) {
    this.server = options.initial;
    this.text = { body: options.initial.body, link: options.initial.linkUrl ?? "" };
    this.link = options.initial.linkUrl;
    this.basedOn = [options.initial.version];
    this.snapshot = this.read();
  }

  // -- For React ------------------------------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): DraftSnapshot => this.snapshot;

  get attached(): boolean {
    return this.isAttached;
  }

  /** The editor is on screen: pick up text this device kept from last time. */
  attach = (): void => {
    this.isAttached = true;
    this.restore();
  };

  /** The editor left the screen: save once more. If that fails (false), the copy on this device is picked up next time. */
  detach = (): Promise<boolean> => {
    this.leftCopy = false;
    this.isAttached = false;
    this.stopTimer();
    const saved = this.flush();
    this.leftCopy = this.hasCopy();
    return saved;
  };

  // -- Editing --------------------------------------------------------------------------------

  edit = (change: Partial<WorkText>): void => {
    if (this.finished) return;
    this.type({ ...this.text, ...change }, Date.now());
    if (this.conflict) {
      this.keepCopy();
    } else if (this.dirty) {
      this.keepCopy();
      // A retry that is already on its way takes the new text along.
      if (!this.running && !(this.problem?.retry && this.timer)) this.schedule();
    } else if (!this.running) {
      this.settle();
    }
    this.emit();
  };

  /** Save now what isn't saved yet. Resolves to false when it couldn't be saved. */
  flush = async (): Promise<boolean> => {
    // The page may be gone before the answer comes.
    if (!this.finished && (this.conflict || this.dirty)) this.keepCopy();
    if (this.running) await this.running;
    if (!this.finished && !this.conflict && this.dirty && !this.handedOver) await this.run();
    return this.finished || this.handedOver || (!this.conflict && !this.dirty);
  };

  /**
   * The page was rendered again: take over newer text from another device, unless something here isn't saved yet.
   * Returns whether the text in the editor changed.
   */
  adopt = (next: ServerText): boolean => {
    const known = this.conflict ?? this.server;
    const newer = !!next.savedAt && (!known.savedAt || next.savedAt > known.savedAt) && next.version !== known.version;
    if (this.finished || this.running || !newer) return false;
    if (next.version === workVersion(this.work())) {
      // The same text was saved elsewhere, so there is nothing to choose or save here anymore.
      this.conflict = null;
      this.agree(next);
      this.settle();
      this.emit();
      return false;
    }
    if (this.conflict) {
      // The other version moved on while the student hadn't chosen yet.
      this.pause(next);
      this.emit();
      return false;
    }
    if (this.dirty) return false;
    this.show(next);
    this.emit();
    return true;
  };

  // -- Two versions ---------------------------------------------------------------------------

  /** Keep the text in the editor: it replaces the other version. */
  keepMine = (): void => {
    if (!this.conflict) return;
    const other = this.conflict;
    this.conflict = null;
    this.aside = other;
    this.agree(other);
    if (this.dirty) {
      this.keepCopy();
      void this.run();
    } else {
      this.settle();
    }
    this.emit();
  };

  /** Continue with the version that is stored. */
  takeStored = (): void => {
    if (!this.conflict) return;
    const other = this.conflict;
    this.conflict = null;
    this.aside = { ...this.work(), savedAt: null };
    // Another tab may have kept the very same text. The student has just decided about it.
    this.forgetText(this.text);
    this.show(other);
    this.settle();
    this.emit();
  };

  /** Bring back the version that wasn't chosen. What is in the editor becomes the other one, so this can be undone too. */
  swap = (): void => {
    if (!this.aside || this.conflict) return;
    const { body, linkUrl } = this.aside;
    this.aside = { ...this.work(), savedAt: this.dirty ? null : this.server.savedAt };
    this.edit({ body, link: linkUrl ?? "" });
  };

  dismissAside = (): void => {
    this.aside = null;
    this.emit();
  };

  dismissRestored = (): void => {
    this.restored = false;
    this.emit();
  };

  // -- Turning in -----------------------------------------------------------------------------

  /** The text as it is stored and handed in, with the versions it builds on. */
  current = (): { body: string; linkUrl: string; basedOn: string[] } => {
    const { body, linkUrl } = this.work();
    return { body, linkUrl: linkUrl ?? "", basedOn: keepEnds(this.basedOn, BASED_ON_LIMIT) };
  };

  /**
   * Turning in was refused, because other text is stored. When nothing here is unsaved, this page is simply out of date
   * and shows the stored text. Otherwise the student chooses.
   */
  meet = (stored: ServerText): void => {
    if (this.basedOn.includes(stored.version)) {
      this.recognize(stored);
      if (this.dirty) this.schedule();
    } else if (this.dirty) {
      this.keepCopy();
      this.pause(stored);
    } else {
      this.aside = { ...this.work(), savedAt: this.server.savedAt };
      this.show(stored);
    }
    this.emit();
  };

  /** The work was turned in: nothing here may be saved over it anymore. */
  finish = (): void => {
    this.finished = true;
    this.stopTimer();
    this.options.backup?.remove(this.id);
  };

  // -- Inside ---------------------------------------------------------------------------------

  private work(): { body: string; linkUrl: string | null } {
    return { body: this.text.body, linkUrl: this.link };
  }

  private get dirty(): boolean {
    return this.text.body !== this.server.body || this.link !== this.server.linkUrl;
  }

  /** An unfinished link isn't stored: the last complete one stays until it is finished. */
  private type(text: WorkText, at: number): void {
    this.text = text;
    this.editedAt = at;
    const link = readWorkLink(text.link);
    if (link !== undefined) this.link = link;
  }

  /** Put text from the server into the editor. */
  private show(stored: ServerText): void {
    this.text = { body: stored.body, link: stored.linkUrl ?? "" };
    this.link = stored.linkUrl;
    this.agree(stored);
  }

  /** What is stored is known here now, so the text in the editor may replace it. */
  private agree(stored: ServerText): void {
    this.server = stored;
    this.basedOn = [stored.version];
    this.options.onStored?.(stored);
  }

  /** The server has an earlier state of this very text, from a save whose answer never came. Later ones may still arrive. */
  private recognize(stored: ServerText): void {
    const others = this.basedOn.filter((version) => version !== stored.version);
    this.agree(stored);
    this.basedOn = [stored.version, ...others];
  }

  private pause(stored: ServerText): void {
    this.stopTimer();
    this.unsavedSince = null;
    this.problem = null;
    this.failures = 0;
    this.restored = false;
    this.conflict = stored;
    this.options.onStored?.(stored);
  }

  private schedule(delay: number = SAVE_AFTER_MS): void {
    if (!this.isAttached || this.finished) return;
    const now = Date.now();
    this.unsavedSince ??= now;
    const latest = this.unsavedSince + SAVE_AT_LEAST_EVERY_MS - now;
    this.stopTimer();
    this.timer = setTimeout(() => void this.run(), Math.max(0, this.problem ? delay : Math.min(delay, latest)));
  }

  private stopTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private run(): Promise<void> {
    if (this.running) return this.running;
    this.stopTimer();
    if (!this.dirty) return Promise.resolve();
    this.unsavedSince = null;
    this.running = this.send().then((retryAfter) => {
      this.running = null;
      if (!this.conflict) {
        if (!this.dirty) this.settle();
        else if (retryAfter !== null) this.schedule(retryAfter);
      }
      this.emit();
    });
    this.emit();
    return this.running;
  }

  /** One save. Resolves to when the next one should run if there is still something to save, or null for never. */
  private async send(): Promise<number | null> {
    const work = this.work();
    const request = this.current();
    // Remembered before it goes out: if the answer gets lost, this may be what the server has.
    this.buildOn(workVersion(work));
    this.keepCopy();
    let result: SaveResult;
    try {
      result = await this.options.save(request);
    } catch {
      result = { ok: false, error: OFFLINE, retryAfterSec: 0 };
    }
    if (result.ok) {
      this.problem = null;
      this.failures = 0;
      if (result.data.status === "conflict") {
        const { stored } = result.data;
        if (this.basedOn.includes(stored.version)) {
          this.recognize(stored);
          return this.dirty && !this.handedOver ? this.send() : null;
        }
        this.pause(stored);
        return null;
      }
      this.agree({ ...work, version: result.data.version, savedAt: result.data.savedAt });
      if (this.dirty) this.keepCopy();
      return SAVE_AFTER_MS;
    }
    const { error, retryAfterSec, signedOut = false } = result;
    this.problem = { error, retry: retryAfterSec !== undefined, signedOut };
    if (retryAfterSec === undefined) return null;
    const pause = RETRY_AFTER_MS[Math.min(this.failures, RETRY_AFTER_MS.length - 1)];
    this.failures += 1;
    return Math.max(pause, retryAfterSec * 1000);
  }

  /** Nothing is left to save. */
  private settle(): void {
    this.stopTimer();
    this.unsavedSince = null;
    this.problem = null;
    this.failures = 0;
    this.options.backup?.remove(this.id);
  }

  /** The text here contains this version, so replacing it loses nothing. The version agreed on last stays first. */
  private buildOn(version: string): void {
    const [agreed, ...sent] = this.basedOn;
    if (version !== agreed) this.basedOn = keepEnds([agreed, ...sent.filter((other) => other !== version), version], REMEMBERED);
  }

  private keepCopy(): void {
    if (this.handedOver) return;
    this.options.backup?.write({ ...this.text, id: this.id, basedOn: this.basedOn, at: this.editedAt });
  }

  private hasCopy(): boolean {
    return this.options.backup?.list().some(({ id }) => id === this.id) ?? false;
  }

  /**
   * This editor is closed and its copy is gone: the next one picked the text up and saves it from now on. A late save
   * from here would only look like a version from another device.
   */
  private get handedOver(): boolean {
    return !this.isAttached && this.leftCopy && !this.hasCopy();
  }

  private forgetText({ body, link }: WorkText): void {
    for (const kept of this.options.backup?.list() ?? []) {
      if (kept.body === body && kept.link === link) this.options.backup?.remove(kept.id);
    }
  }

  private restore(): void {
    const { backup } = this.options;
    if (!backup || this.finished || this.conflict || this.dirty) return;
    for (const { id, basedOn, at, ...text } of backup.list()) {
      if (text.body === this.text.body && text.link === this.text.link) {
        backup.remove(id);
        continue;
      }
      const known = isEmpty(this.server) || basedOn.includes(this.server.version);
      this.type(text, at);
      this.basedOn = known ? [this.server.version, ...basedOn.filter((version) => version !== this.server.version)] : basedOn;
      // The editor that wrote the copy may still be saving exactly this text.
      this.buildOn(workVersion(this.work()));
      // It may also still be open in another tab, so this editor keeps a copy of its own instead of sharing that one.
      this.keepCopy();
      backup.remove(id);
      if (!known) {
        this.pause(this.server);
      } else {
        this.restored = true;
        if (this.dirty) this.schedule();
        else this.settle();
      }
      this.emit();
      return;
    }
  }

  private read(): DraftSnapshot {
    const state: SaveState = this.conflict
      ? "conflict"
      : this.running
        ? "saving"
        : !this.dirty
          ? "saved"
          : this.problem
            ? this.problem.retry
              ? "retrying"
              : "stopped"
            : "unsaved";
    return {
      text: this.text,
      state,
      savedAt: this.server.savedAt,
      failing: this.problem && (this.problem.retry ? "retrying" : "refused"),
      error: this.problem?.error ?? null,
      signedOut: this.problem?.signedOut ?? false,
      conflict: this.conflict,
      aside: this.aside,
      restored: this.restored,
    };
  }

  private emit(): void {
    this.snapshot = this.read();
    this.listeners.forEach((listener) => listener());
  }
}
