import type { SeedContext } from "@/lib/seed/types";

/** Idempotent seed for the "qa" module (real content + optional dev demo data). */
export async function seed(ctx: SeedContext): Promise<void> {
  void ctx;
}
