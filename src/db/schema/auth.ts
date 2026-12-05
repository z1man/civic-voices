/**
 * Better Auth tables (user / session / account / verification) for Better Auth 1.7 with the
 * `username` and `admin` plugins plus Civic Voices' additional user fields.
 *
 * - Property names (camelCase) must match Better Auth's field names — the Drizzle adapter validates
 *   this at startup. Column names are snake_case.
 * - The extra user fields are declared as `user.additionalFields` in `src/lib/auth/auth.ts`; keep the
 *   two in sync.
 * - `email` is a placeholder (`<uuid>@users.civicvoices.invalid`). Never select it for display.
 * - Relative imports only: drizzle-kit loads this file outside Next.js.
 */
import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { AgeBand, AvatarConfig, ConsentStatus, Role } from "../../lib/auth/types";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

export const user = pgTable(
  "user",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Display name ("First name + last initial"). Shown inside the members area. */
    name: text("name").notNull(),
    /** Placeholder only — never displayed, exported, or emailed. */
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    // username plugin — stored lowercase; `displayUsername` keeps the typed form.
    username: text("username").notNull().unique(),
    displayUsername: text("display_username"),
    // admin plugin
    role: text("role").$type<Role>().default("member").notNull(),
    banned: boolean("banned").default(false).notNull(),
    banReason: text("ban_reason"),
    banExpires: timestamp("ban_expires", { withTimezone: true }),
    // Civic Voices additional fields
    grade: integer("grade"),
    ageBand: text("age_band").$type<AgeBand>().default("teen").notNull(),
    consentStatus: text("consent_status").$type<ConsentStatus>().default("not_required").notNull(),
    // Keys in Postgres' jsonb order (color, emoji) so `drizzle-kit push` sees no diff on every run.
    avatar: jsonb("avatar").$type<AvatarConfig>().default({ color: "teal", emoji: "fox" }).notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
  },
  (t) => [index("user_role_idx").on(t.role)],
);

export const session = pgTable(
  "session",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // admin plugin
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** Better Auth password hash (scrypt). Credential accounts use providerId "credential". */
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);
