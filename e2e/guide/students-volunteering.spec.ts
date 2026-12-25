import { expect, walk, type Page, type Sql } from "./walk";

const GARDEN = "Maple Street Community Garden";
const READING = "c0de0000-0000-4000-8000-000000000051";
const CLEANUP = "c0de0000-0000-4000-8000-000000000052";
const SHELVES = "c0de0000-0000-4000-8000-000000000053";
const TUTORING = "c0de0000-0000-4000-8000-000000000054";
const LOGS = [READING, CLEANUP, SHELVES, TUTORING];
const TODAY = "(now() AT TIME ZONE 'America/Los_Angeles')::date";

/** Takes away what these walks log, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM volunteer_logs WHERE id = ANY($1) OR organization = $2`, [LOGS, GARDEN]);
  await sql(`DELETE FROM ledger WHERE ref_id = ANY($1)`, [LOGS]);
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

type Entry = { id: string; organization: string; activity: string; hours: number; daysAgo: number; approved?: boolean };

/** Hours of member_demo, waiting for review or already approved. */
async function entry(sql: Sql, { id, organization, activity, hours, daysAgo, approved = false }: Entry) {
  await sql(
    `INSERT INTO volunteer_logs (id, user_id, organization, activity, served_on, hours, status, reviewed_by, reviewed_at, created_at)
     SELECT $1, u.id, $2, $3, ${TODAY} - $5::int, $4, CASE WHEN $6 THEN 'approved' ELSE 'pending' END, CASE WHEN $6 THEN a.id END, CASE WHEN $6 THEN now() END, now() - interval '1 day'
     FROM "user" u, "user" a WHERE u.username = 'member_demo' AND a.username = 'admin'`,
    [id, organization, activity, hours, daysAgo, approved],
  );
}

/** From My Hub to the page Volunteer, the way people go. */
async function openVolunteer(page: Page) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Volunteer", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Verified opportunities" })).toBeVisible();
}

walk("find-place", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await step(1, () => openVolunteer(page));
  const places = page.getByRole("region", { name: "Verified opportunities" });
  const topics = places.getByRole("navigation", { name: "Filter by category" });
  const ages = places.getByRole("navigation", { name: "Filter by your age" });
  await step(2, async () => {
    await topics.getByRole("link", { name: /^Environment/ }).click();
    await expect(topics.getByRole("link", { name: /^Environment/ })).toHaveAttribute("aria-current", "page");
    await expect(places.getByText("Your age", { exact: true })).toBeVisible();
    await ages.getByRole("link", { name: "13", exact: true }).click();
    await expect(ages.getByRole("link", { name: "13", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(topics.getByRole("link", { name: /^Environment/ })).toHaveAttribute("aria-current", "page");
  });
  const card = places.getByRole("article").filter({ hasText: "Stewardship Saturdays" });
  await page.setViewportSize({ width: 1140, height: 800 });
  await page.mouse.move(0, 0);
  await shot(page, "find", { focus: [topics, card], pad: 16, height: 1100, marks: { 2: [ages.getByRole("list"), "right"], 3: [card, "right"] } });
  // The note about ages, on a card and as a group of its own.
  await expect(card.getByText(/^At 13, bring an adult/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ages not posted — check first" })).toBeVisible();
  await step(3, async () => {
    await card.getByRole("link", { name: "Stewardship Saturdays" }).click();
    await expect(page.getByRole("heading", { name: "At a glance" })).toBeVisible();
    await expect(page.getByText("Who can join").first()).toBeVisible();
  });
  await expect(page.getByText("Check with a parent or guardian before you sign up.")).toBeVisible();
  await step(4, async () => {
    // The other site stays out of it.
    await page.context().route("https://bellevuewa.gov/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Stewardship Saturdays</h1>" }));
    const [tab] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: /^Visit bellevuewa\.gov/ }).click()]);
    await expect(tab).toHaveURL(/bellevuewa\.gov/);
    await tab.close();
  });
  await page.getByRole("link", { name: "Log hours here" }).click();
  await expect(page.getByRole("combobox", { name: "Where did you serve?" })).toHaveValue(/.+/);
});

walk("log-hours", async ({ as, step, shot, sql }) => {
  const [{ day }] = await sql<{ day: string }>(`SELECT (${TODAY} - 2)::text AS day`);
  const page = await as("member_demo");
  await step(1, async () => {
    await openVolunteer(page);
    await page.getByRole("link", { name: "Log hours", exact: true }).first().click();
  });
  const form = page.getByRole("region", { name: "Log new hours" });
  const where = form.getByRole("combobox", { name: "Where did you serve?" });
  const what = form.getByRole("textbox", { name: "What did you do?" });
  const hours = form.getByRole("spinbutton", { name: "Hours" });
  const send = form.getByRole("button", { name: "Log hours" });
  await step(2, async () => {
    await where.selectOption({ index: 1 });
    await expect(form.getByText(/^Logging for /)).toBeVisible();
    await where.selectOption("Somewhere else (type the organization)");
    await form.getByRole("textbox", { name: "Organization" }).fill(GARDEN);
  });
  await step(3, () => what.fill("Raked leaves and turned the compost"));
  await step(4, async () => {
    await form.getByLabel("Date", { exact: true }).fill(day);
    await hours.fill("1.5");
    await expect(form.getByText("= 1 h 30 min")).toBeVisible();
  });
  await form.getByRole("textbox", { name: /^Reflection/ }).fill("I met a neighbor who has looked after this garden for twenty years.");
  await form.getByRole("textbox", { name: /^Reflection/ }).blur();
  // A narrower window, so that the form is as wide as the picture.
  await page.setViewportSize({ width: 1000, height: 800 });
  await shot(page, "log", { focus: [form, send], pad: 20, height: 1400, marks: { 2: [where, "right"], 3: [what, "right"], 4: [hours, "right"], 5: send } });
  await step(5, () => send.click());
  await expect(page.getByText(/^Logged 1\.5 hours!/)).toBeVisible();
  const entries = page.getByRole("region", { name: "Your entries" });
  const mine = entries.getByRole("listitem").filter({ hasText: GARDEN });
  await expect(mine.getByText("Waiting for review")).toBeVisible();
  // The notes: changing it while it waits, and who can see it.
  await mine.getByRole("button", { name: /^Edit/ }).click();
  await page.getByRole("dialog").getByRole("spinbutton", { name: "Hours" }).fill("2");
  await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
  await expect(mine.getByText(/^2\s*hours$/)).toBeVisible();
  await expect(mine.getByRole("button", { name: /^Delete/ })).toBeVisible();
  const leader = await as("leader_demo");
  await leader.goto("/admin/volunteer");
  await expect(leader.getByText(GARDEN)).toHaveCount(0);
  const advisor = await as("admin");
  await advisor.goto("/admin/volunteer");
  await expect(advisor.getByText(GARDEN).first()).toBeVisible();
});

walk("see-approved", async ({ as, step, sql }) => {
  await entry(sql, { id: READING, organization: "Lakeview Elementary School", activity: "Read stories to second graders after school", hours: 2, daysAgo: 6 });
  await entry(sql, { id: CLEANUP, organization: "Neighborhood cleanup", activity: "Cleaned up", hours: 4, daysAgo: 9 });
  const advisor = await as("admin");
  await advisor.goto("/admin/volunteer");
  const review = (text: string) => advisor.getByRole("article").filter({ hasText: text }).filter({ has: advisor.getByRole("button", { name: "Approve", exact: true }) });
  await review("Read stories to second graders").getByRole("button", { name: "Approve", exact: true }).click();
  await advisor.getByRole("dialog").getByRole("textbox").fill("Thank you! The teacher told me that they ask for you.");
  await advisor.getByRole("dialog").getByRole("button", { name: "Approve hours" }).click();
  await expect(review("Read stories to second graders")).toHaveCount(0);
  await review("Neighborhood cleanup").getByRole("button", { name: "Don't approve" }).click();
  await advisor.getByRole("dialog").getByRole("textbox").fill("Which street was it, and who organized it? Please log it again with a little more detail.");
  await advisor.getByRole("dialog").getByRole("button", { name: "Don't approve" }).click();
  await expect(review("Neighborhood cleanup")).toHaveCount(0);

  const page = await as("member_demo");
  await step(1, async () => {
    await openVolunteer(page);
    await page.getByRole("link", { name: "My hours", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "My service hours" })).toBeVisible();
  });
  await step(2, async () => {
    for (const label of ["Approved hours", "Waiting for review", "Next badge"]) await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  });
  const entries = page.getByRole("region", { name: "Your entries" });
  await step(3, async () => {
    await entries.getByRole("link", { name: /^Approved/ }).click();
    await expect(entries.getByText("Thank you! The teacher told me that they ask for you.")).toBeVisible();
    // 10 XP for each hour.
    await expect(entries.getByRole("listitem").filter({ hasText: "Lakeview Elementary School" }).getByText("+20 XP")).toBeVisible();
    await entries.getByRole("link", { name: /^Not approved/ }).click();
    await expect(entries.getByText("Please log it again with a little more detail.")).toBeVisible();
  });
  await expect(entries.getByText("Fix what the note asks for, then log it again as a new entry.")).toBeVisible();
  await page.goto("/hub/notifications");
  await expect(page.getByRole("link", { name: /2 hours of service approved!/ })).toBeVisible();
});

walk("print-record", async ({ as, step, shot, sql }) => {
  await entry(sql, { id: SHELVES, organization: "Friends of the Library", activity: "Sorted donated books for the winter sale", hours: 2.5, daysAgo: 16, approved: true });
  await entry(sql, { id: TUTORING, organization: "Friends of the Library", activity: "Helped at the homework table", hours: 1.5, daysAgo: 23, approved: true });
  const page = await as("member_demo");
  await step(1, async () => {
    await openVolunteer(page);
    await page.getByRole("link", { name: "My hours", exact: true }).first().click();
    await page.getByRole("link", { name: "Service record", exact: true }).click();
  });
  const record = page.getByRole("article", { name: "Volunteer service record" });
  const which = page.getByRole("navigation", { name: "Which hours to include" });
  await step(2, async () => {
    await which.getByRole("link", { name: /school year$/ }).first().click();
    await expect(record.getByText(/school year$/).first()).toBeVisible();
    await which.getByRole("link", { name: "All approved service" }).click();
    await expect(record.getByText("Friends of the Library").first()).toBeVisible();
  });
  const print = page.getByRole("button", { name: "Print or save as PDF" });
  // Only what's approved is on it, with the display name.
  await expect(record.getByText("Hopelink")).toHaveCount(0);
  await expect(record.getByText("Maya R.").first()).toBeVisible();
  await shot(page, "record", { focus: [page.getByRole("heading", { name: "Service record", level: 1 }), print, which, record], pad: 16, height: 1400, marks: { 2: [which.getByRole("list"), "right"], 3: [print, "above"] } });
  await step(3, async () => {
    await page.evaluate(() => {
      window.print = () => void (document.body.dataset.printed = "yes");
    });
    await print.click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
    // On paper there's the record alone.
    await page.emulateMedia({ media: "print" });
    await expect(record).toBeVisible();
    await expect(print).toBeHidden();
    await expect(page.getByRole("link", { name: "My Hub" })).toBeHidden();
    await page.emulateMedia({ media: null });
  });
  await step(4, () => expect(record.getByText("Club advisor signature")).toBeVisible());
});
