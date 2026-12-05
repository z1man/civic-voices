"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { GameId } from "../games";
import type { GameProps } from "../types";

function GameLoading() {
  return <div className="min-h-64 animate-pulse rounded-xl bg-muted" aria-label="Loading game" />;
}

/** Client-only game components, code-split per game. */
export const GAME_COMPONENTS: Record<GameId, ComponentType<GameProps>> = {
  "2048": dynamic(() => import("./2048"), { ssr: false, loading: () => <GameLoading /> }),
  "minesweeper": dynamic(() => import("./minesweeper"), { ssr: false, loading: () => <GameLoading /> }),
  "sudoku": dynamic(() => import("./sudoku"), { ssr: false, loading: () => <GameLoading /> }),
  "memory": dynamic(() => import("./memory"), { ssr: false, loading: () => <GameLoading /> }),
  "civicle": dynamic(() => import("./civicle"), { ssr: false, loading: () => <GameLoading /> }),
  "snake": dynamic(() => import("./snake"), { ssr: false, loading: () => <GameLoading /> }),
  "blocks": dynamic(() => import("./blocks"), { ssr: false, loading: () => <GameLoading /> }),
  "breakout": dynamic(() => import("./breakout"), { ssr: false, loading: () => <GameLoading /> }),
  "typing": dynamic(() => import("./typing"), { ssr: false, loading: () => <GameLoading /> }),
  "gomoku": dynamic(() => import("./gomoku"), { ssr: false, loading: () => <GameLoading /> }),
};
