import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

loadEnvConfig(process.cwd());

/** Carries out the user guide in a browser (`npm run guide`): one walk per task, on its own database and site. */
export default defineConfig({
  testDir: "./e2e/guide",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices["Desktop Chrome"],
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    baseURL: process.env.E2E_BASE_URL,
    actionTimeout: 10_000,
    // It types the passwords of the demo accounts.
    trace: "off",
  },
});
