/**
 * Pure arcade score rules (client-safe): validation against `GAMES` bounds and "which score is
 * better" for each game. Used by the server (`./scores.ts`) and may be used by `<GameShell>` too.
 */
import { GAMES, isGameId, type GameId } from "./games";
import type { GameResult } from "./types";

export type ValidScore = { gameId: GameId; score: number; won: boolean; meta: Record<string, number | string | boolean> | null };

export type ScoreValidation = { ok: true; value: ValidScore } | { ok: false; error: string };

const MAX_META_KEYS = 12;
const MAX_META_STRING = 64;

/** Validate a client-submitted result: known game, finite score within bounds, small primitive meta. */
export function validateGameResult(gameId: string, result: GameResult | null | undefined): ScoreValidation {
  if (!isGameId(gameId)) return { ok: false, error: "Unknown game." };
  const game = GAMES[gameId];
  if (!result || typeof result !== "object") return { ok: false, error: "Missing result." };
  const raw = result.score;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return { ok: false, error: "That score isn't a number." };
  const score = Math.round(raw * 100) / 100;
  if (score < game.minScore || score > game.maxScore) return { ok: false, error: "That score is out of range for this game." };
  if (result.won !== undefined && typeof result.won !== "boolean") return { ok: false, error: "Invalid result." };

  let meta: ValidScore["meta"] = null;
  if (result.meta !== undefined && result.meta !== null) {
    if (typeof result.meta !== "object" || Array.isArray(result.meta)) return { ok: false, error: "Invalid result details." };
    const entries = Object.entries(result.meta);
    if (entries.length > MAX_META_KEYS) return { ok: false, error: "Too many result details." };
    meta = {};
    for (const [key, value] of entries) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key)) return { ok: false, error: "Invalid result details." };
      if (typeof value === "number") {
        if (!Number.isFinite(value)) return { ok: false, error: "Invalid result details." };
        meta[key] = value;
      } else if (typeof value === "boolean") {
        meta[key] = value;
      } else if (typeof value === "string") {
        meta[key] = value.slice(0, MAX_META_STRING);
      } else {
        return { ok: false, error: "Invalid result details." };
      }
    }
  }
  if (meta && typeof meta.durationMs === "number" && meta.durationMs < 500) return { ok: false, error: "That run was too fast to count." };

  return { ok: true, value: { gameId, score, won: result.won ?? false, meta } };
}

/** True if score `a` is better than `b` for this game (lower is better for time/moves games). */
export function isBetterScore(gameId: GameId, a: number, b: number): boolean {
  return GAMES[gameId].higherIsBetter ? a > b : a < b;
}

/** The better of two scores (`null`-safe). */
export function bestOf(gameId: GameId, a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return isBetterScore(gameId, a, b) ? a : b;
}
