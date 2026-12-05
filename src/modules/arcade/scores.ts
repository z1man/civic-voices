import "server-only";
import { and, asc, countDistinct, desc, eq, max, min, ne, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { arcadeScores, user, userStats } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { AvatarConfig, SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { getSetting } from "@/lib/settings";
import { GAME_IDS, GAMES, type GameId } from "./games";
import { bestOf, isBetterScore, validateGameResult } from "./score-rules";
import type { GameResult } from "./types";

/**
 * Arcade scores (server-only). Rules:
 * - Points games (`higherIsBetter`) count every run; time/moves games count only won runs.
 * - Leaderboards show each opted-in member's best run, and only while `leaderboardsEnabled` is on.
 */

type DbOpts = { db?: Database };

/** Runs that count toward bests/leaderboards for a game. */
function countingRuns(gameId: GameId): SQL | undefined {
  return GAMES[gameId].higherIsBetter ? undefined : eq(arcadeScores.won, true);
}

/** The user's best score for a game, or null if they have no counting run yet. */
export async function getPersonalBest(userId: string, gameId: GameId, opts: DbOpts = {}): Promise<number | null> {
  const database = opts.db ?? defaultDb;
  const aggregate = GAMES[gameId].higherIsBetter ? max(arcadeScores.score) : min(arcadeScores.score);
  const [row] = await database
    .select({ best: aggregate })
    .from(arcadeScores)
    .where(and(eq(arcadeScores.userId, userId), eq(arcadeScores.gameId, gameId), countingRuns(gameId)));
  return row?.best ?? null;
}

/** Best score per game for one user (games never played are omitted). */
export async function getPersonalBests(userId: string, opts: DbOpts = {}): Promise<Partial<Record<GameId, number>>> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ gameId: arcadeScores.gameId, won: arcadeScores.won, high: max(arcadeScores.score), low: min(arcadeScores.score) })
    .from(arcadeScores)
    .where(eq(arcadeScores.userId, userId))
    .groupBy(arcadeScores.gameId, arcadeScores.won);
  const bests: Partial<Record<GameId, number>> = {};
  for (const row of rows) {
    const gameId = row.gameId as GameId;
    if (!GAMES[gameId]) continue;
    if (!GAMES[gameId].higherIsBetter && !row.won) continue;
    const candidate = GAMES[gameId].higherIsBetter ? row.high : row.low;
    if (candidate === null) continue;
    bests[gameId] = bestOf(gameId, bests[gameId] ?? null, candidate) ?? candidate;
  }
  return bests;
}

export type LeaderboardRow = {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  score: number;
  achievedAt: Date;
};

/**
 * Top players for a game: each opted-in member's best counting run, ordered by the game's
 * `higherIsBetter` (ties → earlier run first). Empty when leaderboards are disabled.
 */
export async function getLeaderboard(gameId: GameId, limit = 10, opts: DbOpts = {}): Promise<LeaderboardRow[]> {
  const database = opts.db ?? defaultDb;
  if (!(await getSetting("leaderboardsEnabled", { db: opts.db }))) return [];
  const higher = GAMES[gameId].higherIsBetter;
  const scoreOrder = higher ? desc(arcadeScores.score) : asc(arcadeScores.score);

  const best = database
    .selectDistinctOn([arcadeScores.userId], {
      userId: arcadeScores.userId,
      score: arcadeScores.score,
      achievedAt: arcadeScores.createdAt,
    })
    .from(arcadeScores)
    .innerJoin(userStats, eq(userStats.userId, arcadeScores.userId))
    .where(and(eq(arcadeScores.gameId, gameId), eq(userStats.leaderboardOptIn, true), countingRuns(gameId)))
    .orderBy(arcadeScores.userId, scoreOrder, asc(arcadeScores.createdAt))
    .as("best");

  const rows = await database
    .select({
      userId: best.userId,
      score: best.score,
      achievedAt: best.achievedAt,
      username: user.username,
      displayName: user.name,
      avatar: user.avatar,
    })
    .from(best)
    .innerJoin(user, eq(user.id, best.userId))
    .where(and(eq(user.banned, false), ne(user.role, "guest")))
    .orderBy(higher ? desc(best.score) : asc(best.score), asc(best.achievedAt))
    .limit(Math.min(Math.max(limit, 1), 100));

  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export type RecentRun = { id: string; gameId: GameId; score: number; won: boolean; createdAt: Date };

/** A user's most recent runs (optionally for one game). */
export async function getRecentRuns(userId: string, opts: DbOpts & { gameId?: GameId; limit?: number } = {}): Promise<RecentRun[]> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ id: arcadeScores.id, gameId: arcadeScores.gameId, score: arcadeScores.score, won: arcadeScores.won, createdAt: arcadeScores.createdAt })
    .from(arcadeScores)
    .where(and(eq(arcadeScores.userId, userId), opts.gameId ? eq(arcadeScores.gameId, opts.gameId) : undefined))
    .orderBy(desc(arcadeScores.createdAt))
    .limit(Math.min(Math.max(opts.limit ?? 10, 1), 100));
  return rows.map((row) => ({ ...row, gameId: row.gameId as GameId }));
}

export type RecordedScore = {
  runId: string;
  isPersonalBest: boolean;
  /** The user's best after this run (null if no counting run yet, e.g. a lost timed game). */
  best: number | null;
  xpAwarded: number;
};

/**
 * Validate and store a finished run, award `game_played` XP (daily-capped), and award the
 * "arcade-high-score" / "arcade-explorer" badges. Throws `UserFacingError` for invalid input.
 */
export async function recordScore(player: SessionUser, gameId: string, result: GameResult, opts: DbOpts = {}): Promise<RecordedScore> {
  if (!can(player, "games.play")) throw new UserFacingError("Your account can't play games right now.");
  const validation = validateGameResult(gameId, result);
  if (!validation.ok) throw new UserFacingError(validation.error);
  const { value } = validation;
  const database = opts.db ?? defaultDb;

  const previousBest = await getPersonalBest(player.id, value.gameId, { db: database });
  const [run] = await database
    .insert(arcadeScores)
    .values({ userId: player.id, gameId: value.gameId, score: value.score, won: value.won, meta: value.meta })
    .returning({ id: arcadeScores.id });

  const counts = GAMES[value.gameId].higherIsBetter || value.won;
  const isPersonalBest = counts && (previousBest === null || isBetterScore(value.gameId, value.score, previousBest));
  const best = counts ? bestOf(value.gameId, previousBest, value.score) : previousBest;

  const reward = await award(player.id, REWARDS.game_played, "game_played", { refType: "arcade_game", refId: value.gameId, db: database });

  if (isPersonalBest && previousBest !== null) await awardBadge(player.id, "arcade-high-score", { db: database });
  const [{ played }] = await database
    .select({ played: countDistinct(arcadeScores.gameId) })
    .from(arcadeScores)
    .where(eq(arcadeScores.userId, player.id));
  if (Number(played) >= GAME_IDS.length) await awardBadge(player.id, "arcade-explorer", { db: database });

  return { runId: run.id, isPersonalBest, best, xpAwarded: reward.xp };
}
