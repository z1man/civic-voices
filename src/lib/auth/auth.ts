import "server-only";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
// "minimal" = Better Auth without the bundled Kysely layer (we use the Drizzle adapter).
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { SESSION_MAX_AGE_SEC } from "./session-cookie";
import { USERNAME_MAX, USERNAME_MIN, USERNAME_PATTERN } from "./validation";

function trustedOrigins(): string[] {
  const fromEnv = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "").split(","),
  ];
  const origins = new Set<string>();
  for (const value of fromEnv) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // ignore malformed entries
    }
  }
  return [...origins];
}

function createAuth() {
  return betterAuth({
    appName: "Civic Voices",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: trustedOrigins(),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
      transaction: true,
    }),
    emailAndPassword: {
      enabled: true,
      // Public sign-up is off: accounts are created only through invite codes.
      disableSignUp: true,
      autoSignIn: false,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 100,
    },
    user: {
      // Keep in sync with src/db/schema/auth.ts. `input: false` = never settable through Better Auth
      // endpoints; our own services write them.
      additionalFields: {
        grade: { type: "number", required: false, input: false },
        ageBand: { type: ["under13", "teen", "adult"], required: false, input: false, defaultValue: "teen" },
        consentStatus: {
          type: ["not_required", "pending", "granted"],
          required: false,
          input: false,
          defaultValue: "not_required",
        },
        avatar: { type: "json", required: false, input: false },
        mustChangePassword: { type: "boolean", required: false, input: false, defaultValue: false },
      },
      changeEmail: { enabled: false },
      deleteUser: { enabled: false },
    },
    session: {
      expiresIn: SESSION_MAX_AGE_SEC,
      // While in use, the 30 days start again at most once a day. The browser's cookie: `keepSignedIn`.
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
    },
    // Defense in depth (the route handler already allow-lists endpoints).
    disabledPaths: [
      "/sign-up/email",
      "/sign-in/email",
      "/update-user",
      "/change-email",
      "/delete-user",
      "/request-password-reset",
      "/reset-password",
      "/send-verification-email",
      "/verify-email",
      "/is-username-available",
      "/admin/impersonate-user",
      "/admin/create-user",
      "/admin/set-role",
      "/admin/update-user",
    ],
    telemetry: { enabled: false },
    plugins: [
      username({
        minUsernameLength: USERNAME_MIN,
        maxUsernameLength: USERNAME_MAX,
        usernameValidator: (value) => USERNAME_PATTERN.test(value),
        // Lowercase first, then validate, so "Member_Demo" signs in as "member_demo".
        validationOrder: { username: "post-normalization" },
      }),
      admin({
        defaultRole: "member",
        adminRoles: ["admin"],
        bannedUserMessage: "This account is paused. Please talk to the club advisor.",
      }),
      // Must stay last so Set-Cookie headers from other plugins reach Next's cookie store.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/**
 * The Better Auth server instance, created on first use (never at import time, so `next build`
 * and scripts don't need auth secrets).
 *
 * App code should NOT call `getAuth().api.*` directly — use `@/lib/auth/session` (reads) and the
 * actions in `@/lib/auth/actions` / services in `@/lib/auth/admin` (writes), which add validation,
 * rate limits and audit logging. Accounts are created by our invite flow (`createAccount` in
 * `./accounts`), never by Better Auth's sign-up endpoint (disabled). Only a small allow-list of
 * HTTP endpoints is exposed in `src/app/api/auth/[...all]/route.ts`.
 */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
