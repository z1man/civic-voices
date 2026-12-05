/**
 * Test replacement for `@/db` (wired up by the alias in vitest.config.ts).
 *
 * `db` is a proxy to the "current" test database set with `setTestDb()` — usually via `setupTestDb()`
 * from `@/test/db`, which gives every test a fresh in-memory PGlite database. That way services
 * that `import { db } from "@/db"` run unchanged against an isolated database.
 */
import * as schema from "../db/schema";
import type { Database } from "../db/index";

export type { Database, DbOrTx, Schema } from "../db/index";
export { schema };

let current: Database | null = null;

/** Point `@/db`'s `db` at a test database (or `null` to clear). */
export function setTestDb(database: Database | null): void {
  current = database;
}

/** The database `@/db` currently points at (throws if none). */
export function getTestDb(): Database {
  if (!current) {
    throw new Error(
      "No test database is active. In your test file call `const t = setupTestDb()` (from \"@/test/db\") " +
        "or `setTestDb(await createTestDb())` before code that uses `db` from \"@/db\".",
    );
  }
  return current;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const target = getTestDb() as unknown as Record<PropertyKey, unknown>;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
  },
  has(_target, prop) {
    return Reflect.has(getTestDb() as object, prop);
  },
});

/** No-op in tests (the real `closeDb` ends the pg pool). */
export async function closeDb(): Promise<void> {}
