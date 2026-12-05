/**
 * Postgres connection settings shared by the app (`src/db/index.ts`) and the scripts in `scripts/`.
 * No `server-only` import so plain Node scripts can use it.
 *
 * SSL follows libpq `sslmode` semantics: `require` encrypts without verifying the certificate,
 * `verify-ca` / `verify-full` also verify it. `disable` (or no sslmode) means no TLS.
 */
import type { ClientConfig, PoolConfig } from "pg";

export function poolConfigFromEnv(env: NodeJS.ProcessEnv = process.env): PoolConfig {
  const raw = env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local (see docs/ARCHITECTURE.md § Environment variables).");
  }
  const url = new URL(raw);
  const sslmode = url.searchParams.get("sslmode");
  // pg lets connection-string params override explicit options, so strip sslmode and set `ssl` ourselves.
  url.searchParams.delete("sslmode");
  const ssl =
    sslmode && sslmode !== "disable" && sslmode !== "allow" && sslmode !== "prefer"
      ? { rejectUnauthorized: sslmode === "verify-ca" || sslmode === "verify-full" }
      : undefined;
  return {
    connectionString: url.toString(),
    ssl,
    max: Number(env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

/** True when DATABASE_URL points at this machine (used by dev-only scripts such as db:reset). */
export function isLocalDatabase(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.DATABASE_URL;
  if (!raw) return false;
  const host = new URL(raw).hostname.replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

/** Settings for a single `pg.Client` (scripts: migrations, reset). */
export function clientConfigFromEnv(env: NodeJS.ProcessEnv = process.env): ClientConfig {
  const { connectionString, ssl, connectionTimeoutMillis } = poolConfigFromEnv(env);
  return { connectionString, ssl, connectionTimeoutMillis };
}
