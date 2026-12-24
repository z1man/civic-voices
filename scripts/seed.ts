/**
 * Seed the database (idempotent — safe to run repeatedly):
 * 1. bootstrap admin from SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD (only if no admin exists)
 * 2. default site settings
 * 3. development only: a reusable invite code (printed below) and, when SEED_DEMO_USERS=true,
 *    demo accounts member_demo / leader_demo / alumni_demo / guest_demo / waiting_demo (a member waiting for parent
 *    consent), all with the password SEED_DEMO_PASSWORD
 * 4. a user_stats row for every user
 * 5. every module's seed() from src/modules/seeds.ts, in order — one failing module doesn't stop the rest
 *
 *   npm run db:seed        (runs with the react-server condition so `server-only` imports work)
 */
import "./load-env";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { closeDb, db } from "@/db";
import { invites, siteSettings, user, userStats } from "@/db/schema";
import { audit } from "@/lib/audit";
import { createAccount } from "@/lib/auth/accounts";
import type { AgeBand, AvatarConfig, Role } from "@/lib/auth/types";
import { passwordSchema, usernameSchema } from "@/lib/auth/validation";
import { inviteCode, normalizeInviteCode } from "@/lib/codes";
import type { SeedContext } from "@/lib/seed/types";
import { ensureDefaultSettings } from "@/lib/settings";
import { MODULE_SEEDS } from "@/modules/seeds";

const DEV_INVITE_NOTE = "Development invite (created by db:seed)";

const env: SeedContext["env"] =
  process.env.SEED_ENV === "production" || process.env.NODE_ENV === "production"
    ? "production"
    : process.env.NODE_ENV === "test"
      ? "test"
      : "development";

const log = (message: string) => console.log(`[seed] ${message}`);

async function ensureAdmin(): Promise<string> {
  const [existing] = await db
    .select({ id: user.id, username: user.username })
    .from(user)
    .where(eq(user.role, "admin"))
    .orderBy(asc(user.createdAt))
    .limit(1);
  if (existing) {
    log(`Admin account exists (@${existing.username}).`);
    return existing.id;
  }

  const username = usernameSchema.safeParse(process.env.SEED_ADMIN_USERNAME ?? "admin");
  if (!username.success) throw new Error("SEED_ADMIN_USERNAME must be 3–20 lowercase letters, numbers or underscores.");
  const password = passwordSchema.safeParse(process.env.SEED_ADMIN_PASSWORD ?? "");
  if (!password.success) throw new Error("Set SEED_ADMIN_PASSWORD (8–100 characters) to create the first admin account.");

  const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.username, username.data)).limit(1);
  if (taken) {
    throw new Error(`No admin exists, but @${username.data} is a non-admin account. Choose another SEED_ADMIN_USERNAME.`);
  }
  const { id } = await createAccount({
    username: username.data,
    displayName: process.env.SEED_ADMIN_DISPLAY_NAME?.trim() || "Club Advisor",
    password: password.data,
    role: "admin",
    grade: null,
    ageBand: "adult",
    consentStatus: "not_required",
    avatar: { emoji: "owl", color: "ink" },
  });
  await audit(null, "seed.admin_created", { targetType: "user", targetId: id, meta: { username: username.data } });
  log(`Created admin account @${username.data}.`);
  return id;
}

async function ensureDevInvite(adminId: string): Promise<string | null> {
  if (env === "production") return null;
  const fixed = process.env.SEED_DEV_INVITE_CODE ? normalizeInviteCode(process.env.SEED_DEV_INVITE_CODE) : null;
  const [existing] = await db
    .select()
    .from(invites)
    .where(fixed ? eq(invites.code, fixed) : and(eq(invites.note, DEV_INVITE_NOTE), isNull(invites.revokedAt)))
    .orderBy(asc(invites.createdAt))
    .limit(1);
  if (existing) {
    // Keep the dev code usable forever.
    await db
      .update(invites)
      .set({ revokedAt: null, expiresAt: null, maxUses: Math.max(existing.maxUses, existing.uses + 1000) })
      .where(eq(invites.id, existing.id));
    return existing.code;
  }
  const [created] = await db
    .insert(invites)
    .values({ code: fixed ?? inviteCode(), role: "member", maxUses: 1000, expiresAt: null, note: DEV_INVITE_NOTE, createdBy: adminId })
    .returning({ code: invites.code });
  return created.code;
}

type DemoUser = {
  key: keyof SeedContext["demo"];
  username: string;
  displayName: string;
  role: Role;
  grade: number | null;
  ageBand: AgeBand;
  avatar: AvatarConfig;
};

const DEMO_USERS: DemoUser[] = [
  { key: "memberId", username: "member_demo", displayName: "Maya R.", role: "member", grade: 8, ageBand: "teen", avatar: { emoji: "otter", color: "sky" } },
  { key: "leaderId", username: "leader_demo", displayName: "Leo K.", role: "leader", grade: 10, ageBand: "teen", avatar: { emoji: "owl", color: "grape" } },
  { key: "alumniId", username: "alumni_demo", displayName: "Ava T.", role: "alumni", grade: null, ageBand: "adult", avatar: { emoji: "fox", color: "coral" } },
  { key: "guestId", username: "guest_demo", displayName: "Rosa P.", role: "guest", grade: null, ageBand: "adult", avatar: { emoji: "owl", color: "leaf" } },
  { key: "waitingId", username: "waiting_demo", displayName: "Ben S.", role: "member", grade: 6, ageBand: "under13", avatar: { emoji: "otter", color: "sun" } },
];

async function ensureDemoUsers(): Promise<SeedContext["demo"]> {
  const demo: SeedContext["demo"] = {};
  if (env === "production" || process.env.SEED_DEMO_USERS !== "true") return demo;
  const password = passwordSchema.safeParse(process.env.SEED_DEMO_PASSWORD ?? "");
  if (!password.success) {
    log("SEED_DEMO_USERS=true but SEED_DEMO_PASSWORD is missing or shorter than 8 characters — skipping demo users.");
    return demo;
  }
  for (const d of DEMO_USERS) {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.username, d.username)).limit(1);
    if (existing) {
      demo[d.key] = existing.id;
      continue;
    }
    const { id } = await createAccount({
      username: d.username,
      displayName: d.displayName,
      password: password.data,
      role: d.role,
      grade: d.grade,
      ageBand: d.ageBand,
      avatar: d.avatar,
    });
    demo[d.key] = id;
    log(`Created demo account @${d.username} (${d.role}).`);
  }
  return demo;
}

async function main(): Promise<number> {
  const started = Date.now();
  log(`Seeding (${env})…`);

  const adminId = await ensureAdmin();
  const settingsAdded = await ensureDefaultSettings();
  if (settingsAdded) log(`Added ${settingsAdded} default setting(s).`);
  const devInvite = await ensureDevInvite(adminId);
  const demo = await ensureDemoUsers();
  await db.execute(sql`insert into ${userStats} (user_id) select id from ${user} on conflict do nothing`);

  const results: { module: string; ok: boolean; ms: number }[] = [];
  for (const { module, seed } of MODULE_SEEDS) {
    const moduleStarted = Date.now();
    try {
      await seed({ db, env, adminId, demo, log: (message) => console.log(`[seed:${module}] ${message}`) });
      results.push({ module, ok: true, ms: Date.now() - moduleStarted });
    } catch (error) {
      results.push({ module, ok: false, ms: Date.now() - moduleStarted });
      console.error(`[seed:${module}] FAILED:`, error);
    }
  }

  const roleCounts = await db.select({ role: user.role, n: count() }).from(user).groupBy(user.role).orderBy(user.role);
  const [{ n: inviteCount }] = await db.select({ n: count() }).from(invites);
  const [{ n: settingCount }] = await db.select({ n: count() }).from(siteSettings);
  const failed = results.filter((r) => !r.ok);

  console.log("");
  log(`Users: ${roleCounts.map((r) => `${r.role} ${r.n}`).join(", ") || "none"}`);
  log(`Invites: ${inviteCount} · Settings: ${settingCount}`);
  log(`Modules: ${results.map((r) => `${r.ok ? "✓" : "✗"} ${r.module}`).join("  ")}`);
  if (devInvite) log(`Dev invite code: ${devInvite}   (sign up at /signup?code=${devInvite})`);
  if (failed.length) log(`${failed.length} module seed(s) failed: ${failed.map((f) => f.module).join(", ")}`);
  log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
  return failed.length ? 1 : 0;
}

main()
  .then(async (code) => {
    await closeDb();
    process.exit(code);
  })
  .catch(async (error) => {
    console.error("[seed] FAILED:", error instanceof Error ? error.message : error);
    await closeDb().catch(() => {});
    process.exit(1);
  });
