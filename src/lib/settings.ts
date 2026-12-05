import "server-only";
import { cache } from "react";
import { z } from "zod";
import { db as defaultDb, type Database } from "@/db";
import { siteSettings } from "@/db/schema";
import { audit } from "@/lib/audit";

export type Announcement = { text: string; href?: string; tone: "info" | "celebrate" | "warning" };

export type SiteSettings = {
  /** Banner shown at the top of the members area (null = none). */
  announcement: Announcement | null;
  /** When true, posts by members/alumni start as "pending" until a moderator approves them. */
  premoderation: boolean;
  /** Global switch for opt-in leaderboards. */
  leaderboardsEnabled: boolean;
  /** When false, invite codes cannot be redeemed. */
  registrationOpen: boolean;
};

export type SettingKey = keyof SiteSettings;

export const DEFAULT_SETTINGS: SiteSettings = {
  announcement: null,
  premoderation: true,
  leaderboardsEnabled: true,
  registrationOpen: true,
};

/** Validation for each stored value (invalid rows fall back to the default). */
export const SETTING_SCHEMAS: { [K in SettingKey]: z.ZodType<SiteSettings[K]> } = {
  announcement: z
    .object({
      text: z.string().trim().min(1).max(280),
      href: z
        .string()
        .trim()
        .max(300)
        .refine((value) => value.startsWith("/") && !value.startsWith("//"), { error: "Links must be relative, e.g. /meetings" })
        .optional(),
      tone: z.enum(["info", "celebrate", "warning"]),
    })
    .nullable(),
  premoderation: z.boolean(),
  leaderboardsEnabled: z.boolean(),
  registrationOpen: z.boolean(),
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

function isSettingKey(key: string): key is SettingKey {
  return (SETTING_KEYS as string[]).includes(key);
}

async function loadSettings(database: Database): Promise<SiteSettings> {
  const rows = await database.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings);
  const settings: SiteSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (!isSettingKey(row.key)) continue;
    const parsed = SETTING_SCHEMAS[row.key].safeParse(row.value);
    if (parsed.success) (settings as Record<SettingKey, unknown>)[row.key] = parsed.data;
  }
  return settings;
}

const loadDefaultSettings = cache(() => loadSettings(defaultDb));

/** All site settings, merged over `DEFAULT_SETTINGS`. Deduplicated per request. */
export async function getSettings(opts: { db?: Database } = {}): Promise<SiteSettings> {
  return opts.db ? loadSettings(opts.db) : loadDefaultSettings();
}

/** One site setting (typed). */
export async function getSetting<K extends keyof SiteSettings>(key: K, opts: { db?: Database } = {}): Promise<SiteSettings[K]> {
  return (await getSettings(opts))[key];
}

/**
 * Validate and store a setting, then write an audit entry. **Callers must authorize first**
 * (`can(user, "settings.manage")`). Returns the stored value.
 */
export async function setSetting<K extends keyof SiteSettings>(
  key: K,
  value: SiteSettings[K],
  actorId: string | null,
  opts: { db?: Database } = {},
): Promise<SiteSettings[K]> {
  const database = opts.db ?? defaultDb;
  const parsed = SETTING_SCHEMAS[key].parse(value) as SiteSettings[K];
  await database
    .insert(siteSettings)
    .values({ key, value: parsed, updatedBy: actorId, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value: parsed, updatedBy: actorId, updatedAt: new Date() },
    });
  await audit(actorId, "settings.updated", { targetType: "setting", targetId: key, meta: { value: parsed } }, { db: database });
  return parsed;
}

/** Insert any missing settings with their defaults (used by the seed script). */
export async function ensureDefaultSettings(opts: { db?: Database } = {}): Promise<number> {
  const database = opts.db ?? defaultDb;
  const inserted = await database
    .insert(siteSettings)
    .values(SETTING_KEYS.map((key) => ({ key, value: DEFAULT_SETTINGS[key] })))
    .onConflictDoNothing()
    .returning({ key: siteSettings.key });
  return inserted.length;
}
