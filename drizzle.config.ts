import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

/**
 * drizzle-kit config.
 * - Dev: `npm run db:sync` (serialized `drizzle-kit push`) applies schema changes to the local DB.
 * - Release: `npm run db:generate` writes SQL migrations to ./drizzle; `npm run db:migrate` applies them.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  verbose: false,
  strict: false,
});
