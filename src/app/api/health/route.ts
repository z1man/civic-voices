import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Startup/readiness probe for the container platform. Pings the database; never returns secrets or
 * configuration details. (Liveness is `/api/health/live`, which doesn't depend on the database.)
 */
export async function GET(): Promise<Response> {
  const started = Date.now();
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000)),
    ]);
    return Response.json(
      { status: "ok", db: "up", latencyMs: Date.now() - started },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ status: "error", db: "down" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
