import { expect, walk, type Page, type Sql } from "./walk";

/** Everything on, as in a new club. Before and after each walk, so none of them leaves a switch off. */
const switchBack = (sql: Sql) => sql(`UPDATE site_settings SET value = 'true', updated_by = NULL WHERE key IN ('registrationOpen', 'premoderation', 'leaderboardsEnabled')`);
walk.beforeEach(({ sql }) => switchBack(sql));
walk.afterEach(({ sql }) => switchBack(sql));

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: string) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: item, exact: true }).click();
  await expect(page.getByRole("heading", { name: item, level: 1 })).toBeVisible();
}

const switches = (page: Page) => page.getByRole("region", { name: "Club switches" });

async function openSwitches(page: Page) {
  await openInConsole(page, "Settings");
  await switches(page).scrollIntoViewIfNeeded();
  await expect(switches(page).getByRole("heading", { name: "Club switches" })).toBeInViewport();
}

walk("sign-ups", async ({ as, step, shot, sql }) => {
  const [{ code }] = await sql<{ code: string }>(`SELECT code FROM invites WHERE role = 'member' ORDER BY created_at LIMIT 1`);
  const page = await as("admin");
  await step(1, () => openSwitches(page));
  const signUps = switches(page).getByRole("switch", { name: "Sign-ups with invite codes" });
  await step(2, () => signUps.click());
  await expect(page.getByText("Sign-ups are paused — invite codes can't be used right now.").first()).toBeVisible();
  await expect(switches(page).getByText("Paused", { exact: true })).toBeVisible();
  await expect(switches(page).getByText(/^Changed .* by Club Advisor$/)).toBeVisible();
  await shot(page, "sign-ups", { focus: switches(page), pad: 16, marks: { 2: signUps } });
  const visitor = await as(null);
  await visitor.goto(`/signup?code=${code}`);
  await expect(visitor.getByText("Sign-ups are paused").first()).toBeVisible();
  await expect(visitor.getByRole("textbox", { name: "Username" })).toHaveCount(0);
  await openInConsole(page, "Invites");
  await expect(page.getByRole("button", { name: "Create invite" })).toBeDisabled();
  await expect(page.getByText(code.replace(/\w{4}$/, "••••"))).toBeVisible();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("region", { name: "Needs your attention" }).getByText("Sign-ups are paused")).toBeVisible();
  await openSwitches(page);
  await step(3, () => signUps.click());
  await expect(page.getByText("Sign-ups are open — invite codes work again.").first()).toBeVisible();
  await expect(switches(page).getByText("Open", { exact: true })).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole("textbox", { name: "Username" })).toBeVisible();
});

const FAST = "Which speech should we watch together next week?";
const PHONE = "Who can bring the poster paper on Tuesday?";
const WAITED = "Could we practice outside when it gets warm?";
const INSULT = "My speech went wrong yesterday";

async function post(page: Page, title: string, text: string) {
  await page.goto("/forum/new");
  await page.getByRole("radiogroup", { name: "Category" }).getByRole("radio", { name: /^Speech Practice/ }).click();
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("textbox", { name: "Your post" }).fill(text);
  await page.getByRole("button", { name: "Post discussion" }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

async function removePosts(sql: Sql) {
  await sql("DELETE FROM forum_threads WHERE title = ANY($1)", [[FAST, PHONE, WAITED, INSULT]]);
  await sql("DELETE FROM notifications WHERE title LIKE ANY($1) OR body LIKE ANY($1)", [[FAST, PHONE, WAITED, INSULT].map((title) => `%${title}%`)]);
  await sql("DELETE FROM rate_limits WHERE key LIKE '%forum%'");
}

walk("pre-moderation", async ({ as, step, sql }) => {
  await removePosts(sql);
  const maya = await as("member_demo");
  await post(maya, WAITED, "The courtyard is quiet after school, and we would learn to speak up.");
  await expect(maya.getByText("Awaiting approval")).toBeVisible();
  const page = await as("admin");
  await step(1, () => openSwitches(page));
  const control = switches(page).getByRole("switch", { name: "Pre-moderation" });
  await step(2, () => control.click());
  await expect(page.getByText("Pre-moderation is off — clean posts go live right away.").first()).toBeVisible();
  await step(3, () => expect(switches(page).getByText("Off — clean posts go live")).toBeVisible());
  await post(maya, FAST, "I'd like one where the speaker pauses a lot. Do you know one?");
  await expect(maya.getByText("Awaiting approval")).toHaveCount(0);
  const ava = await as("alumni_demo");
  await ava.goto(new URL(maya.url()).pathname);
  await expect(ava.getByRole("heading", { name: FAST, level: 1 })).toBeVisible();
  // The notes: the automatic check still works, and what waited keeps waiting.
  await post(maya, PHONE, "I have markers. If you have paper, text me at 425-555-0134.");
  await expect(maya.getByText("Awaiting approval")).toBeVisible();
  await post(maya, INSULT, "And the idiots in the last row laughed at me.");
  await expect(maya.getByText("Awaiting approval")).toHaveCount(0);
  await openInConsole(page, "Moderation");
  await expect(page.getByText(WAITED)).toBeVisible();
  await expect(page.getByText(PHONE)).toBeVisible();
  await expect(page.getByText(FAST)).toHaveCount(0);
  await openSwitches(page);
  await control.click();
  await expect(switches(page).getByText("On — posts wait for approval")).toBeVisible();
  await removePosts(sql);
});

const PLAYERS = `(SELECT id FROM "user" WHERE username IN ('member_demo', 'alumni_demo', 'leader_demo'))`;

walk("leaderboards", async ({ as, step, shot, sql }) => {
  await sql("DELETE FROM live_sessions");
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id IN ${PLAYERS}`);
  // A live quiz with one question, and three players who agreed to be on the podium.
  const host = await as("admin");
  await host.goto("/live/host");
  await host.waitForLoadState("networkidle");
  await host.getByRole("combobox", { name: "Choose a published quiz" }).selectOption({ label: "Public Speaking Skills · 12 questions" });
  await host.getByRole("button", { name: "Create a lobby" }).click();
  const pin = (await host.getByLabel(/^Room PIN/).innerText()).trim();
  await sql(`UPDATE live_sessions SET snapshot = jsonb_set(snapshot, '{questions}', jsonb_path_query_array(snapshot, '$.questions[0 to 0]')) WHERE pin = $1`, [pin]);
  const maya = await as("member_demo");
  const players = [maya, await as("alumni_demo"), await as("leader_demo")];
  for (const player of players) {
    await player.goto("/hub/settings");
    await player.waitForLoadState("networkidle");
    const agree = player.getByRole("switch", { name: "Show me on club leaderboards" });
    await expect(agree).not.toBeChecked();
    await agree.click();
    await expect(agree).toBeChecked();
    await player.goto("/live");
    await player.waitForLoadState("networkidle");
    await player.getByRole("textbox", { name: "Room PIN" }).fill(pin);
    await player.getByRole("button", { name: "Join the quiz" }).click();
    await expect(player.getByRole("heading", { name: "You're in. Find your thinking space." })).toBeVisible();
  }
  await host.getByRole("button", { name: "Start quiz" }).click();
  for (const player of players) {
    await player.getByRole("radio", { name: /Start with a question, a short story or a surprising fact/ }).check();
    await player.getByRole("button", { name: "Lock in answer" }).click();
    await expect(player.getByText("Your answer is locked in.")).toBeVisible();
  }
  await host.getByRole("button", { name: "Reveal answer" }).click();
  await host.getByRole("button", { name: "Finish & show results" }).click();
  const podium = maya.getByRole("region", { name: "The opt-in podium" });
  await expect(podium.getByText("Ava T.")).toBeVisible();
  await shot(maya, "podium", { focus: podium, pad: 20, height: 1300 });

  const page = await as("admin");
  await step(1, () => openSwitches(page));
  const control = switches(page).getByRole("switch", { name: "Leaderboards" });
  await expect(switches(page).getByText("On for members who opt in")).toBeVisible();
  await step(2, () => control.click());
  await expect(page.getByText("Leaderboards are hidden for everyone.").first()).toBeVisible();
  await step(3, () => expect(switches(page).getByText("Hidden for everyone", { exact: true })).toBeVisible());
  await maya.reload();
  await expect(podium.getByText("Progress stays private")).toBeVisible();
  await expect(podium.getByText("Ava T.")).toHaveCount(0);
  await expect(maya.getByRole("region", { name: "Your private progress" }).getByText("1 / 1")).toBeVisible();
  await control.click();
  await expect(switches(page).getByText("On for members who opt in")).toBeVisible();
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id IN ${PLAYERS}`);
  await sql("DELETE FROM live_sessions");
});
