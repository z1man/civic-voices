import { expect, test } from "@playwright/test";

/**
 * Smoke tests: the public site renders, the user guide works for everyone, the members area is protected, and a seeded
 * demo member can sign in. Needs `npm run db:seed` with SEED_DEMO_USERS=true (password from SEED_DEMO_PASSWORD).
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

test("the user guide answers a question with steps and a picture, on a phone and on paper", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Guide", exact: true }).click();
  await expect(page.getByRole("heading", { name: "How to use Civic Voices", level: 1 })).toBeVisible();
  await page.getByRole("textbox", { name: "Search the guide" }).fill("turn in homework");
  await page.getByRole("link", { name: /Write your work and turn it in/ }).click();
  await expect(page).toHaveURL(/\/guide\/students\/classes#turn-in$/);

  const task = page.getByRole("region", { name: /^Write your work and turn it in/ });
  await expect(task.getByRole("listitem").filter({ hasText: "Turn in" }).first()).toBeVisible();
  const picture = task.getByRole("img").first();
  await picture.scrollIntoViewIfNeeded();
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(500);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByText("All topics for students").click();
  await expect(page.getByRole("navigation", { name: "Guide topics" }).getByRole("link", { name: "Speech Studio" })).toBeVisible();

  await page.goto("/guide/students/print");
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await expect(page.getByRole("heading", { name: /Classes$/, level: 2 })).toBeVisible();

  // An old link says so, and answers with a real 404.
  for (const path of ["/guide/nope", "/guide/students/nope"]) {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "This page of the guide isn't here" })).toBeVisible();
  }
});
