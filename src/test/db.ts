/**
 * Database helpers for Vitest. See src/test/README.md for the full pattern.
 *
 * ```ts
 * import { setupTestDb } from "@/test/db";
 * const t = setupTestDb(); // fresh in-memory PGlite DB (full schema) for every test; `@/db` points at it
 *
 * it("awards XP", async () => {
 *   const u = await createTestUser(t.db);
 *   await award(u.id, { xp: 10 }, "forum_post");   // services use `db` from "@/db" → t.db
 * });
 * ```
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { afterEach, beforeEach, inject } from "vitest";
import * as schema from "@/db/schema";
import { setTestDb } from "./db-module";
import { schemaStatements } from "./schema-sql";

export { getTestDb, setTestDb } from "./db-module";

export type TestDatabase = PgliteDatabase<typeof schema> & { $client: PGlite };

let templatePromise: Promise<PGlite> | null = null;

async function statements(): Promise<string[]> {
  let provided: string[] | undefined;
  try {
    provided = inject("dbSchemaStatements");
  } catch {
    provided = undefined;
  }
  return provided?.length ? provided : schemaStatements();
}

/** One PGlite per test file with the schema applied; each test DB is a cheap clone of it. */
function template(): Promise<PGlite> {
  templatePromise ??= (async () => {
    const client = new PGlite();
    for (const statement of await statements()) await client.exec(statement);
    return client;
  })();
  return templatePromise;
}

/**
 * A fresh, isolated in-memory Postgres (PGlite) with the FULL current schema (auth + core + every
 * module's tables). ~0.2s per call after the first (~1–2s) in a test file. Close it with
 * `await testDb.$client.close()` when you create it yourself (`setupTestDb` does this for you).
 */
export async function createTestDb(): Promise<TestDatabase> {
  const base = await template();
  const client = (await base.clone()) as PGlite;
  return drizzle({ client, schema });
}

/**
 * Register `beforeEach`/`afterEach` hooks that give every test a fresh database and point `@/db`
 * at it. Returns a handle whose `.db` is the current test database.
 */
export function setupTestDb(): { readonly db: TestDatabase } {
  let current: TestDatabase | null = null;
  beforeEach(async () => {
    current = await createTestDb();
    setTestDb(current);
  });
  afterEach(async () => {
    setTestDb(null);
    const closing = current;
    current = null;
    await closing?.$client.close();
  });
  return {
    get db(): TestDatabase {
      if (!current) throw new Error("setupTestDb(): the database is only available inside tests and hooks.");
      return current;
    },
  };
}
