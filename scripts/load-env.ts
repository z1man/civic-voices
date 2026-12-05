/**
 * Load .env files the same way Next.js does. Import this FIRST in every script so env vars exist
 * before modules like `@/db` read them.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", { info: () => {}, error: console.error });
