"use client";

import type { GameProps } from "../../types";

/** Placeholder — replaced by the arcade agent that owns this game. */
export default function Game({ paused }: GameProps) {
  return (
    <div className="grid min-h-64 place-items-center rounded-xl border border-dashed text-muted-foreground" aria-busy={paused}>
      Coming soon
    </div>
  );
}
