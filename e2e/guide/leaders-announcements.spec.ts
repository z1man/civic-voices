import { expect, walk, type Page, type Sql } from "./walk";

const POST = "d0d40000-0000-4000-8000-000000000001";
const SLUG = "practice-room-moves";
const TITLES = ["Bring one question to our first meeting", "Sign up for the letter workshop by Friday", "New rule for the practice room", "The practice room has moved"];
/** The day after tomorrow, club time. */
const DAY = "to_char((now() AT TIME ZONE 'America/Los_Angeles') + interval '2 days', 'YYYY-MM-DD')";

async function cleanUp(sql: Sql) {
  await sql(`DELETE FROM notifications WHERE type = 'announcement' AND href IN (SELECT '/announcements/' || slug FROM announcements_posts WHERE title = ANY($1))`, [TITLES]);
  await sql(`DELETE FROM announcements_posts WHERE title = ANY($1)`, [TITLES]);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'announcements:%'`);
}

/** An announcement by leader_demo that has been up since yesterday. member_demo has read and confirmed it. */
async function published(sql: Sql) {
  await cleanUp(sql);
  await sql(
    `INSERT INTO announcements_posts (id, slug, title, body, category, audience, status, publish_at, needs_ack, author_id, edited_by, notified_at, notified_count, created_at, updated_at)
     SELECT $1, $2, 'The practice room has moved', E'From now on, we practice in Room 118, not in Room 204.\\n\\nPlease put the chairs back when you leave.', 'news', 'members', 'published', now() - interval '1 day', true, id, id, now() - interval '1 day', 5, now() - interval '1 day', now() - interval '1 day'
     FROM "user" WHERE username = 'leader_demo'`,
    [POST, SLUG],
  );
  await sql(
    `INSERT INTO announcements_reads (id, post_id, user_id, read_at, acknowledged_at) SELECT gen_random_uuid()::text, $1, id, now() - interval '20 hours', now() - interval '20 hours' FROM "user" WHERE username = 'member_demo'`,
    [POST],
  );
  await sql(
    `INSERT INTO notifications (id, user_id, type, title, href, emoji, created_at) SELECT gen_random_uuid()::text, id, 'announcement', 'The practice room has moved', '/announcements/' || $1, 'megaphone', now() - interval '1 day' FROM "user" WHERE username <> 'leader_demo'`,
    [SLUG],
  );
}

/** How many people have a notification with this title. */
async function told(sql: Sql, title: string): Promise<number> {
  const [row] = await sql<{ n: number }>(`SELECT count(*)::int AS n FROM notifications WHERE type = 'announcement' AND title = $1`, [title]);
  return row.n;
}

const calm = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

walk("publish", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const [title] = TITLES;
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Announcements" }).click();
    await page.getByRole("link", { name: "New announcement" }).click();
  });
  const titleField = page.getByRole("textbox", { name: "Title" });
  await step(2, async () => {
    await titleField.fill(title);
    await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("Our first meeting starts with your questions.\n\nThink of one thing about our city that you would like to understand better, and write it down. We collect all of them at the door.\n\nPlease be there five minutes early.");
  });
  await step(3, async () => {
    await expect(page.getByRole("heading", { name: "Who can see it" })).toBeVisible();
    await page.getByRole("radio", { name: "Leaders", exact: true }).check();
    await expect(page.getByText("1 person will get a notification")).toBeVisible();
    await page.getByRole("radio", { name: "Members", exact: true }).check();
  });
  const plan = page.getByRole("region", { name: "When you publish" });
  const publish = page.getByRole("button", { name: "Publish now" });
  await step(4, async () => {
    await expect(plan.getByText("5 people will get a notification")).toBeVisible();
    await expect(page.getByRole("region", { name: "Preview" }).getByText(title)).toBeVisible();
  });
  await titleField.scrollIntoViewIfNeeded();
  await calm(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "write", { focus: page.locator("#main-content"), pad: 0, height: 900, marks: { 2: titleField, 4: [plan, "left"], 5: [publish, "above"] } });
  await step(5, async () => {
    await publish.click();
    await page.getByRole("alertdialog", { name: "Publish this announcement?" }).getByRole("button", { name: "Publish now" }).click();
    await expect(page.getByText("Published. 5 people were notified.")).toBeVisible();
  });
  // The result.
  expect(await told(sql, title)).toBe(5);
  const reader = await as("member_demo");
  await reader.goto("/hub", { waitUntil: "networkidle" });
  await expect(reader.getByRole("region", { name: "Announcements" }).getByText(title)).toBeVisible();
  await reader.getByRole("link", { name: /^Announcements/ }).first().click();
  await expect(reader.getByRole("heading", { name: "Announcements", level: 1 })).toBeVisible();
  await expect(reader.getByRole("link", { name: title }).first()).toBeVisible();
  // The notes: drafts stay with the leaders, contact details are refused, and public news is locked.
  await page.goto("/admin/announcements/new", { waitUntil: "networkidle" });
  await expect(page.getByRole("radio", { name: "Public", exact: true })).toBeDisabled();
  await titleField.fill(TITLES[1]);
  await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("Call me at 425-555-0142 if you want to come.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText(/Please take personal contact details/)).toBeVisible();
  await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("There are twelve seats.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /^Drafts/ }).click();
  await expect(page.getByRole("link", { name: TITLES[1] })).toBeVisible();
  await reader.goto("/announcements", { waitUntil: "networkidle" });
  await expect(reader.getByRole("link", { name: title })).toBeVisible();
  await expect(reader.getByText(TITLES[1])).toHaveCount(0);
  await cleanUp(sql);
});

walk("schedule", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const title = TITLES[1];
  const [{ day }] = await sql<{ day: string }>(`SELECT ${DAY} AS day`);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Announcements" }).click();
    await page.getByRole("link", { name: "New announcement" }).click();
    await page.getByRole("textbox", { name: "Title" }).fill(title);
    await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("The letter workshop has twelve seats. Sign up on the events page, and tell us which letter you want to write.");
  });
  const later = page.getByRole("radio", { name: "At a set time" });
  const date = page.getByLabel("Publish date");
  await step(2, async () => {
    await expect(page.getByRole("heading", { name: "When it's up" })).toBeVisible();
    await later.check();
    await date.fill(day);
    await page.getByLabel("Publish time").fill("08:00");
  });
  const go = page.getByRole("button", { name: "Schedule", exact: true });
  const when = page.getByRole("region", { name: "When it's up" });
  const ends = page.getByRole("switch", { name: "Take it down automatically" });
  await ends.click();
  await page.getByLabel("End date").fill(day);
  await calm(page);
  await when.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await shot(page, "schedule", { focus: when, pad: 16, marks: { 2: [when.locator("label", { hasText: "At a set time" }), "right"] } });
  await step(3, async () => {
    await go.click();
    await page.getByRole("alertdialog", { name: "Schedule this announcement?" }).getByRole("button", { name: "Schedule", exact: true }).click();
    await expect(page.getByText(/^Scheduled for .* at 8:00 AM, Pacific time\.$/)).toBeVisible();
  });
  // Nobody sees it, and nobody is told, before its time.
  const reader = await as("member_demo");
  await reader.goto("/announcements", { waitUntil: "networkidle" });
  await expect(reader.getByRole("heading", { name: "Announcements", level: 1 })).toBeVisible();
  await expect(reader.getByText(title)).toHaveCount(0);
  expect(await told(sql, title)).toBe(0);
  // The notes: it waits under "Scheduled", where it can be changed or taken off the schedule.
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /^Scheduled/ }).click();
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("link", { name: "Edit or reschedule" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Move to drafts" })).toBeVisible();
  // Its time comes.
  await sql(`UPDATE announcements_posts SET publish_at = now() - interval '1 minute' WHERE title = $1`, [title]);
  await reader.reload({ waitUntil: "networkidle" });
  await expect(reader.getByRole("link", { name: title })).toBeVisible();
  expect(await told(sql, title)).toBe(5);
  // And it ends by itself.
  await sql(`UPDATE announcements_posts SET publish_at = now() - interval '2 hours', expires_at = now() - interval '1 minute' WHERE title = $1`, [title]);
  await reader.reload({ waitUntil: "networkidle" });
  await expect(reader.getByRole("heading", { name: "Announcements", level: 1 })).toBeVisible();
  await expect(reader.getByText(title)).toHaveCount(0);
  await cleanUp(sql);
});

walk("ask-confirm", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const title = TITLES[2];
  const page = await as("leader_demo");
  await page.goto("/admin/announcements/new", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill(title);
    await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("Two people are always in the practice room together. If you're the last one, turn off the lights and close the door.");
    await expect(page.getByRole("heading", { name: "Make it stand out" })).toBeVisible();
    await page.getByRole("switch", { name: "Ask readers to confirm" }).click();
  });
  const reader = await as("member_demo");
  await step(2, async () => {
    await page.getByRole("button", { name: "Publish now" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Publish now" }).click();
    await expect(page.getByText("Published. 5 people were notified.")).toBeVisible();
    await reader.goto("/announcements", { waitUntil: "networkidle" });
    await reader.getByRole("link", { name: title }).click();
    await reader.getByRole("button", { name: "I've read this" }).click();
    await expect(reader.getByText(/^You confirmed this /)).toBeVisible();
  });
  const opened = await as("alumni_demo");
  await opened.goto("/announcements", { waitUntil: "networkidle" });
  await opened.getByRole("link", { name: title }).click();
  await expect(opened.getByRole("button", { name: "I've read this" })).toBeVisible();
  await expect.poll(async () => (await sql(`SELECT 1 FROM announcements_reads r JOIN announcements_posts p ON p.id = r.post_id WHERE p.title = $1`, [title])).length).toBe(2);
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(3, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Announcements" }).click();
    await page.getByRole("link", { name: title }).click();
  });
  const readers = page.getByRole("region", { name: "Readers" });
  const missing = readers.getByRole("heading", { name: "Not confirmed yet (4)" });
  await step(4, async () => {
    await expect(readers.getByText("2 of 5 read it")).toBeVisible();
    await expect(readers.getByText("1 of 5 confirmed")).toBeVisible();
    await expect(missing).toBeVisible();
    await expect(readers.getByText("Maya R.")).toHaveCount(0);
  });
  await shot(page, "readers", { focus: [page.getByRole("figure"), readers], pad: 14, height: 1000, marks: { 4: readers } });
  // The note: an announcement that is already up can ask, too.
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Ask readers to confirm" })).toBeEnabled();
  await cleanUp(sql);
});

walk("correct", async ({ as, step, sql }) => {
  await published(sql);
  const title = TITLES[3];
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Announcements" }).click();
    await page.getByRole("link", { name: title }).click();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("From now on, we practice in Room 119, not in Room 204.\n\nPlease put the chairs back when you leave.");
  });
  await step(3, () => page.getByRole("checkbox", { name: "Ask everyone to confirm again" }).check());
  await step(4, async () => {
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes are live. Everyone is asked to confirm again.")).toBeVisible();
  });
  // The result: the new text is there, without another notification.
  expect(await told(sql, title)).toBe(5);
  const reader = await as("member_demo");
  await reader.goto("/announcements", { waitUntil: "networkidle" });
  await reader.getByRole("link", { name: title }).click();
  await expect(reader.getByText("From now on, we practice in Room 119")).toBeVisible();
  await expect(reader.getByRole("button", { name: "I've read this" })).toBeVisible();
  // The notes: pin and unpin; public news is locked.
  await page.getByRole("button", { name: "Pin to the top" }).click();
  await page.getByRole("button", { name: "Unpin" }).click();
  await expect(page.getByRole("button", { name: "Pin to the top" })).toBeVisible();
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /^Spring meetings start/ }).click();
  await expect(page.getByText(/^Public news speaks for the whole club/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);
  // Without a confirmation from anyone, there is nothing to ask again.
  await sql(`DELETE FROM announcements_reads WHERE post_id = (SELECT id FROM announcements_posts WHERE title = $1)`, [title]);
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: "Announcement", exact: true }).fill("From now on, we practice in Room 120.");
  await expect(page.getByRole("button", { name: "Save changes" })).toBeEnabled();
  await expect(page.getByRole("checkbox", { name: "Ask everyone to confirm again" })).toHaveCount(0);
  await cleanUp(sql);
});

walk("take-down", async ({ as, step, sql }) => {
  await published(sql);
  const title = TITLES[3];
  const page = await as("leader_demo");
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("button", { name: "Take it down" }).click();
  });
  await step(2, () => page.getByRole("alertdialog").getByRole("button", { name: "Take it down" }).click());
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();
  expect(await told(sql, title)).toBe(0);
  const reader = await as("member_demo");
  await reader.goto("/announcements", { waitUntil: "networkidle" });
  await expect(reader.getByRole("heading", { name: "Announcements", level: 1 })).toBeVisible();
  await expect(reader.getByText(title)).toHaveCount(0);
  // The notes: only the advisor can delete it, and restoring brings it back quietly.
  await expect(page.getByRole("button", { name: "Delete for good" })).toHaveCount(0);
  await page.goto("/admin/announcements", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /^Archived/ }).click();
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: "Take it down" })).toBeVisible();
  expect(await told(sql, title)).toBe(0);
  await reader.reload({ waitUntil: "networkidle" });
  await expect(reader.getByRole("link", { name: title })).toBeVisible();
  await cleanUp(sql);
});
