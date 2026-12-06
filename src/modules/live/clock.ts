import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { liveSessions } from "./schema";

/** Call after acquiring the room lock: transaction-start time can predate a wait for that lock. */
export async function roomClock(database: Database, sessionId: string): Promise<Date> {
  const [row] = await database.select({
    now: sql<string>`clock_timestamp()::text`,
  }).from(liveSessions).where(eq(liveSessions.id, sessionId)).limit(1);
  if (!row) throw new Error("The locked live room disappeared.");
  return new Date(row.now);
}
