/**
 * DEV ONLY: wipe the local database (drops and recreates the `public` schema).
 * Refuses to run unless DATABASE_URL points at localhost and NODE_ENV isn't production.
 *
 *   npm run db:reset && npm run db:sync && npm run db:seed
 */
import "./load-env";
import { Client } from "pg";
import { clientConfigFromEnv, isLocalDatabase } from "../src/db/config";

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production" || !isLocalDatabase()) {
    console.error("[db:reset] Refusing to run: DATABASE_URL must point at localhost (and NODE_ENV must not be production).");
    process.exit(1);
  }
  const client = new Client(clientConfigFromEnv());
  await client.connect();
  try {
    const { rows } = await client.query<{ db: string }>("select current_database() as db");
    await client.query("drop schema if exists drizzle cascade");
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
    console.log(`[db:reset] Database "${rows[0]?.db}" is now empty. Next: npm run db:sync && npm run db:seed`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("[db:reset] failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
