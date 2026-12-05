import "server-only";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { poolConfigFromEnv } from "./config";
import * as schema from "./schema";

export { schema };
export type Schema = typeof schema;

/**
 * Any Drizzle Postgres database or transaction with the full app schema: the node-postgres `db`
 * below, a PGlite test database (`createTestDb()` in `@/test/db`), or the `tx` inside
 * `db.transaction(async (tx) => …)`. Accept this type in services that should work in all three.
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;

/** Shorthand for "a database or the current transaction". Same type as `Database`. */
export type DbOrTx = Database;

type GlobalDb = { __civicPool?: Pool };
const globalForDb = globalThis as typeof globalThis & GlobalDb;

function getPool(): Pool {
  if (!globalForDb.__civicPool) {
    // Don't throw at import time (e.g. `next build` without a database); queries fail clearly instead.
    if (!process.env.DATABASE_URL) console.warn("[db] DATABASE_URL is not set — database queries will fail.");
    const pool = new Pool(process.env.DATABASE_URL ? poolConfigFromEnv() : {});
    pool.on("error", (err) => console.error("[db] idle client error", err));
    globalForDb.__civicPool = pool;
  }
  return globalForDb.__civicPool;
}

/**
 * The app database (node-postgres pool, server only). The pool lives on `globalThis` so dev HMR
 * reuses its connections; the Drizzle wrapper is rebuilt on each evaluation so relational queries
 * (`db.query.*`) see newly added tables. In Vitest, `@/db` is swapped for the PGlite test database.
 */
export const db = drizzle({ client: getPool(), schema });

/** Close the pool (scripts only — the app keeps it open). */
export async function closeDb(): Promise<void> {
  const pool = globalForDb.__civicPool;
  globalForDb.__civicPool = undefined;
  await pool?.end();
}
