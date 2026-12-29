import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db";
import { user } from "@/db/schema";
import { rolesWith } from "@/lib/auth/permissions";
import { meetingsRsvps } from "./schema";

// Not in mutations.ts: the seed needs it, and the container runs the seed without Next.js.
/** Active accounts with a going/maybe RSVP for a meeting (reminder, cancellation and change notices). */
export async function rsvpRecipients(database: Database, meetingId: string, exceptUserId?: string): Promise<string[]> {
  const rows = await database
    .select({ id: user.id })
    .from(meetingsRsvps)
    .innerJoin(user, eq(user.id, meetingsRsvps.userId))
    .where(
      and(
        eq(meetingsRsvps.meetingId, meetingId),
        inArray(meetingsRsvps.response, ["going", "maybe"]),
        eq(user.banned, false),
        inArray(user.role, [...rolesWith("rewards.earn")]),
      ),
    );
  return rows.map((row) => row.id).filter((id) => id !== exceptUserId);
}
