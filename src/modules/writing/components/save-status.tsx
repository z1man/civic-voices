"use client";

import { useState } from "react";
import { CloudOff, Pause } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { AutosaveState } from "../autosave";

/** What a screen reader hears. Null while saving: a running commentary during typing would only be in the way. */
function announcement(state: AutosaveState): string | null {
  if (state.status === "saved") return "Saved";
  if (state.status === "conflict") return "Saving is paused. This piece changed in another tab or on another device.";
  if (state.status === "error") return `Couldn't save. ${state.message ?? ""} ${state.retrying ? "Trying again." : ""}`.trim();
  return null;
}

/** "Saving…", "Saved" or "Couldn't save, retrying…", always in the same place. */
export function SaveStatus({ state, ready, onRetry }: { state: AutosaveState; ready: boolean; onRetry: () => void }) {
  const [spoken, setSpoken] = useState("");
  const next = announcement(state);
  if (next !== null && next !== spoken) setSpoken(next);

  return (
    <div data-save-state={ready ? state.status : "loading"} className="flex min-h-8 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <p role="status" className="sr-only">
        {spoken}
      </p>
      {(!ready || state.status === "saving") && (
        <span aria-hidden className="inline-flex items-center gap-1.5">
          <Spinner aria-hidden role="presentation" className="size-3.5" />
          {ready ? "Saving…" : "Getting ready…"}
        </span>
      )}
      {ready && state.status === "saved" && (
        <span aria-hidden className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-leaf" />
          Saved
          <span className="hidden text-xs sm:inline">
            <RelativeTime date={state.savedAt} />
          </span>
        </span>
      )}
      {state.status === "conflict" && (
        <span aria-hidden className="inline-flex items-center gap-1.5 font-medium text-sun-ink">
          <Pause className="size-4" />
          Saving is paused
        </span>
      )}
      {state.status === "error" && (
        <>
          <span aria-hidden className="inline-flex items-center gap-1.5 font-medium text-destructive">
            <CloudOff className="size-4 shrink-0" />
            {state.retrying ? "Couldn't save, retrying…" : "Couldn't save"}
          </span>
          {state.message && <span aria-hidden className="text-xs">{state.message}</span>}
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </>
      )}
    </div>
  );
}
