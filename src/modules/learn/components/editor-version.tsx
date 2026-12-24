"use client";

import { createContext, Fragment, use, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EditorState } from "../actions";

const ShownVersion = createContext<{ version: string; saved: (text: string) => void } | null>(null);

/**
 * Wraps a course or lesson editor and remembers which version of the text is on screen (`courseVersion`,
 * `lessonVersion`). Every action on the page refreshes it, the public switch for example, but the forms keep the text
 * they were opened with. So publishing sends the version on screen instead of the newest one, and the server refuses it
 * when the text has changed since. Typed text is never replaced without asking.
 */
export function EditorVersion({ version, noun, children }: { version: string; noun: "course" | "lesson"; children: React.ReactNode }) {
  const [shown, setShown] = useState(version);
  const [round, setRound] = useState(0);
  const region = useRef<HTMLDivElement>(null);
  // A save here changes the text of this course or lesson only: the first part of the version.
  const saved = useCallback((text: string) => setShown((current) => [text, ...current.split(".").slice(1)].join(".")), []);
  const context = useMemo(() => ({ version: shown, saved }), [shown, saved]);

  function showNew() {
    setShown(version);
    setRound((current) => current + 1);
    // The button is about to disappear. Keep keyboard users at the top of the editor.
    region.current?.focus();
  }

  return (
    <ShownVersion value={context}>
      <div ref={region} role="status" tabIndex={-1} className="outline-none">
        {version === shown ? round > 0 && <p className="sr-only">You now see the new version.</p> : (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm text-sun-ink ring-1 ring-sun/40">
            <p className="min-w-0 flex-1 basis-72">
              {noun === "course" ? "This course or one of its lessons" : "This lesson"} was changed after you opened this page.
              {" "}If you have unsaved edits, copy them before you load the new version.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={showNew}><RefreshCw aria-hidden />Show the new version</Button>
          </div>
        )}
      </div>
      <Fragment key={round}>{children}</Fragment>
    </ShownVersion>
  );
}

/** The version on screen, for the controls that publish it. */
export function useShownVersion() {
  const shown = use(ShownVersion);
  if (!shown) throw new Error("The publication controls need an <EditorVersion> around them.");
  return shown.version;
}

/** For the forms: after a save, the text on screen is the saved one. In a layout effect, so the notice above doesn't flash. */
export function useSavedVersion(state: EditorState) {
  const saved = use(ShownVersion)?.saved;
  useLayoutEffect(() => {
    if (state?.ok && state.data.version) saved?.(state.data.version);
  }, [state, saved]);
}
