import { expect, walk, type Sql } from "./walk";

const MAYA = `(SELECT id FROM "user" WHERE username = 'member_demo')`;

/** The hub as the demo content has it: two unread announcements, and a class with homework in the coming week. */
async function calmWeek(sql: Sql) {
  await sql(`DELETE FROM announcements_reads WHERE user_id = ${MAYA}`);
  await sql(`DELETE FROM classes_submissions WHERE assignment_id = (SELECT id FROM classes_assignments WHERE title = 'Change one mind')`);
  const wednesday = `(SELECT (today + least((9 - extract(dow FROM today)::int) % 7 + 1, 6) + time '16:30') AT TIME ZONE 'America/Los_Angeles' FROM (SELECT (now() AT TIME ZONE 'America/Los_Angeles')::date AS today) AS club)`;
  await sql(`UPDATE classes_sessions SET starts_at = ${wednesday}, ends_at = ${wednesday} + interval '1 hour', online_url = NULL WHERE title = 'One clear point'`);
  await sql(`UPDATE classes_assignments SET due_at = ${wednesday} WHERE title = 'Change one mind'`);
}

walk("my-hub", async ({ as, step, shot, sql }) => {
  await calmWeek(sql);
  await sql(`DELETE FROM meetings_rsvps WHERE user_id = ${MAYA}`);
  const page = await as("member_demo");
  await page.goto("/learn");
  await step(1, () => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "My Hub", exact: true }).click());
  const meeting = page.getByRole("region", { name: "Next club meeting" });
  const going = meeting.getByRole("button", { name: "Going", exact: true });
  await step(2, async () => {
    await expect(meeting.getByText("Will you be there?").first()).toBeVisible();
    for (const answer of ["Maybe", "Can't make it"]) await expect(meeting.getByRole("button", { name: answer })).toBeVisible();
    await going.click();
    await expect(going).toHaveAttribute("aria-pressed", "true");
  });
  const week = page.getByRole("region", { name: "Your week" });
  await step(3, async () => {
    await expect(week.getByRole("link", { name: "One clear point" })).toBeVisible();
    await expect(week.getByRole("link", { name: "Change one mind" })).toBeVisible();
  });
  const news = page.getByRole("region", { name: "Announcements", exact: true });
  await step(4, () => expect(news.getByRole("link", { name: /^Unread: How our meetings work/ })).toBeVisible());
  await page.mouse.move(0, 0);
  await shot(page, "hub", { focus: page.locator("#main-content"), pad: 0, height: 975, marks: { 2: [going.locator(".."), "right"], 3: week.getByRole("link", { name: "One clear point" }).locator("xpath=ancestor::ul[1]"), 4: news.getByRole("list", { name: "Announcements for you" }) } });
  await step(5, async () => {
    for (const part of ["Your classes", "Your next chapter", "Daily challenge", "Your progress", "Everything in the club"]) await expect(page.getByRole("heading", { name: part, exact: true })).toBeVisible();
  });
  // The note: while something is going on, it's at the very top.
  await sql(`UPDATE classes_sessions SET starts_at = now() - interval '10 minutes', ends_at = now() + interval '50 minutes' WHERE title = 'One clear point'`);
  await page.reload();
  await expect(page.getByRole("region", { name: "Happening now: One clear point" }).getByRole("link", { name: "Open class" })).toBeVisible();
  // Step 4: without anything new, pinned, or to confirm, there are no announcements on the page.
  const pinned = await sql<{ id: string }>(`UPDATE announcements_posts SET pinned = false WHERE pinned RETURNING id`);
  await sql(`INSERT INTO announcements_reads (id, post_id, user_id, read_at, acknowledged_at) SELECT gen_random_uuid()::text, id, ${MAYA}, now(), now() FROM announcements_posts`);
  try {
    await page.reload();
    await expect(page.getByRole("region", { name: "Your week" })).toBeVisible();
    await expect(news).toHaveCount(0);
  } finally {
    await sql(`UPDATE announcements_posts SET pinned = true WHERE id = ANY($1)`, [pinned.map(({ id }) => id)]);
    await calmWeek(sql);
  }
});

walk("calendar", async ({ as, step, shot, sql }) => {
  await calmWeek(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, () => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Calendar", exact: true }).click());
  await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
  const months = page.getByRole("navigation", { name: "Change month" });
  const title = page.locator("#main-content").getByRole("heading", { level: 2 }).first();
  const thisMonth = await title.innerText();
  await step(2, async () => {
    await months.getByRole("link", { name: /^Next month/ }).click();
    await expect(title).not.toHaveText(thisMonth);
    await months.getByRole("link", { name: "Today", exact: true }).click();
    await expect(title).toHaveText(thisMonth);
  });
  // The club's next meeting is in the month of the picture.
  await page.goto("/hub");
  const meeting = await page.getByRole("region", { name: "Next club meeting" }).getByRole("link", { name: "Meeting details" }).getAttribute("href");
  await page.goto(`/hub/calendar?month=${meeting!.split("/").at(-1)!.slice(0, 7)}`);
  const kinds = page.getByRole("navigation", { name: "Show on the calendar" });
  const view = page.getByRole("group", { name: "View" });
  const entry = page.getByRole("table").getByRole("link", { name: /^Weekly club meeting/ }).first();
  await shot(page, "calendar", { focus: [title, view, kinds, page.getByRole("table")], pad: 32, height: 1300, marks: { 2: [months, "right"], 3: kinds.getByRole("list"), 4: view, 5: entry } });
  await step(3, async () => {
    for (const kind of ["Classes", "Events", "Due dates", "Everything"]) await expect(kinds.getByRole("link", { name: kind, exact: true })).toBeVisible();
    await kinds.getByRole("link", { name: "Meetings", exact: true }).click();
    await expect(page).toHaveURL(/kind=meeting/);
    await expect(page.getByRole("table").getByRole("link", { name: /^Weekly club meeting/ }).first()).toBeVisible();
  });
  await step(4, async () => {
    await expect(view.getByRole("link", { name: "Month", exact: true })).toHaveAttribute("aria-current", "page");
    await view.getByRole("link", { name: "List", exact: true }).click();
    await expect(page).toHaveURL(/view=list/);
  });
  await step(5, async () => {
    await page.locator("#main-content").getByRole("link", { name: /^Weekly club meeting/ }).first().click();
    await expect(page).toHaveURL(/\/meetings\/\d{4}-\d{2}-\d{2}/);
  });
  // The note: the list says where you stand.
  const [{ month }] = await sql<{ month: string }>(`SELECT to_char(due_at AT TIME ZONE 'America/Los_Angeles', 'YYYY-MM') AS month FROM classes_assignments WHERE title = 'Change one mind'`);
  await page.goto(`/hub/calendar?view=list&month=${month}`);
  await expect(page.getByRole("listitem").filter({ hasText: "Change one mind" }).getByText("To do", { exact: true })).toBeVisible();
  // The note: phones always show the list.
  const phone = await as("member_demo", { phone: true });
  await phone.goto("/hub/calendar");
  await expect(phone.getByRole("group", { name: "View" })).toBeHidden();
  await expect(phone.getByRole("table")).toBeHidden();
});

walk("own-calendar", async ({ as, step }) => {
  const page = await as("member_demo");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/hub");
  const box = page.getByRole("complementary", { name: "Add club dates to your own calendar" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Calendar", exact: true }).click();
    await box.scrollIntoViewIfNeeded();
  });
  // "webcal" makes the computer or phone open its calendar app.
  await step(2, () => expect(box.getByRole("link", { name: "Subscribe" })).toHaveAttribute("href", /^webcal:\/\/.+\/calendar\.ics$/));
  await step(3, async () => {
    await box.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Calendar link copied.").first()).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^https?:\/\/.+\/calendar\.ics$/);
  });
  // The note: meetings and public events are in it, classes and due dates aren't.
  const feed = await (await page.request.get("/calendar.ics")).text();
  expect(feed).toContain("SUMMARY:Civic Voices club meeting");
  expect(feed).toContain("Two-Minute Stories");
  for (const mine of ["One clear point", "Change one mind", "Speak Up"]) expect(feed).not.toContain(mine);
});

walk("announcements", async ({ as, step, shot, sql }) => {
  await calmWeek(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  const menu = page.getByRole("navigation", { name: "Members area" });
  await step(1, async () => {
    await menu.getByRole("link", { name: "Announcements (2 unread)" }).click();
    await expect(page.getByText("2 unread", { exact: true })).toBeVisible();
  });
  await step(2, async () => {
    await expect(page.getByRole("region", { name: "Pinned" })).toBeVisible();
    await page.getByRole("link", { name: /^Unread: How our meetings work/ }).click();
    await expect(page.getByRole("heading", { name: /^How our meetings work/, level: 1 })).toBeVisible();
  });
  const confirm = page.getByRole("button", { name: "I've read this" });
  await step(3, () => expect(page.getByRole("article")).toContainText("Critique ideas, not people."));
  const panel = page.getByRole("region", { name: "Please confirm you've read this" });
  await expect(panel).toContainText("Student leaders and the advisor can see who hasn't confirmed yet.");
  await shot(page, "confirm", { focus: [page.getByRole("article"), panel], height: 1400, marks: { 4: [confirm, "above"] } });
  await step(4, () => confirm.click());
  await expect(page.getByText(/^You confirmed this on /)).toBeVisible();
  await expect(menu.getByRole("link", { name: "Announcements (1 unread)" })).toBeVisible();
  // The note: reading everything doesn't confirm anything.
  await calmWeek(sql);
  await page.goto("/announcements");
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
  await expect(page.getByText("1 to confirm")).toBeVisible();
  await calmWeek(sql);
});

walk("notifications", async ({ as, step, shot, sql }) => {
  // What a normal week brings, newest first.
  await sql(`DELETE FROM notifications WHERE user_id = ${MAYA}`);
  await sql(`INSERT INTO notifications (id, user_id, type, title, body, href, emoji, read_at, created_at) VALUES
    (gen_random_uuid()::text, ${MAYA}, 'reply', 'Leo K. replied to your discussion', 'Two lamps would already help. Shall we ask for them together?', '/forum', 'speech-balloon', NULL, now() - interval '12 minutes'),
    (gen_random_uuid()::text, ${MAYA}, 'moderation', 'Your post is live', '“Lamps for our park” · A moderator approved it — thanks for sharing!', '/forum', 'check-mark', NULL, now() - interval '3 hours'),
    (gen_random_uuid()::text, ${MAYA}, 'badge', 'New badge: Welcome Aboard', 'Join Civic Voices.', '/hub/achievements', 'waving-hand', now(), now() - interval '2 days')`);
  const page = await as("member_demo", { phone: true });
  await page.goto("/speech");
  const bell = page.getByRole("banner").getByRole("button", { name: "Notifications, 2 unread" });
  await step(1, () => bell.click());
  const menu = page.getByRole("menu");
  const reply = menu.getByRole("menuitem", { name: /^Leo K\. replied to your discussion/ });
  const all = menu.getByRole("menuitem", { name: "See all" });
  await expect(reply).toBeVisible();
  await shot(page, "bell", { focus: [page.locator("header").first(), menu], pad: 0, marks: { 2: [reply, "above"], 3: [all, "above"] } });
  await step(2, async () => {
    await reply.click();
    await expect(page.getByRole("heading", { name: "Forum", level: 1 })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: "Notifications, 1 unread" })).toBeVisible();
  });
  await step(3, async () => {
    await page.getByRole("banner").getByRole("button", { name: /^Notifications/ }).click();
    await all.click();
    await expect(page.getByRole("heading", { name: "Notifications", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "New badge: Welcome Aboard" })).toBeVisible();
  });
  await step(4, async () => {
    await page.getByRole("button", { name: "Mark all as read", exact: true }).click();
    await expect(page.getByRole("banner").getByRole("button", { name: "Notifications, none unread" })).toBeVisible();
  });
  await sql(`DELETE FROM notifications WHERE user_id = ${MAYA}`);
});
