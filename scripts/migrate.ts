/**
 * Apply generated SQL migrations (./drizzle) — used at container start and in CI.
 * Holds a Postgres advisory lock so several replicas starting at once don't race.
 *
 *   npm run db:migrate            (MIGRATIONS_DIR overrides ./drizzle)
 *
 * Local development uses `npm run db:sync` (drizzle-kit push) instead.
 */
import "./load-env";
import { existsSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { clientConfigFromEnv } from "../src/db/config";

/** Arbitrary, app-specific advisory lock id ("civic" migrations). */
const MIGRATION_LOCK_ID = 727_001;

async function main(): Promise<void> {
  const migrationsFolder = path.resolve(process.env.MIGRATIONS_DIR ?? "drizzle");
  if (!existsSync(path.join(migrationsFolder, "meta", "_journal.json"))) {
    throw new Error(`No migrations found in ${migrationsFolder}. Run "npm run db:generate" first.`);
  }

  const client = new Client(clientConfigFromEnv());
  await client.connect();
  const started = Date.now();
  try {
    console.log("[migrate] waiting for migration lock…");
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
    console.log(`[migrate] applying migrations from ${path.relative(process.cwd(), migrationsFolder) || "."}`);
    await migrate(drizzle({ client }), { migrationsFolder });
    const { rows } = await client.query<{ n: number }>("select count(*)::int as n from drizzle.__drizzle_migrations");
    console.log(`[migrate] done in ${Date.now() - started} ms (${rows[0]?.n ?? 0} migrations recorded)`);
  } finally {
    await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]).catch(() => {});
    await client.end();
  }
}

main().catch((error) => {
  console.error("[migrate] failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
