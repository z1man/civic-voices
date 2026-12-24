import type { Database } from "@/db";

/** Passed to every module's `seed()` by `scripts/seed.ts`. Seeds must be idempotent. */
export type SeedContext = {
  db: Database;
  /** "production" seeds real content only; "development" may also add demo activity. */
  env: "development" | "production" | "test";
  /** The bootstrap admin's user id (always present). */
  adminId: string;
  /** Demo accounts exist only in development when SEED_DEMO_USERS=true. */
  demo: { memberId?: string; leaderId?: string; alumniId?: string; guestId?: string; waitingId?: string };
  log: (message: string) => void;
};

export type SeedFn = (ctx: SeedContext) => Promise<void>;
