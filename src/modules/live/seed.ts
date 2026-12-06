import "server-only";
import type { SeedContext } from "@/lib/seed/types";

/** Rooms are real host-owned activity, not seed content (including in development). */
export async function seed({ log }: SeedContext): Promise<void> {
  log("Live Quiz ready; hosts select published Practice quizzes. No live rooms seeded.");
}
