import { expect, walk, type Page, type Sql } from "./walk";

const LINK = "https://www.usa.gov/branches-of-government";
const BRANCHES = "The three branches of government";
const INTERVIEW = "How to interview someone about your neighborhood";
const MEMBER = `(SELECT id FROM "user" WHERE username = 'member_demo')`;

/** Takes away what these walks share, save, and send, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM resources_items WHERE title = ANY($1)`, [[BRANCHES, INTERVIEW]]);
  await sql(`DELETE FROM resources_marks WHERE user_id = ${MEMBER} AND item_id IN (SELECT id FROM resources_items WHERE title IN ('Public comment planner', 'Dealing with speech anxiety'))`);
  await sql(`UPDATE resources_items i SET save_count = (SELECT count(*) FROM resources_marks m WHERE m.item_id = i.id AND m.kind = 'save'), helpful_count = (SELECT count(*) FROM resources_marks m WHERE m.item_id = i.id AND m.kind = 'helpful') WHERE title IN ('Public comment planner', 'Dealing with speech anxiety')`);
  await sql(`DELETE FROM feedback_items WHERE author_id = ${MEMBER} AND body LIKE 'The link opens a page that says%'`);
  await sql(`DELETE FROM rate_limits`);
}

let start: Date;
walk.beforeEach(async ({ sql }) => {
  await clean(sql);
  [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
});
walk.afterEach(async ({ sql }) => {
  await clean(sql);
  await sql(`DELETE FROM notifications WHERE created_at >= $1`, [start]);
});

/** From My Hub to the library, the way people go. */
async function openLibrary(page: Page) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Resources", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Resources", level: 1 })).toBeVisible();
}

/** A narrower window for a picture, so that its words are still readable on a phone. */
const narrow = (page: Page) => page.setViewportSize({ width: 1060, height: 800 });

const searchBox = (page: Page) => page.getByRole("searchbox", { name: "Search resources" });
async function search(page: Page, words: string) {
  await searchBox(page).fill(words);
  await page.getByRole("search").getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
}

/** A student leader reads it and approves it. */
async function approve(leader: Page, title: string) {
  await leader.goto("/admin/moderation");
  const item = leader.getByRole("listitem").filter({ hasText: title }).filter({ has: leader.getByRole("button", { name: "Approve", exact: true }) });
  await item.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(item).toHaveCount(0);
}

walk("find", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await step(1, () => openLibrary(page));
  await step(2, async () => {
    await page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: /^Speaking/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "in Speaking" })).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page.getByRole("heading", { name: "Collections" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Staff picks" })).toBeVisible();
    await search(page, "speech");
  });
  const types = page.getByRole("navigation", { name: "Types" });
  const card = page.getByRole("article").filter({ hasText: "Dealing with speech anxiety" });
  await step(3, async () => {
    await expect(types.getByRole("link", { name: /^Templates/ })).toBeVisible();
    await types.getByRole("link", { name: /^Articles/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "articles matching “speech”" })).toBeVisible();
  });
  await narrow(page);
  await shot(page, "find", { focus: [searchBox(page), page.getByRole("search"), card], pad: 32, height: 900, marks: { 2: searchBox(page), 3: [types.getByRole("link", { name: /^Articles/ }), "above"], 4: card } });
  await step(4, async () => {
    await card.getByRole("link", { name: "Dealing with speech anxiety", exact: true }).click();
    await expect(page.getByText("What it is")).toBeVisible();
    await expect(page.getByText("Who it's for")).toBeVisible();
  });
  await step(5, async () => {
    // The other site stays out of it.
    await page.context().route("https://www.hamilton.edu/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Dealing with speech anxiety</h1>" }));
    const [tab] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: /^Open article/ }).click()]);
    await expect(tab).toHaveURL(/hamilton\.edu/);
    await tab.close();
  });
  const helpful = page.getByRole("button", { name: "Helpful" });
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
});

walk("save", async ({ as, step }) => {
  const page = await as("member_demo");
  const bookmark = page.getByRole("button", { name: "Save “Public comment planner”" });
  await step(1, async () => {
    await openLibrary(page);
    await search(page, "public comment");
    await bookmark.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
    // The same on its own page.
    await page.getByRole("link", { name: "Public comment planner", exact: true }).click();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveAttribute("aria-pressed", "true");
  });
  await step(2, async () => {
    await openLibrary(page);
    await page.getByRole("link", { name: /^Saved/ }).click();
    await expect(page.getByRole("link", { name: "Public comment planner", exact: true })).toBeVisible();
  });
  await step(3, () => bookmark.click());
  await expect(page.getByText("Removed from your saved list.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Public comment planner", exact: true })).toHaveCount(0);
});

walk("use-template", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await step(1, async () => {
    await openLibrary(page);
    await expect(page.getByRole("heading", { name: "Browse everything" })).toBeVisible();
    await page.getByRole("link", { name: /^Templates/ }).click();
    await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  });
  await step(2, () => page.getByRole("link", { name: "Speech outline for a 3 to 5 minute talk", exact: true }).click());
  const print = page.getByRole("button", { name: "Print or save as PDF" });
  const copy = page.getByRole("button", { name: "Copy to a document" });
  const table = page.getByRole("table").first();
  await expect(table).toBeVisible();
  await shot(page, "template", { focus: [copy, print, table], pad: 40, marks: { 3: [copy, "above"], 4: [print, "above"] } });
  await step(3, async () => {
    await copy.click();
    await expect(page.getByText("Copied. Paste it into Google Docs or Word to fill it in.")).toBeVisible();
    const copied = await page.evaluate(async () => (await (await navigator.clipboard.read())[0].getType("text/html")).text());
    expect(copied).toContain("Speech outline for a 3 to 5 minute talk");
    expect(copied).toContain("<table");
  });
  await step(4, async () => {
    await page.evaluate(() => {
      window.print = () => void (document.body.dataset.printed = "yes");
    });
    await print.click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
    // On paper there's the template, without the menu and the buttons.
    await page.emulateMedia({ media: "print" });
    await expect(table).toBeVisible();
    await expect(copy).toBeHidden();
    await page.emulateMedia({ media: null });
  });
  // The notes: a template on another site, and a guide the club wrote.
  await page.goto("/resources");
  await search(page, "analysis worksheets");
  await page.getByRole("link", { name: "Document analysis worksheets", exact: true }).click();
  await expect(page.getByRole("link", { name: /^Open template/ })).toHaveAttribute("target", "_blank");
  await expect(copy).toHaveCount(0);
  await page.goto("/resources");
  await search(page, "source checklist");
  await page.getByRole("link", { name: /^Source checklist/ }).click();
  await expect(copy).toBeVisible();
  await expect(print).toBeVisible();
});

walk("share", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM ledger WHERE user_id = ${MEMBER} AND reason = 'resource_shared' AND created_at > now() - interval '1 day'`);
  const page = await as("member_demo");
  await step(1, async () => {
    await openLibrary(page);
    await page.getByRole("link", { name: "Share a resource" }).click();
  });
  const link = page.getByRole("textbox", { name: "Link" });
  const title = page.getByRole("textbox", { name: "Title" });
  const what = page.getByRole("group", { name: "What are you sharing?" });
  await step(2, async () => {
    await what.getByText("A link", { exact: true }).click();
    await link.fill(LINK);
    await link.blur();
    await expect(page.getByText("usa.gov · not in the library yet")).toBeVisible();
  });
  const type = page.getByRole("radiogroup", { name: "Type" });
  const topic = page.getByRole("radiogroup", { name: "Topic" });
  await step(3, async () => {
    await title.fill(BRANCHES);
    await type.getByText("Article", { exact: true }).click();
    await topic.getByText("Civics", { exact: true }).click();
  });
  const why = page.getByRole("textbox", { name: "Why is it useful?" });
  await step(4, () => why.fill("Explains what Congress, the president, and the courts do, and how they keep each other in check. It helped me get ready for our debate."));
  await why.blur();
  await shot(page, "share", { focus: [what, link, title, type], pad: 22, height: 1500, marks: { 2: [link, "above"], 3: [title, "above"] } });
  await step(5, () => page.getByRole("button", { name: "Send for approval" }).click());
  await expect(page.getByRole("heading", { name: BRANCHES, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Awaiting approval" })).toBeVisible();
  await approve(await as("leader_demo"), BRANCHES);
  await page.goto("/hub/notifications");
  await page.getByRole("link", { name: /Your resource is in the library/ }).click();
  await expect(page.getByRole("heading", { name: BRANCHES, level: 1 })).toBeVisible();
  expect(await sql(`SELECT amount FROM ledger WHERE user_id = ${MEMBER} AND reason = 'resource_shared' AND currency = 'xp' AND created_at > now() - interval '1 day'`)).toEqual([{ amount: 8 }]);
  // The notes: the form knows the link now, and something that wasn't approved can be sent again.
  await openLibrary(page);
  await page.getByRole("link", { name: "Share a resource" }).click();
  await link.fill(LINK);
  await link.blur();
  await expect(page.getByText("Good find! This link is already in the library.")).toBeVisible();
  await sql(`UPDATE resources_items SET status = 'rejected' WHERE title = $1`, [BRANCHES]);
  await openLibrary(page);
  await page.getByRole("link", { name: /^Shared by you/ }).click();
  const mine = page.getByRole("listitem").filter({ hasText: BRANCHES });
  await expect(mine.getByText("Not approved")).toBeVisible();
  await mine.getByRole("link", { name: /^Edit/ }).click();
  await why.fill("Explains what Congress, the president, and the courts do. It helped me get ready for our debate about new laws.");
  await page.getByRole("button", { name: "Save and send for approval" }).click();
  await expect(page.getByRole("heading", { name: "Awaiting approval" })).toBeVisible();
});

walk("write", async ({ as, step, sql }) => {
  const page = await as("member_demo");
  await step(1, async () => {
    await openLibrary(page);
    await page.getByRole("link", { name: "Share a resource" }).click();
    await page.getByRole("group", { name: "What are you sharing?" }).getByText("Something you wrote", { exact: true }).click();
  });
  const type = page.getByRole("radiogroup", { name: "Type" });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill(INTERVIEW);
    await expect(type.getByRole("radio")).toHaveCount(2);
    await type.getByText("Template", { exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Your template" })).toBeVisible();
    await type.getByText("Guide", { exact: true }).click();
    await page.getByRole("radiogroup", { name: "Topic" }).getByText("Writing", { exact: true }).click();
  });
  await step(3, () => page.getByRole("textbox", { name: "Why is it useful?" }).fill("Five questions that got my neighbor talking, and what to do when someone only says yes or no."));
  await step(4, async () => {
    const guide = page.getByRole("textbox", { name: "Your guide" });
    await page.getByRole("button", { name: "Start from a simple layout" }).click();
    await expect(guide).toHaveValue(/# Steps/);
    await guide.fill("Use this when you'd like to write about your street and need someone who remembers it.\n\n# Steps\n\n1. Ask if you may write down what they say.\n2. Start with something small: what did this corner look like when you moved here?\n3. Wait. The best part often comes after a pause.\n\n# Example\n\nMy neighbor told me about the bakery that used to be where our bus stop is.");
    // The menu can't take the text away as long as the tab is open.
    await openLibrary(page);
    await page.getByRole("link", { name: "Share a resource" }).click();
    await expect(page.getByText("We kept what you wrote earlier in this tab.")).toBeVisible();
    await expect(guide).toHaveValue(/used to be where our bus stop is/);
  });
  await step(5, () => page.getByRole("button", { name: "Send for approval" }).click());
  await expect(page.getByRole("heading", { name: INTERVIEW, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Awaiting approval" })).toBeVisible();
  const [{ id }] = await sql<{ id: string }>(`SELECT id FROM resources_items WHERE title = $1`, [INTERVIEW]);
  await approve(await as("leader_demo"), INTERVIEW);
  const ava = await as("alumni_demo");
  await ava.goto(`/resources/${id}`);
  await expect(ava.getByRole("button", { name: "Copy to a document" })).toBeVisible();
  await expect(ava.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
});

walk("report-problem", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await step(1, async () => {
    await openLibrary(page);
    await search(page, "tutoring");
    await page.getByRole("link", { name: "Study Zone: free tutoring from KCLS", exact: true }).click();
  });
  const report = page.getByRole("link", { name: "Tell us about a broken link" });
  await expect(report).toBeVisible();
  await narrow(page);
  await shot(page, "report", { focus: [page.getByRole("region", { name: "About this resource" }), page.getByRole("complementary", { name: "About this resource" })], pad: 14, marks: { 2: report } });
  await step(2, () => report.click());
  await expect(page.getByRole("radio", { name: /^Content fix/ })).toBeChecked();
  await step(3, () => page.getByRole("textbox", { name: "Tell us more" }).fill("The link opens a page that says “Page not found”. I tried it on my phone and on a school computer."));
  await step(4, () => page.getByRole("main").getByRole("button", { name: "Send feedback" }).click());
  await expect(page).toHaveURL(/\/feedback\/\d+$/);
  await expect(page.getByRole("heading", { name: /^The link opens a page that says “Page not found”/, level: 1 })).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Feedback", exact: true }).first().click();
  await expect(page.getByRole("link", { name: /The link opens a page that says/ })).toBeVisible();
  // A guide or template that was written here can have a mistake instead.
  await page.goto("/resources");
  await search(page, "source checklist");
  await page.getByRole("link", { name: /^Source checklist/ }).click();
  await expect(page.getByRole("link", { name: "Tell us about a mistake" })).toBeVisible();
});
