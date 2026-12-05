/**
 * Drizzle tables for the "arcade" module.
 * - Prefix every table name with "arcade_" (e.g. pgTable("arcade_items", ...)).
 * - Use RELATIVE imports in schema files (drizzle-kit loads them outside Next.js), e.g.
 *   import { user } from "../../db/schema/auth";
 * - Re-exported from src/db/schema/index.ts.
 */
import { boolean, doublePrecision, index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";

/**
 * One row per finished run. Scores are in the game's `scoreUnit` (see `GAMES` in ./games.ts) and
 * validated server-side against `minScore`/`maxScore` before insert (see ./scores.ts).
 */
export const arcadeScores = pgTable(
  "arcade_scores",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    gameId: text("game_id").notNull(),
    score: doublePrecision("score").notNull(),
    won: boolean("won").notNull().default(false),
    /** Small, non-sensitive run details (moves, durationMs, …). */
    meta: jsonb("meta").$type<Record<string, number | string | boolean>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("arcade_scores_game_score_idx").on(t.gameId, t.score),
    index("arcade_scores_user_game_idx").on(t.userId, t.gameId, t.score),
    index("arcade_scores_user_created_idx").on(t.userId, t.createdAt),
  ],
);
