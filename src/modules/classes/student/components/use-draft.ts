"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { isOutdatedPage } from "@/lib/actions";
import { askPulse } from "@/lib/pulse";
import { saveDraftAction } from "../actions";
import { copyKey, deviceCopy, KEEP_HOURS } from "./device-copy";
import { DraftSaver, type DraftSnapshot, type SaveResult, type ServerText } from "./draft-saver";

/** Back after this long, the page may be out of date (another device, returned work). */
const AWAY_MS = 30_000;

const UNSAVED = {
  /** The last save failed or was refused. */
  failed: {
    leaving: `Your last changes aren't saved yet. They stay on this device for ${KEEP_HOURS} hours, so you can finish here later. Leave this page?`,
    left: `Your last changes aren't saved yet. They're kept on this device for ${KEEP_HOURS} hours: open the assignment here again to save them.`,
  },
  conflict: {
    leaving: `You haven't chosen between the two versions of your work yet. The text in this editor stays on this device for ${KEEP_HOURS} hours. Leave this page?`,
    left: `There are two versions of your work. The text from this editor is kept on this device for ${KEEP_HOURS} hours: open the assignment here again to choose.`,
  },
} as const;

/**
 * What this tab knows to be stored, per account and assignment. After "Back" the router shows a remembered page, which
 * can be older than what was autosaved since. Never filled on the server.
 */
const newest = new Map<string, ServerText>();

function newer(key: string, server: ServerText): ServerText {
  const known = newest.get(key);
  return known?.savedAt && (!server.savedAt || known.savedAt > server.savedAt) ? known : server;
}

/** Answers can arrive out of order, for example one for an editor that was closed meanwhile. */
function remember(key: string, stored: ServerText): void {
  if (newer(key, stored) === stored) newest.set(key, stored);
}

/** Without a session cookie the proxy sends requests to the sign-in page, so they never reach the action. */
export async function sessionEnded(): Promise<boolean> {
  try {
    const response = await fetch("/classes/join", { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return response.type === "opaqueredirect";
  } catch {
    return false;
  }
}

export type UseDraftOptions = {
  classId: string;
  assignmentId: string;
  /** Whose work it is. The server refuses it when someone else is signed in by the time it is saved. */
  userId: string;
  /** The text as the server rendered it. A new object after every refresh. */
  server: ServerText;
};

function connect({ classId, assignmentId, userId, server }: UseDraftOptions): DraftSaver {
  const key = copyKey({ userId, assignmentId });
  return new DraftSaver({
    initial: newer(key, server),
    backup: deviceCopy({ userId, assignmentId }),
    onStored: (stored) => remember(key, stored),
    save: async (work): Promise<SaveResult> => {
      try {
        return await saveDraftAction({ classId, assignmentId, account: userId, ...work });
      } catch (error) {
        if (await sessionEnded()) return { ok: false, error: "You're signed out.", signedOut: true };
        if (isOutdatedPage(error)) return { ok: false, error: "The site was updated while this page was open. Reload the page to keep saving." };
        throw error;
      }
    },
  });
}

/** Connects the autosaving draft of one assignment to the page: storage, connection, tab switches and leaving. */
export function useDraft(options: UseDraftOptions): { saver: DraftSaver; draft: DraftSnapshot } {
  const { server } = options;
  const router = useRouter();
  const [saver] = useState(() => connect(options));
  const draft = useSyncExternalStore(saver.subscribe, saver.getSnapshot, saver.getSnapshot);

  useEffect(() => {
    saver.attach();
    return () => {
      void saver.detach().then((saved) => {
        if (saved || saver.attached) return;
        toast.warning(UNSAVED[saver.getSnapshot().conflict ? "conflict" : "failed"].left, { duration: 12_000 });
      });
    };
  }, [saver]);

  useEffect(() => {
    if (saver.adopt(server)) toast.info("Loaded the newer text you saved in another tab or on another device.");
  }, [saver, server]);

  useEffect(() => {
    let hiddenAt = Number.POSITIVE_INFINITY;
    const save = () => void saver.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        save();
        return;
      }
      const away = Date.now() - hiddenAt;
      // Perhaps they signed in again in another tab. Refreshing waits until nothing here is unsaved, except when there
      // are two versions: perhaps they chose in another tab, or the other version moved on.
      void saver.flush().then(async (saved) => {
        const worthIt = saver.getSnapshot().conflict || (saved && away > AWAY_MS);
        // A laptop that just woke up may not have a connection yet. A refresh would lead to the browser's error page then.
        if (worthIt && (await askPulse())) router.refresh();
      });
    };
    window.addEventListener("online", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [saver, router]);

  const unsaved = draft.state !== "saved";
  const reason = draft.conflict ? "conflict" : draft.failing ? "failed" : null;
  useEffect(() => {
    if (!unsaved) return;
    let agreed = false;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!agreed) event.preventDefault();
    };
    // Links inside the site don't unload the page. The last words are saved on the way out, so only ask when that fails.
    const onClick = (event: MouseEvent) => {
      if (!reason || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const { origin, pathname } = new URL(link.href, window.location.href);
      if (origin !== window.location.origin || pathname === window.location.pathname || pathname === "/login") return;
      agreed = window.confirm(UNSAVED[reason].leaving);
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
  }, [unsaved, reason]);

  return { saver, draft };
}
