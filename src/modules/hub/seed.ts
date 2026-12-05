import type { SeedContext } from "@/lib/seed/types";
import { awardBadge } from "@/lib/badges";

/**
 * Idempotent seed for the "hub" module. The hub has no content of its own; in development the demo
 * accounts get the "Welcome Aboard" badge real members receive at sign-up (the seed creates them
 * directly, without the invite flow), so the dashboard has something to celebrate.
 */
export async function seed({ db, env, demo, log }: SeedContext): Promise<void> {
  if (env !== "development") return;
  const ids = [demo.memberId, demo.leaderId, demo.alumniId].filter((id): id is string => Boolean(id));
  let awarded = 0;
  for (const id of ids) {
    if (await awardBadge(id, "welcome", { db })) awarded += 1;
  }
  log(ids.length ? `welcome badge: ${awarded} new, ${ids.length - awarded} already had it` : "no demo accounts");
}
