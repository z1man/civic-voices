import { expect, request as playwrightRequest, test, type APIRequestContext, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { z } from "zod";

test.use({ trace: "off" });

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

async function signIn(page: Page, username: string, password: string | undefined) {
  if (!password) throw new Error(`A password for ${username} is required for feedback browser checks.`);
  await page.goto("/login?next=%2Fhub", { waitUntil: "load" });
  await page.getByLabel("Username", { exact: true }).fill(username);
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(passwordInput).toBeVisible();
  await passwordInput.fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/hub$/);
}

/** Keyboard selection (also proves the visually hidden radios are reachable). */
async function choose(radio: Locator) {
  await radio.focus();
  await radio.press("Space");
  await expect(radio).toBeChecked();
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function captureLayouts(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: info.outputPath(`${name}-desktop.png`), fullPage: true, animations: "disabled", caret: "initial" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath(`${name}-mobile-dark.png`), fullPage: true, animations: "disabled", caret: "initial" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
}

const agentItemSchema = z.object({
  number: z.number(),
  status: z.string(),
  author: z.object({ alias: z.string(), role: z.string() }),
  replies: z.array(z.object({ from: z.string(), body: z.string(), internal: z.boolean(), hidden: z.boolean() })),
}).passthrough();

test.describe("Feedback journeys", () => {
  test.describe.configure({ mode: "serial" });
  let contexts: BrowserContext[] = [];
  let member: Page;
  let admin: Page;
  let leader: Page;
  let agent: APIRequestContext | null = null;
  let number = 0;
  const stamp = Date.now().toString(36);
  const title = `Browser check ${stamp}: lesson checks overlap on phones`;
  const updateTitle = `Browser check ${stamp}: lesson checks fit on phones`;

  test.beforeAll(async ({ browser, baseURL }) => {
    const target = new URL(baseURL ?? "http://localhost:3000");
    if (!LOCAL_HOSTS.includes(target.hostname)) throw new Error("Feedback browser journeys only run against a local development/CI site.");
    const database = z.url().safeParse(process.env.DATABASE_URL);
    if (!database.success) throw new Error("A local DATABASE_URL is required for feedback browser checks.");
    const databaseUrl = new URL(database.data);
    if (!LOCAL_HOSTS.includes(databaseUrl.hostname) || !["/civic_dev", "/civic_ci"].includes(databaseUrl.pathname)) {
      throw new Error("Feedback browser journeys require the local development or CI database.");
    }
    contexts = await Promise.all([1, 2, 3].map(() =>
      browser.newContext({ baseURL: target.origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" })));
    [member, admin, leader] = await Promise.all(contexts.map((context) => context.newPage()));
    await signIn(member, "member_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(admin, process.env.SEED_ADMIN_USERNAME ?? "admin", process.env.SEED_ADMIN_PASSWORD);
    await signIn(leader, "leader_demo", process.env.SEED_DEMO_PASSWORD);
    if (process.env.AGENT_API_TOKEN) {
      agent = await playwrightRequest.newContext({ baseURL: target.origin, extraHTTPHeaders: { authorization: `Bearer ${process.env.AGENT_API_TOKEN}` } });
    }
  });

  test.afterAll(async () => {
    await agent?.dispose();
    await Promise.all(contexts.map((context) => context.close()));
  });

  test("a member sends feedback from the topbar about the page they are on", async ({}, info) => {
    await member.goto("/learn");
    await member.getByRole("button", { name: "Send feedback" }).click();
    const dialog = member.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Send feedback" })).toBeVisible();
    await expect(dialog.getByText(/Page \/learn · screen \d+×\d+ · light mode/)).toBeVisible();
    await captureLayouts(member, info, "feedback-dialog");

    await dialog.getByRole("button", { name: "Send feedback" }).click();
    await expect(dialog.getByText("Tell us a little more (at least 10 characters).").first()).toBeVisible();
    await choose(dialog.getByRole("radio", { name: /Something's broken/ }));
    await dialog.getByLabel("Tell us more").fill("The three lesson checks overlap the Next button on my phone, so I can't tap it.");
    await dialog.getByLabel(/Short summary/).fill(title);
    await dialog.getByRole("button", { name: "Send feedback" }).click();
    await expect(dialog.getByRole("heading", { name: "Thank you!" })).toBeVisible();
    number = Number((await dialog.getByText(/^#\d+$/).textContent())?.slice(1));
    expect(number).toBeGreaterThan(0);

    await dialog.getByRole("link", { name: "View conversation" }).click();
    await expect(member).toHaveURL(new RegExp(`/feedback/${number}$`));
    await expect(member.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(member.getByRole("link", { name: "/learn" })).toBeVisible();
    await member.goto("/feedback");
    await expect(member.getByRole("link", { name: title })).toBeVisible();
    await captureLayouts(member, info, "feedback-mine");
  });

  test("feedback stays private to its author and the advisor", async () => {
    await leader.goto(`/feedback/${number}`);
    await expect(leader.getByRole("heading", { name: "This feedback isn't available", exact: true })).toBeVisible();
    await expect(leader.getByText("lesson checks overlap the Next button")).toHaveCount(0);
    await leader.goto("/admin/feedback");
    await expect(leader.getByRole("heading", { name: "This page is for the club advisor" })).toBeVisible();
    await expect(leader.getByText(title)).toHaveCount(0);
  });

  test("the advisor replies, keeps a private note, and plans the work", async ({}, info) => {
    await admin.goto("/admin/feedback");
    await expect(admin.getByRole("link", { name: title })).toBeVisible();
    await captureLayouts(admin, info, "feedback-inbox");
    await admin.getByRole("link", { name: title }).click();
    await expect(admin).toHaveURL(new RegExp(`/admin/feedback/${number}$`));

    await choose(admin.getByRole("radio", { name: "Internal note" }));
    await admin.getByRole("textbox", { name: "Note for the team" }).fill("Internal: probably the sticky footer on small screens.");
    await admin.getByRole("button", { name: "Save note" }).click();
    await expect(admin.getByText("Internal: probably the sticky footer on small screens.")).toBeVisible();

    await choose(admin.getByRole("radio", { name: "Reply to member" }));
    await admin.getByRole("textbox", { name: "Your reply" }).fill("Thanks for the clear details! We can see it on a phone too.");
    await admin.getByRole("button", { name: "Send", exact: true }).click();
    await expect(admin.getByText("Thanks for the clear details! We can see it on a phone too.")).toBeVisible();

    await admin.getByRole("combobox", { name: "Status" }).selectOption("planned");
    await admin.getByLabel(/Note to the member/).fill("It's on the list for this week.");
    await admin.getByRole("button", { name: "Mark as Planned" }).click();
    await expect(admin.getByRole("button", { name: "Currently Planned" })).toBeVisible();
    await captureLayouts(admin, info, "feedback-admin-thread");

    await member.goto(`/feedback/${number}`);
    await expect(member.getByText("Thanks for the clear details! We can see it on a phone too.")).toBeVisible();
    await expect(member.getByText("It's on the list for this week.")).toBeVisible();
    await expect(member.getByText("Internal: probably the sticky footer")).toHaveCount(0);
    await expect(member.getByText("Planned").first()).toBeVisible();
    await captureLayouts(member, info, "feedback-member-thread");
    await member.goto("/hub/notifications");
    await expect(member.getByText("The club team replied to your feedback").first()).toBeVisible();
  });

  test("a follow-up goes back to the advisor's needs-reply list", async () => {
    await member.goto(`/feedback/${number}`);
    await member.getByLabel("Add a follow-up").fill("It also happens in landscape mode.");
    await member.getByRole("button", { name: "Send", exact: true }).click();
    await expect(member.getByText("It also happens in landscape mode.")).toBeVisible();
    await admin.goto("/admin/feedback?view=needs-reply");
    await expect(admin.getByRole("link", { name: title })).toBeVisible();
    await admin.goto("/admin");
    await expect(admin.getByRole("link", { name: /feedback messages? waiting for a reply/ })).toBeVisible();
  });

  test("the AI dev assistant reads pseudonymous feedback and its replies are labeled and hideable", async () => {
    test.skip(!agent, "AGENT_API_TOKEN is not set for this run.");
    const response = await agent!.get(`/api/agent/feedback/${number}`);
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).not.toContain("member_demo");
    const item = agentItemSchema.parse(JSON.parse(text).item);
    expect(item.author.alias).toMatch(/^member-[0-9a-f]{6}$/);
    expect(item.replies.some((reply) => reply.internal)).toBe(true);

    const reply = await agent!.post(`/api/agent/feedback/${number}/replies`, {
      data: { body: "I reproduced it at 390px wide and I'm moving the Next button above the checks.", status: "in_progress" },
    });
    expect(reply.status()).toBe(201);
    await member.goto(`/feedback/${number}`);
    await expect(member.getByText("I reproduced it at 390px wide")).toBeVisible();
    await expect(member.getByText("AI dev assistant", { exact: true }).first()).toBeVisible();

    await admin.goto(`/admin/feedback/${number}`);
    const aiReply = admin.getByRole("listitem").filter({ hasText: "I reproduced it at 390px wide" });
    await aiReply.getByRole("button", { name: "Hide from member" }).click();
    await expect(aiReply.getByText("Hidden from member")).toBeVisible();
    await member.reload();
    await expect(member.getByText("I reproduced it at 390px wide")).toHaveCount(0);
  });

  test("the advisor publishes an update and the member sees their thank-you", async ({}, info) => {
    await admin.goto(`/admin/feedback/${number}`);
    await admin.getByRole("link", { name: "Write an update" }).click();
    await expect(admin.getByRole("checkbox", { name: new RegExp(`#${number}`) })).toBeChecked();
    await choose(admin.getByRole("radio", { name: "Fixed" }));
    await admin.getByLabel("Title", { exact: true }).fill(updateTitle);
    await admin.getByRole("textbox", { name: "What changed" }).fill("Lesson checks now sit above the Next button on small screens, so every answer is easy to tap.");
    await admin.getByRole("button", { name: "Save draft" }).click();
    await expect(admin).toHaveURL(/\/admin\/feedback\/updates\?saved=/);
    const card = admin.getByRole("article").filter({ hasText: updateTitle });
    await card.getByRole("button", { name: "Publish" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Publish" }).click();
    await expect(card.getByText("Published", { exact: true })).toBeVisible();

    await member.goto("/feedback/updates");
    const post = member.getByRole("article").filter({ hasText: updateTitle });
    await expect(post).toBeVisible();
    await expect(post.getByRole("link", { name: `#${number}` })).toBeVisible();
    await captureLayouts(member, info, "feedback-updates");
    await member.goto("/hub/notifications");
    await expect(member.getByText("Something you suggested just shipped!").first()).toBeVisible();
  });

  test("the advisor cleans up the update and the conversation", async () => {
    await admin.goto("/admin/feedback/updates");
    const card = admin.getByRole("article").filter({ hasText: updateTitle });
    await card.getByRole("button", { name: "Delete" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Delete update" }).click();
    await expect(admin.getByText(updateTitle)).toHaveCount(0);

    await admin.goto(`/admin/feedback/${number}`);
    await admin.getByRole("button", { name: "Delete" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Delete feedback" }).click();
    await expect(admin).toHaveURL(/\/admin\/feedback$/);
    await member.goto(`/feedback/${number}`);
    await expect(member.getByRole("heading", { name: "This feedback isn't available", exact: true })).toBeVisible();
    number = 0;
  });
});
