import { randomInt, randomUUID } from "node:crypto";
import { expect, walk, type Page, type Sql } from "./walk";

/** What a guest sends in these walks, so it can be removed again. */
const IDEA = "Could the event pages say where families can park? We circled the school twice before we found a spot.";

async function removeFeedback(sql: Sql) {
  await sql(`DELETE FROM notifications WHERE href IN (SELECT '/admin/feedback/' || number FROM feedback_items WHERE body = $1)`, [IDEA]);
  await sql(`DELETE FROM feedback_items WHERE body = $1`, [IDEA]);
}

/** Takes what a walk did out of the audit log again, so that it doesn't fill the advisor's pages. */
async function auditCleaner(sql: Sql) {
  const [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
  return () => sql(`DELETE FROM audit_log WHERE created_at >= $1`, [start]);
}

/** A live quiz with two questions, opened by a student leader. Returns the leader's page and the PIN on the screen. */
async function hostQuiz(leader: Page, sql: Sql) {
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'live:%'`);
  await leader.goto("/live/host");
  await leader.getByRole("combobox", { name: "Choose a published quiz" }).selectOption({ label: "Community and Service · 12 questions" });
  await leader.getByRole("combobox", { name: "Time for each question" }).selectOption({ label: "120 seconds" });
  await leader.getByRole("button", { name: "Create a lobby" }).click();
  await expect(leader).toHaveURL(/\/live\/[0-9a-f-]{36}$/);
  const id = new URL(leader.url()).pathname.split("/").at(-1)!;
  await sql(`UPDATE live_sessions SET snapshot = jsonb_set(snapshot, '{questions}', jsonb_path_query_array(snapshot->'questions', '$[0 to 1]')) WHERE id = $1`, [id]);
  const pin = (await leader.getByLabel(/^Room PIN:/).innerText()).trim();
  return { id, pin };
}

walk("get-account", async ({ as, step, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  await sql(`DELETE FROM "user" WHERE name = 'David L.'`);
  const page = await as(null);
  await page.goto("/");
  let code = "";
  await step(1, async () => {
    const advisor = await as("admin");
    await advisor.goto("/admin/invites");
    await advisor.getByRole("radio", { name: /^Guest \(parent or speaker\)/ }).click();
    await advisor.getByRole("button", { name: "Create invite" }).click();
    await expect(advisor.getByText(/Guest invite · single use/)).toBeVisible();
    code = (await advisor.getByText(/^CIVIC-[2-9A-Z]{4}-[2-9A-Z]{4}$/).first().innerText()).trim();
  });
  await step(2, async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Join", exact: true }).click();
    const box = page.getByRole("region", { name: "Have a code?" });
    await box.getByRole("textbox", { name: "Invite code" }).fill(code);
    await box.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/signup\?code=/);
  });
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Display name" }).fill("David L.");
    await page.getByRole("textbox", { name: "Username" }).fill(`david_${randomInt(1000, 10_000)}`);
    await page.getByRole("textbox", { name: "Password" }).fill(randomUUID());
    await page.getByRole("combobox", { name: "Grade" }).selectOption({ label: "Adult / alumni" });
    await page.getByRole("checkbox", { name: /community guidelines/ }).click();
    await page.getByRole("button", { name: "Join Civic Voices" }).click();
    // The welcome only shows what guests can do, and leads to this topic.
    await expect(page.getByRole("dialog")).toContainText("You're here as a guest.");
    await expect(page.getByRole("dialog").getByRole("link", { name: "user guide" })).toHaveAttribute("href", "/guide/visitors/guest-account");
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  });
  await expect(page.getByText("You're exploring as a guest")).toBeVisible();
  // The notes: what isn't there for guests, and what the pages say about it.
  const menu = page.getByRole("navigation", { name: "Members area" });
  for (const name of ["Courses", "Practice", "Forum", "Q&A", "Resources", "Events"]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  for (const name of ["Classes", "Blog Studio"]) await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);
  await page.goto("/hub/events/demo-two-minute-stories");
  await expect(page.getByText("Guests can read about events. Signing up is for club members.")).toBeVisible();
  await page.goto("/forum");
  await expect(page.getByText("Your account can read every discussion, but it can't post, reply or react.")).toBeVisible();
  await page.goto("/classes");
  await expect(page.getByRole("heading", { name: "Classes are for club members" })).toBeVisible();
  await page.goto("/u/member_demo");
  await expect(page.locator("#main-content")).toContainText("Grade 8");
  await expect(page.getByRole("heading", { name: "Progress" })).toHaveCount(0);
  await sql(`DELETE FROM "user" WHERE name = 'David L.'`);
  await sql(`DELETE FROM notifications WHERE title = 'David L. joined Civic Voices'`);
  await sql(`DELETE FROM invites WHERE code = $1`, [code]);
  await cleanAudit();
});

walk("find-your-way", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM announcements_reads WHERE user_id = (SELECT id FROM "user" WHERE username = 'guest_demo')`);
  const page = await as("guest_demo");
  await page.goto("/learn");
  const menu = page.getByRole("navigation", { name: "Members area" });
  const hub = menu.getByRole("link", { name: "My Hub", exact: true });
  await step(1, async () => {
    await hub.click();
    for (const part of ["Next club meeting", "Announcements", "Coming up"]) await expect(page.getByRole("heading", { name: part, exact: true })).toBeVisible();
  });
  const search = page.getByRole("banner").getByRole("button", { name: "Search" });
  const account = page.getByRole("banner").getByRole("button", { name: "Account menu for Rosa P." });
  await shot(page, "screen", { height: 960, marks: { 1: [hub, "right"], 2: [menu.getByRole("link", { name: "Courses", exact: true }), "right"], 3: search, 4: [account, "right"] } });
  await step(2, async () => {
    for (const [name, title] of [["Courses", "Courses"], ["Practice", "Practice"], ["Announcements", "Announcements"], ["Calendar", "Calendar"], ["Events", "Events"]]) {
      await menu.getByRole("link", { name: name === "Announcements" ? /^Announcements/ : name, exact: true }).click();
      await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    }
  });
  await step(3, async () => {
    await search.click();
    await page.getByRole("combobox", { name: "Search Civic Voices" }).fill("storytelling");
    await expect(page.getByRole("option", { name: /Two-Minute Stories/ }).first()).toBeVisible();
    await page.keyboard.press("Escape");
  });
  await step(4, async () => {
    await account.click();
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await expect(page.getByRole("textbox", { name: "Display name" })).toHaveValue("Rosa P.");
    await expect(page.getByRole("link", { name: "Change password" })).toBeVisible();
  });
  // The note: the link at the bottom of every page.
  await expect(page.getByRole("link", { name: "How to use this page" })).toHaveAttribute("href", "/guide/visitors/guest-account");
});

walk("live-quiz", async ({ as, step, shot, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  const leader = await as("leader_demo");
  const { id, pin } = await hostQuiz(leader, sql);
  const page = await as("guest_demo", { phone: true });
  // The introduction: from the guide to My Hub, on a phone.
  await page.goto("/guide/visitors/guest-account#live-quiz");
  await page.getByText("the steps start in").getByRole("link", { name: "My Hub" }).click();
  await expect(page).toHaveURL(/\/hub$/);
  await step(1, async () => {
    await page.getByRole("banner").getByRole("button", { name: "Toggle Sidebar" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Live Quiz", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Live Quiz", level: 1 })).toBeVisible();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Room PIN" }).fill(pin);
    await page.getByRole("button", { name: "Join the quiz" }).click();
    await expect(page.getByRole("heading", { name: "You're in. Find your thinking space." })).toBeVisible();
  });
  const question = page.getByRole("heading", { name: "Before starting a service project, what is the most important first step?" });
  await step(3, async () => {
    await leader.getByRole("button", { name: "Start quiz" }).click();
    await expect(question).toBeVisible();
  });
  const lock = page.getByRole("button", { name: "Lock in answer" });
  await step(4, async () => {
    const answer = page.getByRole("radio").first();
    await answer.click();
    await shot(page, "question", { focus: page.getByRole("region", { name: /^Before starting a service project/ }), pad: 16, height: 1240, marks: { 4: lock } });
    await lock.click();
    await expect(page.getByText("Your answer is locked in.")).toBeVisible();
  });
  await step(5, async () => {
    await leader.getByRole("button", { name: "Reveal answer" }).click();
    await expect(page.getByRole("heading", { name: "The answer" })).toBeVisible();
    await expect(page.getByText(/^That's right! \+\d+ points\.$/)).toBeVisible();
  });
  // The note: the same PIN leads back into the room.
  await page.goto("/live");
  await page.getByRole("textbox", { name: "Room PIN" }).fill(pin);
  await page.getByRole("button", { name: "Join the quiz" }).click();
  await expect(page.getByText(/^That's right!/)).toBeVisible();
  await leader.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByText("Question 2 of 2")).toBeVisible();
  await leader.getByRole("button", { name: "Reveal answer" }).click();
  await leader.getByRole("button", { name: "Finish & show results" }).click();
  await expect(page.getByText("Quiz complete")).toBeVisible();
  // The notes: only the host and the player see the points, guests earn nothing, and nobody can join late.
  await expect(page.getByRole("region", { name: "Your private progress" })).toContainText("Only you and this room's host can see these results.");
  await expect(page.getByRole("heading", { name: "Everyone's own progress still counts" })).toBeVisible();
  expect(await sql(`SELECT reward_xp FROM live_participants WHERE session_id = $1`, [id])).toEqual([{ reward_xp: 0 }]);
  await sql(`DELETE FROM live_sessions WHERE id = $1`, [id]);
  await cleanAudit();
});

walk("feedback", async ({ as, step, sql }) => {
  await removeFeedback(sql);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'feedback:%'`);
  const page = await as("guest_demo");
  // The introduction: this guide has no "Feedback", but a way to My Hub.
  await page.goto("/guide/visitors/guest-account#feedback");
  await expect(page.getByRole("banner").getByRole("button", { name: "Send feedback" })).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: "Open My Hub" }).click();
  await step(1, async () => {
    const menu = page.getByRole("navigation", { name: "Members area" });
    for (const name of ["My Hub", "Courses", "Events"]) {
      await menu.getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("heading", { name: name === "My Hub" ? /Rosa/ : name, level: 1 })).toBeVisible();
      await expect(page.getByRole("banner").getByRole("button", { name: "Send feedback" })).toBeVisible();
    }
    await page.getByRole("banner").getByRole("button", { name: "Send feedback" }).click();
  });
  const form = page.getByRole("dialog", { name: "Send feedback" });
  await step(2, async () => {
    for (const kind of ["Something's broken", "Content fix", "Something else"]) await expect(form.getByRole("radio", { name: new RegExp(`^${kind}`) })).toBeAttached();
    await form.getByText("An idea", { exact: true }).click();
    await expect(form.getByRole("radio", { name: /^An idea/ })).toBeChecked();
  });
  await step(3, () => form.getByRole("textbox", { name: "Tell us more" }).fill(IDEA));
  await step(4, () => form.getByRole("button", { name: "Send feedback" }).click());
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  // The note: the conversation is under Feedback in the menu.
  await page.getByRole("button", { name: "Close" }).first().click();
  await page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Feedback", exact: true }).click();
  await page.getByRole("link", { name: /^Could the event pages say where families can park/ }).click();
  await expect(page.getByRole("heading", { name: "Where it's at" })).toBeVisible();
  await removeFeedback(sql);
});
