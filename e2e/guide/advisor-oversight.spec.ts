import { readFile } from "node:fs/promises";
import { expect, walk, type Page, type Sql } from "./walk";

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: string) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await menu(page).getByRole("link", { name: item, exact: true }).click();
  await expect(page.getByRole("heading", { name: item, level: 1 })).toBeVisible();
}

const menu = (page: Page) => page.getByRole("navigation", { name: "Admin console" });

const IDEA = "A quiz about our city council";

async function removeFeedback(sql: Sql) {
  await sql("DELETE FROM notifications WHERE title LIKE $1 OR body LIKE $1", [`%${IDEA}%`]);
  await sql("DELETE FROM feedback_items WHERE title = $1", [IDEA]);
}

/** Feedback that nobody has answered yet. */
async function newFeedback(sql: Sql) {
  await removeFeedback(sql);
  await sql(
    `INSERT INTO feedback_items (id, author_id, kind, title, body, member_activity_at, last_activity_at, created_at, updated_at)
     SELECT gen_random_uuid()::text, id, 'idea', $1, 'In our last meeting we talked about the city council, but there is no quiz about it. Could we get one that shows who decides what?', now() - interval '3 hours', now() - interval '3 hours', now() - interval '3 hours', now() - interval '3 hours' FROM "user" WHERE username = 'member_demo'`,
    [IDEA],
  );
}

const PARK = "Neighborhood park cleanup";
const GARDEN = "Community garden";

async function removeHours(sql: Sql) {
  await sql("DELETE FROM notifications WHERE type LIKE 'volunteer%' AND (title LIKE ANY($1) OR body LIKE ANY($1))", [[`%${PARK}%`, `%${GARDEN}%`]]);
  await sql("DELETE FROM volunteer_logs WHERE organization = ANY($1)", [[PARK, GARDEN]]);
}

/** Two entries that wait for the advisor. */
async function newHours(sql: Sql) {
  await removeHours(sql);
  await sql(
    `INSERT INTO volunteer_logs (id, user_id, organization, activity, served_on, hours, reflection, created_at, updated_at)
     SELECT gen_random_uuid()::text, id, v.organization, v.activity, current_date - v.days, v.hours, v.reflection, now() - v.age, now() - v.age
     FROM "user", (VALUES ($1, 'Picked up litter and planted bulbs along the path', 5, 2, 'Two neighbors saw us and joined in.', interval '4 days'), ($2, 'Watered, weeded, and built a new bed', 3, 9, '', interval '2 days')) AS v(organization, activity, days, hours, reflection, age)
     WHERE username = 'member_demo'`,
    [PARK, GARDEN],
  );
}

/** What waits in the demo data: the table, how "waiting" looks there, and how it looks when it's done. */
const WAITING = [
  ["forum_threads", "status = 'pending'", "status = 'hidden'", "status = 'pending'"],
  ["resources_items", "status = 'pending'", "status = 'rejected'", "status = 'pending'"],
  ["blog_posts", "status = 'in_review'", "status = 'draft'", "status = 'in_review'"],
  ["volunteer_logs", "status = 'pending'", "status = 'approved', reviewed_at = now()", "status = 'pending', reviewed_at = NULL"],
  [`"user"`, "consent_status = 'pending'", "consent_status = 'granted'", "consent_status = 'pending'"],
  ["reports", "status = 'open'", "status = 'resolved'", "status = 'open'"],
  ["feedback_items", "team_reply_at IS NULL OR team_reply_at < member_activity_at", "team_reply_at = now()", "team_reply_at = NULL"],
  ["events_ideas", "status = 'published' AND outcome = 'open'", "outcome = 'planned'", "outcome = 'open'"],
] as const;

walk("overview", async ({ as, step, shot, sql }) => {
  await newFeedback(sql);
  await newHours(sql);
  await sql("DELETE FROM reports WHERE details = 'I think this is meant for one person.'");
  await sql(
    `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, snapshot)
     SELECT gen_random_uuid()::text, r.id, 'forum_post', p.id, 'unkind', 'I think this is meant for one person.', jsonb_build_object('title', 'Reply in the forum', 'text', p.body, 'authorId', p.author_id)
     FROM "user" r, (SELECT * FROM forum_posts WHERE status = 'published' ORDER BY created_at LIMIT 1) p WHERE r.username = 'alumni_demo'`,
  );
  const page = await as("admin");
  await page.goto("/hub");
  const card = page.getByRole("region", { name: "Needs your attention" });
  const report = card.getByRole("link", { name: /open report/ });
  await step(1, async () => {
    await page.getByRole("link", { name: "Admin console" }).click();
    await expect(card.getByRole("listitem").first()).toBeVisible();
  });
  await shot(page, "overview", { focus: card, pad: 12, height: 1000, marks: { 1: [card.getByRole("heading"), "right"], 2: [report, "left"] } });
  await step(2, async () => {
    await report.click();
    await expect(page.getByRole("heading", { name: "Reports", level: 1 })).toBeVisible();
    await expect(page.getByText(/by Ava T\. \(@alumni_demo\)/)).toBeVisible();
  });
  await step(3, async () => {
    await menu(page).getByRole("link", { name: "Overview", exact: true }).click();
    await expect(card.getByRole("link", { name: /2\d*\.?\d* hours|volunteer logs? to approve/ }).first()).toBeVisible();
  });
  for (const name of [/waiting for a reply/, /waiting for parent consent/, /volunteer logs to approve/, /event ideas? without an answer/]) await expect(card.getByRole("link", { name })).toBeVisible();
  // Leaders don't see who reported it, or what only waits for the advisor.
  const leader = await as("leader_demo");
  await leader.goto("/admin");
  await expect(leader.getByRole("link", { name: /open report/ })).toBeVisible();
  await expect(leader.getByRole("link", { name: /waiting for a reply|waiting for parent consent|volunteer logs? to approve/ })).toHaveCount(0);
  await leader.goto("/admin/reports");
  await expect(leader.getByText("I think this is meant for one person.")).toBeVisible();
  await expect(leader.locator("#main-content")).not.toContainText("alumni_demo");
  // Everything done.
  const aside: { table: string; restore: string; ids: string[] }[] = [];
  try {
    for (const [table, waiting, done, restore] of WAITING) aside.push({ table, restore, ids: (await sql<{ id: string }>(`UPDATE ${table} SET ${done} WHERE ${waiting} RETURNING id`)).map((row) => row.id) });
    await page.reload();
    await expect(card.getByText("You're all caught up.")).toBeVisible();
  } finally {
    for (const { table, restore, ids } of aside) await sql(`UPDATE ${table} SET ${restore} WHERE id = ANY($1)`, [ids]);
  }
  await sql("DELETE FROM reports WHERE details = 'I think this is meant for one person.'");
  await removeFeedback(sql);
  await removeHours(sql);
});

walk("feedback", async ({ as, step, shot, sql }) => {
  await newFeedback(sql);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Feedback");
    await page.getByRole("navigation", { name: "Feedback status" }).getByRole("link", { name: /^Needs reply/ }).click();
    await page.getByRole("link", { name: IDEA }).click();
  });
  const reply = page.getByRole("textbox", { name: "Your reply" });
  const status = page.getByRole("combobox", { name: "Status" });
  await expect(page.getByRole("heading", { name: "Reply", exact: true })).toBeVisible();
  await reply.fill("Thank you, that's a good idea. Two student leaders will write the quiz next week. Would you like to try it before everyone else does?");
  await status.selectOption({ label: "Planned — It's on the list." });
  const mark = page.getByRole("button", { name: "Mark as Planned" });
  await page.getByRole("heading", { name: IDEA }).click();
  await shot(page, "feedback", {
    focus: [page.getByRole("list", { name: "Conversation" }), page.getByRole("region", { name: "Status" }), page.getByRole("region", { name: "From" })],
    pad: 12,
    height: 1000,
    marks: { 2: reply, 3: [status, "left"], 4: [mark, "left"] },
  });
  await step(2, () => page.getByRole("button", { name: "Send" }).click());
  await expect(page.getByText("Reply sent. The member was notified.").first()).toBeVisible();
  await step(3, () => status.selectOption({ label: "Planned — It's on the list." }));
  await step(4, () => mark.click());
  await expect(page.getByRole("button", { name: "Currently Planned" })).toBeDisabled();
  // The notes: what the member sees, and what not.
  await page.getByRole("radio", { name: "Internal note" }).check({ force: true });
  await page.getByRole("textbox", { name: "Note for the team" }).fill("Ask the leaders on Tuesday who has time.");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Internal note saved.").first()).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub");
  await maya.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Feedback", exact: true }).click();
  await maya.getByRole("link", { name: IDEA }).click();
  await expect(maya.getByText("Would you like to try it before everyone else does?", { exact: false })).toBeVisible();
  await expect(maya.getByText("Planned", { exact: true }).first()).toBeVisible();
  await expect(maya.getByText("Ask the leaders on Tuesday")).toHaveCount(0);
  await page.goto("/admin/feedback/1");
  await expect(page.getByText("AI", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide from member" }).first()).toBeVisible();
  const leader = await as("leader_demo");
  await leader.goto("/admin/feedback");
  await expect(leader.getByText("This page is for the club advisor")).toBeVisible();
  await removeFeedback(sql);
});

const CHANGE = "The quiz page shows how many questions are left";

walk("updates", async ({ as, step, shot, sql }) => {
  await newFeedback(sql);
  await sql("DELETE FROM feedback_updates WHERE title = $1", [CHANGE]);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Feedback");
    await page.locator("#main-content").getByRole("link", { name: "Updates" }).click();
    await page.getByRole("link", { name: "New update" }).first().click();
  });
  const kind = page.getByRole("radio", { name: "Improved" });
  const title = page.getByRole("textbox", { name: "Title" });
  await step(2, async () => {
    await expect(page.getByText("Kind of update")).toBeVisible();
    await kind.check({ force: true });
    await title.fill(CHANGE);
  });
  const what = page.getByRole("textbox", { name: "What changed" });
  await step(3, () => what.fill("A small counter above each question shows how far you are. Thank you to everyone who asked for it!"));
  const message = page.getByRole("group", { name: "Feedback that inspired it" }).getByRole("checkbox", { name: new RegExp(IDEA) });
  await step(4, () => message.check());
  const save = page.getByRole("button", { name: "Save draft" });
  await page.getByRole("heading", { name: "New update", level: 1 }).click();
  await shot(page, "updates", {
    focus: page.locator("#main-content form"),
    pad: 12,
    height: 1000,
    marks: { 2: [title, "right"], 3: [what, "right"], 4: [message, "left"], 5: [save, "above"] },
  });
  const post = page.getByRole("article").filter({ hasText: CHANGE });
  await step(5, async () => {
    await save.click();
    await expect(post.getByText("Draft", { exact: true })).toBeVisible();
    await post.getByRole("button", { name: "Publish" }).click();
    await page.getByRole("alertdialog", { name: "Publish this update?" }).getByRole("button", { name: "Publish" }).click();
  });
  await expect(post.getByText("Published", { exact: true })).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub/notifications");
  await expect(maya.getByText(CHANGE, { exact: false }).first()).toBeVisible();
  const ava = await as("alumni_demo");
  await ava.goto("/hub");
  await ava.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Feedback", exact: true }).click();
  await ava.getByRole("link", { name: "What's new", exact: true }).click();
  await expect(ava.getByRole("heading", { name: CHANGE })).toBeVisible();
  // The notes: what the assistant writes waits for the advisor, correcting, and hiding.
  await sql("INSERT INTO feedback_updates (id, title, body, kind, status, author_kind) VALUES (gen_random_uuid()::text, 'Bigger buttons in the live quiz', 'They are easier to hit on a phone.', 'improved', 'draft', 'agent')");
  await page.reload();
  const draft = page.getByRole("article").filter({ hasText: "Bigger buttons in the live quiz" });
  await expect(draft.getByText("Drafted by AI")).toBeVisible();
  await ava.reload();
  await expect(ava.getByText("Bigger buttons in the live quiz")).toHaveCount(0);
  await post.getByRole("link", { name: "Edit" }).click();
  await what.fill("A small counter above each question shows how far you are, also on a phone.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes are live.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/feedback\/updates\?saved=/);
  await ava.reload();
  await expect(ava.getByText("also on a phone", { exact: false })).toBeVisible();
  await post.getByRole("button", { name: "Unpublish" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Unpublish" }).click();
  await expect(post.getByText("Draft", { exact: true })).toBeVisible();
  await ava.reload();
  await expect(ava.getByRole("heading", { name: CHANGE })).toHaveCount(0);
  await sql("DELETE FROM notifications WHERE title LIKE $1 OR body LIKE $1", [`%${CHANGE}%`]);
  await sql("DELETE FROM feedback_updates WHERE title = $1 OR title = 'Bigger buttons in the live quiz'", [CHANGE]);
  await removeFeedback(sql);
});

walk("hours", async ({ as, step, shot, sql }) => {
  await newHours(sql);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Volunteer hours");
    await expect(page.getByRole("article").first()).toHaveAccessibleName(PARK);
  });
  const park = page.getByRole("article", { name: PARK });
  const garden = page.getByRole("article", { name: GARDEN });
  await step(2, async () => {
    await expect(park.getByText(/^Served /)).toBeVisible();
    await expect(park).toContainText(/2\s*hours/);
  });
  await shot(page, "hours", { focus: park, pad: 12, height: 1000, marks: { 3: park.getByRole("button", { name: "Approve", exact: true }), 4: [park.getByRole("button", { name: "Don't approve" }), "right"] } });
  await step(3, async () => {
    await park.getByRole("button", { name: "Approve", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Approve these hours?" });
    await dialog.getByRole("textbox").fill("Thank you. The path looks so much better now!");
    await dialog.getByRole("button", { name: "Approve hours" }).click();
  });
  await expect(page.getByText(/^Approved 2 hours/).first()).toBeVisible();
  await step(4, async () => {
    await garden.getByRole("button", { name: "Don't approve" }).click();
    const dialog = page.getByRole("dialog", { name: "Don't approve these hours?" });
    await dialog.getByRole("textbox").fill("Nine hours on one day is a lot. Please log each day as its own entry.");
    await dialog.getByRole("button", { name: "Don't approve" }).click();
  });
  await expect(page.getByText("Marked not approved. The member was notified with your note.").first()).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub/notifications");
  await expect(maya.getByText("Please log each day as its own entry.", { exact: false }).first()).toBeVisible();
  // The notes: deciding again, and the record with its line for a signature.
  await page.getByRole("navigation", { name: "Entries" }).getByRole("link", { name: /^Not approved/ }).click();
  await expect(garden.getByRole("button", { name: "Approve instead" })).toBeVisible();
  await page.getByRole("navigation", { name: "Entries" }).getByRole("link", { name: /^Approved/ }).click();
  await expect(park.getByRole("button", { name: "Change to not approved" })).toBeVisible();
  await maya.goto("/volunteer/summary");
  await expect(maya.getByText("Club advisor signature")).toBeVisible();
  await expect(maya.getByText(PARK)).toBeVisible();
  await expect(maya.getByText(GARDEN)).toHaveCount(0);
  await removeHours(sql);
});

const HERB_GARDEN = "Herb garden helper";

walk("opportunities", async ({ as, step, shot, sql }) => {
  await sql("DELETE FROM volunteer_opportunities WHERE title = $1", [HERB_GARDEN]);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Volunteer hours");
    await page.locator("#main-content").getByRole("link", { name: "Opportunities", exact: true }).click();
    await page.getByRole("link", { name: "Add opportunity" }).click();
  });
  const box = (name: string) => page.getByRole("textbox", { name, exact: name === "Official page" });
  const organization = box("Organization");
  await step(2, async () => {
    await organization.fill("Lakeside Community Garden");
    await box("Role or program").fill(HERB_GARDEN);
    await page.getByRole("combobox", { name: "Category" }).selectOption({ label: "Environment" });
    await box("Description").fill("Plant, water, and label herbs with a gardener who shows you how. Visitors taste and smell what you grew.");
  });
  const age = box("Age requirement");
  const youngest = page.getByRole("spinbutton", { name: "Youngest age" });
  await step(3, async () => {
    await age.fill("14 and older");
    await youngest.fill("14");
  });
  await page.getByRole("heading", { level: 1 }).click();
  await shot(page, "opportunities", { focus: page.locator("#main-content form"), pad: 52, height: 1500, marks: { 2: [organization, "left"], 3: [age, "left"], 4: [box("Location"), "left"], 5: [page.getByRole("button", { name: "Add listing" }), "above"] } });
  await step(4, async () => {
    await box("Location").fill("Bellevue, WA");
    await box("Official page").fill("https://www.example.org/lakeside-garden/volunteer");
  });
  await step(5, () => page.getByRole("button", { name: "Add listing" }).click());
  await expect(page.getByRole("heading", { name: HERB_GARDEN })).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub");
  await maya.getByRole("link", { name: "Volunteer", exact: true }).first().click();
  await maya.getByRole("link", { name: new RegExp(HERB_GARDEN) }).first().click();
  await expect(maya.getByText("14 and older").first()).toBeVisible();
  await maya.goto("/volunteer/hours");
  await expect(maya.getByRole("combobox", { name: "Where did you serve?" }).locator("option", { hasText: HERB_GARDEN })).toBeAttached();
  // The notes: looking through the list, taking a place off it, and what isn't allowed.
  const row = page.getByRole("listitem").filter({ hasText: HERB_GARDEN });
  await row.getByRole("link", { name: new RegExp(`^Edit ${HERB_GARDEN}`) }).click();
  await expect(page.getByLabel("Checked on the official page")).toHaveValue(/^\d{4}-\d{2}$/);
  await box("Notes").fill("Call 425-555-0123 first.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/phone number/i).first()).toBeVisible();
  await box("Notes").fill("Bring gloves.");
  // Step 3 without an age on the organization's page.
  await age.fill("");
  await youngest.fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await maya.goto("/volunteer");
  await maya.getByRole("link", { name: new RegExp(HERB_GARDEN) }).first().click();
  await expect(maya.getByText("Check with organization").first()).toBeVisible();
  await page.goto("/admin/volunteer/opportunities");
  await row.getByRole("button", { name: new RegExp(`^Archive ${HERB_GARDEN}`) }).click();
  await page.getByRole("alertdialog", { name: "Archive this listing?" }).getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived. Members won't see this listing anymore.")).toBeVisible();
  await expect(row).toHaveCount(0);
  await maya.goto("/volunteer");
  await expect(maya.getByRole("link", { name: new RegExp(HERB_GARDEN) })).toHaveCount(0);
  await sql("DELETE FROM volunteer_opportunities WHERE title = $1", [HERB_GARDEN]);
});

walk("insights", async ({ as, step }) => {
  const page = await as("admin");
  await step(1, () => openInConsole(page, "Insights"));
  const period = page.getByRole("navigation", { name: "Period" });
  await expect(period.getByRole("link", { name: "Last 6 months" })).toBeVisible();
  await step(2, async () => {
    await period.getByRole("link", { name: "Last 4 weeks" }).click();
    await expect(period.getByRole("link", { name: "Last 4 weeks" })).toHaveAttribute("aria-current", "page");
  });
  await step(3, async () => {
    for (const name of ["Participation", "Learning", "Classes", "Events and community"]) await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(page.getByText("Typical wait for an answer")).toBeVisible();
    await expect(page.locator("#main-content")).not.toContainText("Maya R.");
  });
  let report = "";
  await step(4, async () => {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Member report (CSV)" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^civic-voices-members-\d{4}-\d{2}-\d{2}\.csv$/);
    report = await readFile(await download.path(), "utf8");
  });
  const [header, ...people] = report.trim().split(/\r?\n/);
  for (const column of ["Display name", "Role", "Grade", "Meetings attended", "Class sessions attended", "Events attended", "Lessons finished", "Approved service hours"]) expect(header).toContain(column);
  expect(people.some((line) => line.includes("Maya R."))).toBe(true);
  // The note: the period changes the page, not the file.
  await expect(page.getByRole("link", { name: "Member report (CSV)" })).toHaveAttribute("href", "/admin/insights/members.csv");
  expect(report).not.toContain("Rosa P.");
  expect(report).not.toMatch(/@|score/i);
});

walk("audit", async ({ as, step, sql }) => {
  await sql("DELETE FROM audit_log WHERE meta->>'guide' = 'older'");
  await sql(`INSERT INTO audit_log (id, actor_id, action, target_type, target_id, meta, created_at) SELECT gen_random_uuid()::text, id, 'content.status_changed', 'forum_post', 'gone', '{"from": "pending", "to": "published", "guide": "older"}', now() - interval '20 days' - n * interval '1 hour' FROM "user", generate_series(1, 60) n WHERE username = 'leader_demo'`);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Audit log");
    await expect(menu(page).getByRole("link").nth(-2)).toHaveText("Audit log");
  });
  await step(2, async () => {
    const what = page.getByRole("combobox", { name: "What happened" });
    await expect(what.getByRole("option", { name: "All activity" })).toBeAttached();
    await what.selectOption({ label: "Content approved / hidden / rejected" });
    await expect(page).toHaveURL(/action=content/);
    const who = page.getByRole("combobox", { name: "Who did it" });
    await expect(who.getByRole("option", { name: "Anyone" })).toBeAttached();
    await who.selectOption({ label: "Leo K. (Student Leader)" });
    await expect(page).toHaveURL(/actor=/);
  });
  await step(3, async () => {
    await expect(page.getByText("Leo K. @leader_demo").first()).toBeVisible();
    await page.getByRole("link", { name: "Older entries" }).click();
    await expect(page.getByRole("link", { name: "Back to the newest" })).toBeVisible();
  });
  await expect(page.getByRole("button", { name: /delete|edit/i })).toHaveCount(0);
  // The notes: one member, and who can open it.
  await openInConsole(page, "Members");
  await page.getByRole("button", { name: "Actions for Maya R." }).click();
  await page.getByRole("menuitem", { name: "View activity" }).click();
  await expect(page.getByText("Showing activity about")).toBeVisible();
  await expect(page.getByText("Maya R. (@member_demo)").first()).toBeVisible();
  const leader = await as("leader_demo");
  await leader.goto("/admin/audit");
  await expect(leader.getByText("This page is for the club advisor")).toBeVisible();
  await sql("DELETE FROM audit_log WHERE meta->>'guide' = 'older'");
});
