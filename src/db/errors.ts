/** Helpers for recognizing Postgres errors (works for node-postgres, PGlite, and Drizzle-wrapped errors). */

type PgLikeError = { code?: unknown; constraint?: unknown; constraint_name?: unknown; cause?: unknown };

function* errorChain(error: unknown): Generator<PgLikeError> {
  let current: unknown = error;
  for (let depth = 0; current && typeof current === "object" && depth < 5; depth++) {
    yield current as PgLikeError;
    current = (current as PgLikeError).cause;
  }
}

/** The SQLSTATE code (e.g. "23505") from an error or any of its causes. */
export function pgErrorCode(error: unknown): string | undefined {
  for (const e of errorChain(error)) {
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e.code;
  }
  return undefined;
}

/** True for unique-constraint violations, optionally only for a constraint whose name contains `constraint`. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (const e of errorChain(error)) {
    if (e.code !== "23505") continue;
    if (!constraint) return true;
    const name = typeof e.constraint === "string" ? e.constraint : typeof e.constraint_name === "string" ? e.constraint_name : "";
    return name.includes(constraint);
  }
  return false;
}
