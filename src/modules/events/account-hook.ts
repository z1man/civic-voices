import "server-only";
import { and, asc, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import type { AccountHook } from "@/lib/auth/account-hooks";
import { fillEvent, lockEvent, settleSignUps } from "./internal";
import { eventsEvents, eventsRegistrations } from "./schema";

/** Events that haven't started where someone has a spot or a place in line (cancelled ones too: they can come back). */
async function upcomingSignUps(userId: string, now: Date): Promise<string[]> {
  const rows = await db
    .select({ eventId: eventsRegistrations.eventId })
    .from(eventsRegistrations)
    .innerJoin(eventsEvents, eq(eventsEvents.id, eventsRegistrations.eventId))
    .where(and(eq(eventsRegistrations.userId, userId), ne(eventsRegistrations.status, "cancelled"), gt(eventsEvents.startsAt, now)))
    .orderBy(asc(eventsRegistrations.eventId));
  return rows.map((row) => row.eventId);
}

/** One transaction per event. One that fails is logged and doesn't keep the others from passing their spot on. */
async function forEachEvent(eventIds: readonly string[], run: (eventId: string) => Promise<unknown>): Promise<void> {
  for (const eventId of eventIds) {
    try {
      await run(eventId);
    } catch (error) {
      console.error(`[events] couldn't settle the sign-ups of event ${eventId} after an account changed`, error);
    }
  }
}

/** Keeps spots in use when the advisor changes, pauses, unpauses or deletes an account. */
export const accountHook: AccountHook = {
  module: "events",
  async changed({ userId, actorId, now }) {
    await forEachEvent(await upcomingSignUps(userId, now), (eventId) =>
      db.transaction(async (tx) => settleSignUps(tx, await lockEvent(tx, eventId), { now, actorId, userId })),
    );
  },
  async deleting({ userId, now }) {
    const events = await upcomingSignUps(userId, now);
    // The sign-ups themselves go with the account.
    return events.length > 0 ? () => forEachEvent(events, (eventId) => fillEvent(eventId, now)) : undefined;
  },
};
