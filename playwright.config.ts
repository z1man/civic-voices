import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

loadEnvConfig(process.cwd());

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

/**
 * End-to-end smoke tests (`npm run e2e`). Reuses the dev server on :3000 when it is running
 * (otherwise starts one). Chromium only. On machines without Playwright's bundled browser, run with
 * PLAYWRIGHT_CHANNEL=chrome (or msedge) to use the installed browser instead.
 */
export default defineConfig({
  testDir: "./e2e",
  // The user guide has its own site, database and command (playwright.guide.config.ts).
  testIgnore: "guide/**",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
    },
  ],
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
