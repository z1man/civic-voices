import { expect, test } from "@playwright/test";

/**
 * Smoke tests: the public site renders, the members area is protected, and a seeded demo member can
 * sign in. Needs `npm run db:seed` with SEED_DEMO_USERS=true (password from SEED_DEMO_PASSWORD).
 */

test("home page renders", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator("body")).toContainText("Civic Voices");
});

test("members area sends signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/hub");
  await expect(page).toHaveURL(/\/login\?next=%2Fhub/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("wrong password shows a friendly error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Username").fill("member_demo");
  await page.getByLabel("Password", { exact: true }).fill("definitely-not-it");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "don't match" })).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveValue("member_demo");
});

test("member_demo can sign in and open the hub", async ({ page }) => {
  const password = process.env.SEED_DEMO_PASSWORD;
  test.skip(!password, "SEED_DEMO_PASSWORD is not set");

  await page.goto("/login?next=%2Fhub");
  await page.getByLabel("Username").fill("member_demo");
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();

  await page.waitForURL(/\/hub$/);
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name.endsWith("session_token"))).toBe(true);

  const response = await page.goto("/hub");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.locator("main").first()).toBeVisible();
});
