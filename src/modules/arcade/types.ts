/** Contract between <GameShell> and each game component (client-safe). */

export type GameResult = {
  /** Final score in the game's `scoreUnit` (see GAMES[id]). */
  score: number;
  /** Did the player complete/win (for games where that matters)? */
  won?: boolean;
  /** Small, non-sensitive details for sanity checks (e.g. { moves: 42, durationMs: 61000 }). */
  meta?: Record<string, number | string | boolean>;
};

export type GameProps = {
  /** Call once when a run ends; GameShell submits the score and shows results. */
  onGameOver: (result: GameResult) => void;
  /** Optional live score updates for the shell's score display. */
  onScoreChange?: (score: number) => void;
  /** Increment to ask the game to reset to a fresh run. */
  resetSignal: number;
  /** True while the shell shows an overlay (pause games, ignore input). */
  paused: boolean;
};
