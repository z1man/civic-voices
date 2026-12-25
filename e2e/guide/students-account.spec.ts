import { randomInt, randomUUID } from "node:crypto";
import { signIn } from "../support";
import { expect, walk, type Page, type Sql } from "./walk";

const DISCUSSION = "/forum/t/5f0f3c2e-8a51-4d3b-9b8e-2c7d1a6e4f10";
const IDEA = "Could the practice page remember which quiz I did last?";
const REPLIES = ["I like to start with a question. It makes people look up.", "A short story works for me, too.", "I practice my first sentence the most."];

/** The database as it was before the walk: nothing it wrote stays, also when it stopped halfway. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM "user" WHERE name = 'Priya S.'`);
  await sql(`DELETE FROM forum_posts WHERE body = ANY($1)`, [REPLIES]);
  await sql(`DELETE FROM notifications WHERE href IN (SELECT prefix || number FROM feedback_items, unnest(ARRAY['/feedback/', '/admin/feedback/']) AS prefix WHERE body = $1)`, [IDEA]);
  await sql(`DELETE FROM feedback_items WHERE body = $1`, [IDEA]);
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id = (SELECT id FROM "user" WHERE username = 'member_demo')`);
  await sql(`DELETE FROM rate_limits WHERE key ~ '^(feedback|forum|live):'`);
}

let start: Date;
walk.beforeEach(async ({ sql }) => {
  await clean(sql);
  [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
});
walk.afterEach(async ({ sql }) => {
  await clean(sql);
  await sql(`DELETE FROM audit_log WHERE created_at >= $1`, [start]);
});

/** Someone else's account to change and to sign out of, with the password of the demo accounts. */
async function newStudent(sql: Sql) {
  const username = `priya_${randomInt(1000, 10_000)}`;
  await sql(
    `WITH person AS (INSERT INTO "user" (id, name, email, username, display_username, role, grade, avatar)
      VALUES (gen_random_uuid()::text, 'Priya S.', gen_random_uuid() || '@users.civicvoices.invalid', $1, $1, 'member', 9, '{"emoji": "koala", "color": "leaf"}') RETURNING id),
    stats AS (INSERT INTO user_stats (user_id) SELECT id FROM person)
    INSERT INTO account (id, account_id, provider_id, user_id, password)
      SELECT gen_random_uuid()::text, person.id, 'credential', person.id, a.password FROM person, account a JOIN "user" u ON u.id = a.user_id WHERE u.username = 'member_demo'`,
    [username],
  );
  return username;
}

const accountMenu = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^Account menu/ });

async function openSettings(page: Page) {
  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
}

walk("password", async ({ as, step, sql }) => {
  const username = await newStudent(sql);
  const old = process.env.SEED_DEMO_PASSWORD!;
  const own = randomUUID();
  const phone = await as(null, { phone: true });
  await signIn(phone, username, old);
  const page = await as(null);
  await signIn(page, username, old);
  await step(1, () => openSettings(page));
  await step(2, () => page.getByRole("region", { name: "Password", exact: true }).getByRole("link", { name: "Change password" }).click());
  await step(3, () => page.getByLabel("Current password", { exact: true }).fill(old));
  await step(4, async () => {
    await page.getByLabel("New password", { exact: true }).fill(own);
    await page.getByLabel("Type it again", { exact: true }).fill(own);
  });
  await step(5, () => page.getByRole("button", { name: "Save new password" }).click());
  // The result: My Hub with a message, still signed in here, and signed out on the phone.
  await expect(page.getByText("Your password was updated")).toBeVisible();
  await expect(page.getByRole("heading", { name: /, Priya$/ })).toBeVisible();
  await phone.goto("/hub/achievements");
  await expect(phone.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await signIn(phone, username, own);
});

walk("progress", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, () => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Achievements", exact: true }).click());
  const missing = page.getByText(/^\d+ XP to Level \d+$/);
  await step(2, async () => {
    await expect(page.getByText("Your level", { exact: true })).toBeVisible();
    await expect(missing).toBeVisible();
  });
  const badges = page.getByRole("region", { name: "Badge collection" });
  const locked = badges.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Rising Voice (not earned yet)" }) });
  await step(3, () => expect(locked).toContainText("Reach level 5."));
  await shot(page, "progress", { focus: [page.getByRole("heading", { name: "Achievements", level: 1 }), badges.getByRole("region", { name: "Milestones" })], height: 1000, marks: { 2: [page.getByRole("progressbar", { name: /^XP toward/ }).locator(".."), "right"], 3: locked } });
  await step(4, async () => {
    await page.getByRole("heading", { name: "Ways to earn XP" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("listitem").filter({ hasText: "Finish a lesson" })).toContainText("20 XP");
    await expect(page.getByText("Daily limits keep things fair, so there's never a reason to grind.")).toBeVisible();
  });
  await step(5, async () => {
    const history = page.getByRole("region", { name: "Your XP history" });
    await expect(history.getByText("Only you and Ms. Liu can see this.")).toBeVisible();
    await expect(history.getByText("Checked in at your hub").first()).toBeVisible();
  });
  // The note: others see the badges, but not the level.
  const other = await as("alumni_demo");
  await other.goto("/u/member_demo");
  await expect(other.getByRole("region", { name: "Badges" }).getByText("Welcome Aboard")).toBeVisible();
  await expect(other.locator("#main-content").getByText(/XP|Level \d/)).toHaveCount(0);
});

walk("leaderboards", async ({ as, step, sql }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, () => openSettings(page));
  const privacy = page.getByRole("region", { name: "Privacy", exact: true });
  const show = privacy.getByRole("switch", { name: "Show me on club leaderboards" });
  await expect(show).not.toBeChecked();
  await step(2, async () => {
    await show.click();
    await expect(privacy.getByText("You'll appear on club leaderboards.")).toBeVisible();
  });
  // The note: what the others see after a live quiz.
  const leader = await as("leader_demo");
  await leader.goto("/live/host");
  await leader.getByRole("combobox", { name: "Time for each question" }).selectOption({ label: "120 seconds" });
  await leader.getByRole("button", { name: "Create a lobby" }).click();
  await expect(leader).toHaveURL(/\/live\/[0-9a-f-]{36}$/);
  const id = new URL(leader.url()).pathname.split("/").at(-1)!;
  await sql(`UPDATE live_sessions SET snapshot = jsonb_set(snapshot, '{questions}', jsonb_path_query_array(snapshot->'questions', '$[0]')) WHERE id = $1`, [id]);
  const pin = (await leader.getByLabel(/^Room PIN:/).innerText()).trim();
  const players = [await as("member_demo"), await as("alumni_demo"), await as("guest_demo")];
  for (const player of players) {
    await player.goto("/live");
    await player.getByRole("textbox", { name: "Room PIN" }).fill(pin);
    await player.getByRole("button", { name: "Join the quiz" }).click();
    await expect(player.getByRole("heading", { name: "You're in. Find your thinking space." })).toBeVisible();
  }
  await leader.getByRole("button", { name: "Start quiz" }).click();
  for (const player of players) {
    await player.getByRole("radio").first().click();
    await player.getByRole("button", { name: "Lock in answer" }).click();
    await expect(player.getByText("Your answer is locked in.")).toBeVisible();
  }
  await leader.getByRole("button", { name: "Reveal answer" }).click();
  // Without XP and badges, so that the demo accounts stay as they are.
  await sql(`UPDATE live_participants SET reward_processed_at = now(), reward_xp = 0, reward_coins = 0 WHERE session_id = $1`, [id]);
  await leader.getByRole("button", { name: "Finish & show results" }).click();
  for (const other of players.slice(1)) {
    const best = other.getByRole("list", { name: "Opt-in results" });
    await expect(best.getByRole("listitem")).toHaveCount(1);
    await expect(best).toContainText(/Maya R\.\s*@member_demo\s*[\d,]+ points/);
  }
  await step(3, async () => {
    await show.click();
    await expect(privacy.getByText("You're hidden from club leaderboards.")).toBeVisible();
  });
  await players[1].reload();
  await expect(players[1].getByRole("heading", { name: "Everyone's own progress still counts" })).toBeVisible();
  await sql(`DELETE FROM live_sessions WHERE id = $1`, [id]);
});

walk("feedback", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/practice");
  await step(1, () => page.getByRole("banner").getByRole("button", { name: "Send feedback" }).click());
  const form = page.getByRole("dialog", { name: "Send feedback" });
  await step(2, async () => {
    await expect(form.getByText("Something's broken", { exact: true })).toBeVisible();
    await form.getByText("An idea", { exact: true }).click();
    await expect(form.getByRole("radio", { name: /^An idea/ })).toBeChecked();
  });
  await step(3, () => form.getByRole("textbox", { name: "Tell us more" }).fill(IDEA));
  await step(4, () => form.getByRole("button", { name: "Send feedback" }).click());
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  const conversation = await page.getByRole("link", { name: "View conversation" }).getAttribute("href");
  await page.getByRole("button", { name: "Close" }).first().click();
  // The advisor answers.
  const advisor = await as("admin");
  await advisor.goto(`/admin${conversation}`);
  await advisor.getByRole("textbox", { name: "Your reply" }).fill("Thank you, that would help many people! We'll show your last quiz at the top of the practice page.");
  await advisor.getByRole("button", { name: "Send", exact: true }).click();
  await expect(advisor.getByRole("list", { name: "Conversation" }).getByText("that would help many people")).toBeVisible();
  await advisor.getByRole("combobox", { name: "Status" }).selectOption({ label: "Planned — It's on the list." });
  await advisor.getByRole("button", { name: "Mark as Planned" }).click();
  await expect(advisor.getByRole("button", { name: "Currently Planned" })).toBeVisible();
  const where = page.getByRole("region", { name: "Where it's at" });
  await step(5, async () => {
    await page.reload();
    await expect(page.getByRole("banner").getByRole("button", { name: /^Notifications, [1-9]/ })).toBeVisible();
    await page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Feedback", exact: true }).click();
    await page.getByRole("link", { name: /^Could the practice page remember/ }).click();
    await expect(page.getByRole("list", { name: "Conversation" }).getByText("that would help many people")).toBeVisible();
    for (const status of ["New", "Seen", "Planned", "In progress", "Done"]) await expect(where.getByText(new RegExp(`^${status}`))).toBeVisible();
  });
  const more = page.getByRole("textbox", { name: "Add a follow-up" });
  await page.mouse.move(0, 0);
  await shot(page, "feedback", { focus: [page.getByRole("navigation", { name: "breadcrumb" }), page.getByRole("heading", { name: "Add to the conversation" }), page.locator("#main-content").getByRole("complementary")], pad: 32, height: 1200, marks: { 5: where, 6: more } });
  await step(6, async () => {
    await more.fill("Thank you! I can try it out when it's ready.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByRole("list", { name: "Conversation" }).getByText("I can try it out when it's ready.")).toBeVisible();
  });
  // The notes: the public pages lead to My Hub instead, and what has changed on the site.
  await page.goto("/blog");
  await expect(page.getByRole("banner").getByRole("button", { name: "Send feedback" })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: "Open My Hub" })).toBeVisible();
  await page.goto("/feedback");
  await page.getByRole("link", { name: "What's new" }).click();
  await expect(page).toHaveURL(/\/feedback\/updates$/);
});

walk("errors", async ({ as, step, shot }) => {
  const page = await as(null);
  await signIn(page, "member_demo", process.env.SEED_DEMO_PASSWORD);
  await page.goto(DISCUSSION);
  const form = page.getByRole("region", { name: "Join the conversation" });
  const text = form.getByRole("textbox", { name: "Your reply" });
  const send = form.getByRole("button", { name: "Post reply" });
  const message = form.getByRole("alert");
  await text.fill(REPLIES[0]);
  await page.context().setOffline(true);
  await send.click();
  await step(1, async () => {
    await expect(message).toHaveText("That didn't go through. Check your connection, then try again.");
    await expect(text).toHaveValue(REPLIES[0]);
  });
  await send.blur();
  await page.mouse.move(0, 0);
  await page.context().setOffline(false);
  await shot(page, "message", { focus: form, marks: { 1: [message, "right"], 2: send } });
  await step(2, async () => {
    await expect(message).toContainText("Check your connection");
    await send.click();
    await expect(page.getByRole("list", { name: "Replies" }).getByText(REPLIES[0])).toBeVisible();
  });
  // The session ended, for example because of a new password on another device.
  await text.fill(REPLIES[1]);
  await page.context().clearCookies();
  await send.click();
  await step(3, async () => {
    await expect(message).toContainText("You're signed out");
    const tab = await page.context().newPage();
    await tab.goto("/");
    await tab.getByRole("banner").getByRole("link", { name: "Member sign in" }).click();
    await signIn(tab, "member_demo", process.env.SEED_DEMO_PASSWORD);
    await expect(text).toHaveValue(REPLIES[1]);
    await send.click();
    await expect(page.getByRole("list", { name: "Replies" }).getByText(REPLIES[1])).toBeVisible();
  });
  // What the server answers to a page from before an update.
  await text.fill(REPLIES[2]);
  await page.route("**/*", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 404, headers: { "x-nextjs-action-not-found": "1" } }) : route.continue()));
  await send.click();
  await step(4, async () => {
    await expect(message).toContainText("The site was updated");
    await expect(text).toHaveValue(REPLIES[2]);
    await page.unroute("**/*");
    await page.reload();
    await text.fill(REPLIES[2]);
    await expect(message).toHaveCount(0);
  });
  await step(5, async () => {
    await expect(page.getByRole("banner").getByText("Feedback", { exact: true })).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: "Send feedback" }).click();
    await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
  });
});

walk("sign-out", async ({ as, step, shot, sql }) => {
  const username = await newStudent(sql);
  const first = await as(null);
  await signIn(first, username, process.env.SEED_DEMO_PASSWORD);
  // The intro: closing the page isn't enough.
  const page = await first.context().newPage();
  await first.close();
  await page.goto("/hub/settings");
  await step(1, () => accountMenu(page).click());
  const out = page.getByRole("menuitem", { name: "Sign out" });
  await expect(out).toBeVisible();
  // A narrower window, so that the menu isn't small in the picture.
  await page.setViewportSize({ width: 760, height: 800 });
  await shot(page, "menu", { focus: [page.locator("header").first(), page.getByRole("menu")], pad: 8, marks: { 2: out } });
  await step(2, () => out.click());
  await step(3, () => expect(page.getByRole("banner").getByRole("link", { name: "Member sign in" })).toBeVisible());
  await page.goto("/hub");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  // On a phone, the way back in is at the bottom of the menu.
  const phone = await as(null, { phone: true });
  await signIn(phone, username, process.env.SEED_DEMO_PASSWORD);
  await accountMenu(phone).click();
  await phone.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(phone).toHaveURL(/\/$/);
  await phone.getByRole("button", { name: "Open menu" }).click();
  await expect(phone.getByRole("dialog").getByRole("link", { name: "Member sign in" })).toBeVisible();
});
