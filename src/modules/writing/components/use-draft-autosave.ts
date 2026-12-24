"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { writeClipboard } from "@/components/shared/copy-button";
import { DraftAutosave, type AutosaveState, type Backup, type Kept, type SaveReply, type SaveRequest } from "../autosave";
import { displayTitle } from "../service";
import type { DraftSnapshot, VersionText } from "../types";

type Connection = { autosave: DraftAutosave; editor: string };

/**
 * One per draft, for as long as this browser tab lives. Leaving the page and coming back goes on with the same text and
 * the same count of saves, so neither a page the router remembered nor a late save can bring older words back.
 * Never filled on the server.
 */
const connections = new Map<string, Connection>();
let saves = 0;

/** How many quiet changes this tab has made (lists compare it to know they are out of date). */
export function changeCount(): number {
  return saves;
}

/** Something changed on the server without re-rendering pages. */
export function noteChange(): void {
  saves += 1;
}

const textUrl = (draftId: string) => `/writing/${draftId}/text`;

const SIGNED_OUT = "You're signed out. Sign in again in another tab, then choose Try again. Your text stays here.";

async function readReply(response: Response): Promise<SaveReply> {
  // Without a session the proxy answers with a redirect to the sign-in page.
  if (response.type === "opaqueredirect" || response.status === 401) return { kind: "failed", message: SIGNED_OUT, retry: false };
  const body = (await response.json().catch(() => null)) as {
    snapshot?: { revision: number; savedAt: string };
    current?: DraftSnapshot;
    error?: string;
  } | null;
  if (response.ok && body?.snapshot) return { kind: "saved", revision: body.snapshot.revision, savedAt: body.snapshot.savedAt };
  if (response.status === 409 && body?.current) return { kind: "conflict", current: body.current };
  const message = body?.error ?? "Something went wrong on our side.";
  if (response.status === 429) {
    return { kind: "failed", message, retry: true, retryAfterMs: (Number(response.headers.get("Retry-After")) || 30) * 1000 };
  }
  // An "OK" that broke off on the way can be sent again: the server recognizes this tab's own words.
  return { kind: "failed", message, retry: response.ok || response.status >= 500 };
}

function saveRequest(draftId: string, editor: string): SaveRequest {
  return async (text, revision, { closing, number, continues, signal }) => {
    const body = JSON.stringify({ ...text, revision, editor, number, continues });
    // `keepalive` lets the request outlive a closing page. Browsers only allow it for bodies under 64 KB.
    const keepalive = closing && new Blob([body]).size < 60_000;
    const response = await fetch(textUrl(draftId), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      redirect: "manual",
      keepalive,
      signal,
    });
    return readReply(response);
  };
}

async function fetchSnapshot(draftId: string): Promise<DraftSnapshot | null> {
  try {
    const response = await fetch(textUrl(draftId), { redirect: "manual", signal: AbortSignal.timeout(15_000) });
    return response.ok ? ((await response.json()) as { snapshot: DraftSnapshot }).snapshot : null;
  } catch {
    return null;
  }
}

/** The full text of a saved version, or a message that explains why it can't be shown. */
export async function fetchVersion(draftId: string, number: number): Promise<{ version: VersionText } | { error: string }> {
  try {
    const response = await fetch(`${textUrl(draftId)}?version=${number}`, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
    if (response.type === "opaqueredirect") return { error: "You're signed out. Sign in again to open this version." };
    const body = (await response.json()) as { version?: VersionText; error?: string };
    return body.version ? { version: body.version } : { error: body.error ?? "This version couldn't be loaded." };
  } catch {
    return { error: "This version couldn't be loaded. Check your connection and try again." };
  }
}

/** Copy title and text to the clipboard, and say so. */
export async function copyText(title: string, body: string): Promise<void> {
  if (await writeClipboard(`${displayTitle(title)}\n\n${body}`)) toast.success("Copied your text.");
  else toast.error("Couldn't copy automatically. Select the text and copy it instead.");
}

/** Unsaved text only, in this tab only: it is gone once the tab closes, so nothing private stays on a shared computer. */
function tabBackup(draftId: string): Backup {
  const key = `writing-unsaved:${draftId}`;
  return {
    read() {
      try {
        const value = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as Kept | null;
        return value && typeof value.revision === "number" && typeof value.text?.body === "string" && Array.isArray(value.saves) ? value : null;
      } catch {
        return null;
      }
    },
    write(value) {
      try {
        window.sessionStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Storage can be full or switched off. The text is still on screen, and the page warns before closing.
      }
    },
    clear() {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // See above.
      }
    },
  };
}

function connect(draftId: string, snapshot: DraftSnapshot): Connection {
  const open = connections.get(draftId);
  if (open) return open;
  const editor = crypto.randomUUID();
  let noted = snapshot.revision;
  const autosave = new DraftAutosave({
    snapshot,
    editor,
    save: saveRequest(draftId, editor),
    backup: tabBackup(draftId),
    onSaved: ({ revision }) => {
      if (revision !== noted) noteChange();
      noted = revision;
    },
  });
  const connection = { autosave, editor };
  if (typeof window !== "undefined") connections.set(draftId, connection);
  return connection;
}

const LOOK_AGAIN_MS = 15_000;

/**
 * Autosave for one draft: saves after a pause, when a field loses focus (call `flush`), when the tab goes to the
 * background and when the page closes; warns before leaving with text that couldn't be saved; and picks up newer text
 * from another device when the tab comes back.
 */
export function useDraftAutosave(draftId: string, snapshot: DraftSnapshot): { autosave: DraftAutosave; editor: string; state: AutosaveState } {
  const [{ autosave, editor }] = useState(() => connect(draftId, snapshot));
  const state = useSyncExternalStore(autosave.subscribe, autosave.getState, autosave.getState);

  // The page re-rendered with what the server has now.
  useEffect(() => {
    autosave.reconcile(snapshot);
  }, [autosave, snapshot]);

  useEffect(() => {
    if (autosave.recover()) toast.info("Welcome back. We kept the words this tab hadn't saved yet.");
    let looked = Date.now();
    const lookAgain = async () => {
      if (Date.now() - looked < LOOK_AGAIN_MS) return;
      looked = Date.now();
      const latest = await fetchSnapshot(draftId);
      if (latest && autosave.reconcile(latest)) toast.info("Loaded the newer text you saved in another tab or on another device.");
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void autosave.flush(true);
      else void lookAgain();
    };
    const onPageHide = () => void autosave.flush(true);
    const onOnline = () => void autosave.flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("online", onOnline);
      void autosave.flush(true).then((safe) => {
        if (safe || autosave.isOnScreen()) return;
        toast.warning("Your last changes couldn't be saved. Open the piece again in this tab to get them back.", { duration: 12_000 });
      });
    };
  }, [autosave, draftId]);

  const unsaved = state.status !== "saved";
  useEffect(() => {
    if (!unsaved) return;
    let agreed = false;
    // Only ask here. If they do leave, the last words go out with `pagehide`.
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!agreed && autosave.hasUnsavedText()) event.preventDefault();
    };
    // Links inside the app don't unload the page. Normally the last words are saved on the way out, so only ask when
    // saving keeps failing or is paused.
    const onClick = (event: MouseEvent) => {
      if (!autosave.isStuck() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      agreed = window.confirm("Your last changes aren't saved yet. Leave this page anyway?");
      if (agreed) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [autosave, unsaved]);

  return { autosave, editor, state };
}
