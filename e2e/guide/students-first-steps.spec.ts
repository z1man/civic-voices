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

walk("screen", async ({ as, step, shot, sql }) => {
  await calmWeek(sql);
  const page = await as("member_demo");
  await page.goto("/learn");
  const menu = page.getByRole("navigation", { name: "Members area" });
  const bar = page.getByRole("banner");
  const hub = menu.getByRole("link", { name: "My Hub", exact: true });
  await step(1, async () => {
    for (const group of ["Home", "Learn", "Community", "Club"]) await expect(menu.getByText(group, { exact: true })).toBeVisible();
    await hub.click();
    await expect(page.getByRole("heading", { name: /, Maya$/ })).toBeVisible();
  });
  const search = bar.getByRole("button", { name: "Search" });
  const account = bar.getByRole("button", { name: "Account menu for Maya R." });
  await expect(page.getByRole("region", { name: "Your classes" })).toBeVisible();
  await shot(page, "screen", { height: 975, marks: { 1: [hub, "right"], 2: search, 3: [bar.getByRole("button", { name: /^Level \d/ }), "below"], 4: [account, "right"] } });
  await step(2, async () => {
    await search.click();
    await expect(page.getByRole("dialog", { name: "Search Civic Voices" })).toBeVisible();
    await page.keyboard.press("Escape");
  });
  await step(3, async () => {
    await bar.getByRole("button", { name: /^Level \d/ }).click();
    await expect(page.getByRole("dialog").getByText(/XP earned so far/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bar.getByText("Feedback", { exact: true })).toBeVisible();
    await bar.getByRole("button", { name: /^Notifications/ }).click();
    await expect(page.getByRole("menu").getByText("Notifications", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  });
  await step(4, async () => {
    await account.click();
    for (const item of ["My profile", "Settings", "Help", "Sign out"]) await expect(page.getByRole("menuitem", { name: item, exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  });
  // The notes: what is missing while a parent's permission is, and the button that makes the menu narrow and wide again.
  const ben = await as("waiting_demo");
  await ben.goto("/hub");
  await expect(ben.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Resources" })).toBeVisible();
  await expect(ben.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: /^(Blog Studio|Feedback)$/ })).toHaveCount(0);
  await expect(ben.getByRole("banner").getByText("Feedback", { exact: true })).toHaveCount(0);
  await bar.getByRole("button", { name: "Toggle Sidebar" }).click();
  await expect(menu.getByText("Learn", { exact: true })).toHaveCSS("opacity", "0");
  await bar.getByRole("button", { name: "Toggle Sidebar" }).click();
  await expect(menu.getByText("Learn", { exact: true })).toHaveCSS("opacity", "1");
});

walk("profile", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'hub:profile:%'`);
  const asBefore = () => sql(`UPDATE "user" SET name = 'Maya R.', avatar = '{"color": "sky", "emoji": "otter"}' WHERE username = 'member_demo'`);
  await asBefore();
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("banner").getByRole("button", { name: "Account menu for Maya R." }).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
  });
  const profile = page.getByRole("region", { name: "Profile", exact: true });
  await step(2, async () => {
    await profile.getByRole("textbox", { name: "Display name" }).fill("Maya R.");
  });
  const avatar = profile.getByRole("group", { name: "Avatar" });
  await step(3, async () => {
    await avatar.getByRole("radio", { name: "Sun", exact: true }).click();
    await avatar.getByRole("radio", { name: "Koala", exact: true }).click();
    await expect(avatar.getByText("Koala on sun")).toBeVisible();
  });
  const save = profile.getByRole("button", { name: "Save profile" });
  await expect(profile.getByText("You have unsaved changes.")).toBeVisible();
  await page.mouse.move(0, 0);
  await shot(page, "avatar", { focus: [avatar, save], height: 1400, marks: { 3: avatar.getByRole("radio", { name: "Koala", exact: true }), 4: [save, "above"] } });
  await step(4, () => save.click());
  await expect(page.getByText("Your profile is saved.").first()).toBeVisible();
  // The notes: what the others see, and what only the advisor changes.
  await page.getByRole("link", { name: "View my profile" }).click();
  await expect(page.getByText(/^This is how members see your profile/)).toBeVisible();
  await expect(page.getByText("@member_demo").first()).toBeVisible();
  await asBefore();
});

walk("search", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await expect(page.getByRole("heading", { name: /, Maya$/ })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Search Civic Voices" });
  const input = dialog.getByRole("combobox");
  await step(1, async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("banner").getByRole("button", { name: "Search" }).click();
    await expect(dialog).toBeVisible();
  });
  await step(2, async () => {
    await input.fill("speech");
    await expect(dialog.getByText("Library resources")).toBeVisible();
  });
  const result = dialog.getByRole("option", { name: /Practice Smart with a Timer/ });
  await shot(page, "search", { focus: dialog, pad: 40, marks: { 2: input.locator(".."), 3: result } });
  await step(3, async () => {
    for (let i = 0; i < 20 && (await result.getAttribute("aria-selected")) !== "true"; i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Practice Smart with a Timer", level: 1 })).toBeVisible();
  });
  await step(4, async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await input.fill("speech");
    await dialog.getByRole("option", { name: /^See all results/ }).click();
    await expect(page).toHaveURL(/\/search\?q=speech/);
    await expect(page.getByRole("link", { name: /^Lessons/ }).first()).toBeVisible();
  });
  // The note: typing what you want to do works, too.
  await page.keyboard.press("ControlOrMeta+k");
  await input.fill("ask a");
  await dialog.getByRole("option", { name: "Ask a question", exact: true }).first().click();
  await expect(page).toHaveURL(/\/qa\/ask/);
});

walk("phone", async ({ as, step, shot }) => {
  const visitor = await as(null, { phone: true });
  await step(1, async () => {
    await visitor.goto("/login");
    await expect(visitor.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });
  const page = await as("member_demo", { phone: true });
  await page.goto("/hub");
  const bar = page.getByRole("banner");
  const menu = page.getByRole("dialog");
  await step(2, async () => {
    await bar.getByRole("button", { name: "Toggle Sidebar" }).click();
    const calendar = menu.getByRole("link", { name: "Calendar", exact: true });
    await expect(calendar).toBeVisible();
    await shot(page, "phone", { marks: { 2: [calendar, "right"] } });
    await calendar.click();
    await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
    await expect(menu).toHaveCount(0);
  });
  await step(3, async () => {
    const places = [];
    for (const name of [/^Search$/, /^Level \d/, /^Send feedback$/, /^Notifications/, /^Account menu/]) places.push((await bar.getByRole("button", { name }).boundingBox())!.x);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
  // The menus of Safari ("Share", "Add to Home Screen", "Add") and Chrome aren't part of the site. These are the name, the icon
  // and the start page they use.
  await step(4, async () => {
    const icon = await page.locator("link[rel=apple-touch-icon]").first().getAttribute("href");
    expect((await page.request.get(icon!)).ok()).toBe(true);
  });
  await step(5, async () => {
    const address = await page.locator("link[rel=manifest]").getAttribute("href");
    const app = await (await page.request.get(address!)).json();
    expect(app).toMatchObject({ name: "Civic Voices", start_url: "/hub", display: "standalone" });
    for (const icon of app.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  });
});

walk("help", async ({ as, step }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "How to use this page" }).click();
    await expect(page).toHaveURL(/\/guide\/students\/hub$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
  await page.goto("/hub");
  await step(2, async () => {
    await page.getByRole("banner").getByRole("button", { name: "Account menu for Maya R." }).click();
    await page.getByRole("menuitem", { name: "Help", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Help", level: 1 })).toBeVisible();
  });
  await step(3, async () => {
    await page.getByPlaceholder("What do you want to do?").fill("volunteer hours");
    await expect(page.getByRole("button", { name: "How do I log volunteer hours?" })).toBeVisible();
    await expect(page.getByText("1 answer found")).toBeVisible();
  });
  await step(4, async () => {
    const more = page.getByRole("complementary", { name: "Still stuck?" });
    await expect(more.getByRole("link", { name: /^Send feedback/ })).toBeVisible();
    await more.getByRole("link", { name: /^Ask in Q&A/ }).click();
    await expect(page).toHaveURL(/\/qa\/ask/);
  });
});
