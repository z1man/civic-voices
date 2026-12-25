/** Helpers shared by the browser journeys (M3 and M6). Only for a local site and a local civic_dev / civic_ci database. */
import { randomInt } from "node:crypto";
import { expect, type Browser, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { z } from "zod";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const CLUB_TIME_ZONE = "America/Los_Angeles";
export const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const CHECK_IN_CODE = /^[2-9A-HJKMNP-Z]{6}$/;
/** Consonants only, so the run id never reads as a word to the profanity filter (and stays searchable). */
const RUN_LETTERS = "bdghjmnpqrvwxz";

export function newRunId(): string {
  let value = Date.now() * 100 + randomInt(100);
  let id = "";
  do {
    id = RUN_LETTERS[value % RUN_LETTERS.length] + id;
    value = Math.floor(value / RUN_LETTERS.length);
  } while (value > 0);
  return id;
}

/** Today's club day (YYYY-MM-DD) and the minutes since midnight, in club time. */
export function clubNow(): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: `${part("year")}-${part("month")}-${part("day")}`, minutes: Number(part("hour")) * 60 + Number(part("minute")) };
}

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const lastSegment = (page: Page) => new URL(page.url()).pathname.split("/").at(-1);

export async function signIn(page: Page, username: string, password: string | undefined) {
  if (!password) throw new Error(`A password for ${username} is required for browser checks.`);
  await page.goto("/login?next=%2Fhub", { waitUntil: "load" });
  await page.getByLabel("Username", { exact: true }).fill(username);
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(passwordInput).toBeVisible();
  await passwordInput.fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/hub$/);
}

/** Keyboard selection (also proves the visually hidden radios and checkboxes are reachable). */
export async function choose(input: Locator) {
  await input.focus();
  await input.press("Space");
  await expect(input).toBeChecked();
}

/** Keyboard activation for buttons in sticky bottom bars, which share their corner with toasts. */
export async function activate(button: Locator) {
  await button.focus();
  await button.press("Enter");
}

export async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

/** Words and codes that go on in the next line in their middle. Then their place is too narrow, or their letters are too big. */
function brokenWords(): string[] {
  const found = new Set<string>();
  const range = document.createRange();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    const parent = text.parentElement;
    if (!parent || parent.closest("script, style, noscript, textarea, svg") || getComputedStyle(parent).wordBreak === "break-all") continue;
    for (const { 0: word, index } of text.data.matchAll(/[\p{L}\p{N}'’]{2,}/gu)) {
      if (/^[bdghjmnpqrvwxz]{8,}/i.test(word)) continue; // the id of a test run, longer than any real word
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      if (new Set([...range.getClientRects()].filter((part) => part.width > 0).map((part) => Math.round(part.top))).size > 1) found.add(word);
    }
  }
  return [...found];
}

export async function noBrokenWords(page: Page) {
  await expect.poll(() => page.evaluate(brokenWords), { message: `broken words at ${page.viewportSize()?.width} pixels` }).toEqual([]);
}

/** A desktop, an upright tablet and a phone. On each of them, everything has enough room. */
export async function captureLayouts(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await noBrokenWords(page);
  await page.screenshot({ path: info.outputPath(`${name}-desktop.png`), fullPage: true, animations: "disabled", caret: "initial" });
  await page.setViewportSize({ width: 820, height: 1180 });
  await noOverflow(page);
  await noBrokenWords(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  await noOverflow(page);
  await noBrokenWords(page);
  await page.screenshot({ path: info.outputPath(`${name}-mobile-dark.png`), fullPage: true, animations: "disabled", caret: "initial" });
  // The narrowest phones, and a computer that is zoomed in to 400 percent.
  await page.setViewportSize({ width: 320, height: 640 });
  await noOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
}

/** A page other members can't open: the not-found heading, and the private text isn't in the HTML. */
export async function expectUnavailable(page: Page, path: string, heading: string, privateText: string) {
  const response = await page.goto(path, { waitUntil: "load" });
  if (!response) throw new Error(`${path} did not return a response.`);
  // A streamed Next.js not-found response can keep HTTP 200.
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  expect(await response.text()).not.toContain(privateText);
}

/**
 * A deleted item is gone for its author too. (Only the heading is checked: the author's own notifications,
 * e.g. "New reply to …", may still quote the title.)
 */
export async function expectDeleted(page: Page, path: string, heading: string) {
  await page.goto(path, { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
}

/** Confirms an alert dialog (ConfirmDialog / ConfirmAction) and waits for it to close. */
export async function confirm(page: Page, title: string, button: string) {
  const dialog = page.getByRole("alertdialog", { name: title });
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** Opens a "More actions" menu inside `scope` and picks an item. */
export async function menuAction(page: Page, scope: Locator, menu: string, item: string) {
  await scope.getByRole("button", { name: menu, exact: true }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

/** The site origin, after checking that both the site and the database are local. */
export function localOrigin(baseURL: string | undefined): string {
  const target = new URL(baseURL ?? "http://localhost:3000");
  if (!LOCAL_HOSTS.includes(target.hostname)) throw new Error("Browser journeys only run against a local development/CI site.");
  const database = z.url().safeParse(process.env.DATABASE_URL);
  if (!database.success) throw new Error("A local DATABASE_URL is required for browser checks.");
  const databaseUrl = new URL(database.data);
  if (!LOCAL_HOSTS.includes(databaseUrl.hostname) || !["/civic_dev", "/civic_ci"].includes(databaseUrl.pathname)) {
    throw new Error("Browser journeys require the local development or CI database.");
  }
  return target.origin;
}

/** One desktop browser context per person. */
export function openContexts(browser: Browser, origin: string, count: number): Promise<BrowserContext[]> {
  return Promise.all(
    Array.from({ length: count }, () =>
      browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" })),
  );
}

/** Runs every cleanup even when one fails, closes the contexts, then reports all failures together. */
export async function cleanUp(contexts: BrowserContext[], steps: (() => Promise<void>)[], label: string): Promise<void> {
  const errors: unknown[] = [];
  try {
    for (const step of steps) {
      try {
        await step();
      } catch (error) {
        errors.push(error);
      }
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
  if (errors.length) throw new AggregateError(errors, `${label} browser fixture cleanup failed.`);
}
