"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, UserFacingError, type ActionResult } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { recordScore } from "./scores";
import type { GameResult } from "./types";

export type SubmitScoreResult = { isPersonalBest: boolean; best: number | null; xpAwarded: number };

/**
 * Save a finished arcade run for the signed-in player (called by `<GameShell>` from `onGameOver`).
 * Validates the game id and score bounds, rate-limits, stores the run, and awards daily-capped XP.
 */
export async function submitScoreAction(gameId: string, result: GameResult): Promise<ActionResult<SubmitScoreResult>> {
  const player = await getCurrentUser();
  if (!player) return fail("Sign in to save your score.");

  const limit = await rateLimit(`arcade:submit:${player.id}`, { limit: 30, windowSec: 60 });
  if (!limit.ok) return fail("Whoa, that's a lot of games in a minute! Take a quick break and try again.");

  try {
    const saved = await recordScore(player, String(gameId), result);
    revalidatePath(`/arcade/${encodeURIComponent(String(gameId))}`);
    return ok(
      { isPersonalBest: saved.isPersonalBest, best: saved.best, xpAwarded: saved.xpAwarded },
      saved.isPersonalBest ? "New personal best!" : undefined,
    );
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}
