import { randomUUID } from "node:crypto";
import { expect, walk, type Page, type Sql } from "./walk";

/** An adult with an account of their own, so that no walk touches the advisor's. It starts with the password of the demo accounts. */
async function adult(sql: Sql, role: "admin" | "guest") {
  await sql(`DELETE FROM "user" WHERE username = 'dana_r'`);
  await sql(
    `WITH new_user AS (
       INSERT INTO "user" (id, name, email, username, display_username, role, age_band, avatar)
       VALUES (gen_random_uuid()::text, 'Dana R.', 'dana_r@guide.invalid', 'dana_r', 'dana_r', $1, 'adult', '{"emoji": "owl", "color": "leaf"}') RETURNING id
     )
     INSERT INTO account (id, account_id, provider_id, user_id, password)
     SELECT gen_random_uuid()::text, new_user.id, 'credential', new_user.id, (SELECT a.password FROM account a JOIN "user" u ON u.id = a.user_id WHERE u.username = 'member_demo') FROM new_user`,
    [role],
  );
}

async function signIn(page: Page, password = process.env.SEED_DEMO_PASSWORD!) {
  await page.getByRole("textbox", { name: "Username" }).fill("dana_r");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const menu = (page: Page) => page.getByRole("navigation", { name: "Admin console" });

walk("sign-in", async ({ as, step, shot, sql }) => {
  await adult(sql, "admin");
  const page = await as(null);
  await page.goto("/");
  await step(1, () => page.getByRole("banner").getByRole("link", { name: "Member sign in" }).click());
  await step(2, () => signIn(page));
  await step(3, async () => {
    await expect(page).toHaveURL(/\/hub$/);
    await expect(page.getByRole("link", { name: "My Hub", exact: true }).first()).toBeVisible();
    const consoleLink = page.getByRole("link", { name: "Admin console" });
    await consoleLink.scrollIntoViewIfNeeded();
    await shot(page, "hub", { marks: { 3: [consoleLink, "right"] } });
    await consoleLink.click();
  });
  await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Dana R\.$/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  // The notes about the name and about signing out.
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  const name = page.getByRole("textbox", { name: "Display name" });
  await expect(name).toHaveValue("Dana R.");
  await name.fill("Ms. Reed");
  // Without "Save profile", the new name would be gone, so leaving asks first.
  await page.getByRole("link", { name: "My Hub", exact: true }).first().click();
  await page.getByRole("alertdialog", { name: "Leave without saving?" }).getByRole("button", { name: "Keep editing" }).click();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Your profile is saved.").first()).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Ms\. Reed/ })).toBeVisible();
  await page.goto("/hub");
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Member sign in" })).toBeVisible();
  // On a phone, both are in the menu.
  const phone = await as(null, { phone: true });
  await phone.goto("/");
  await phone.getByRole("button", { name: "Open menu" }).click();
  await phone.getByRole("dialog").getByRole("link", { name: "Member sign in" }).click();
  await signIn(phone);
  await expect(phone).toHaveURL(/\/hub$/);
  await phone.getByRole("banner").getByRole("button", { name: "Toggle Sidebar" }).click();
  await phone.getByRole("dialog").getByRole("link", { name: "Admin console" }).click();
  await expect(phone.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  await sql(`DELETE FROM "user" WHERE username = 'dana_r'`);
});

walk("password", async ({ as, step, sql }) => {
  await adult(sql, "admin");
  const other = await as(null);
  await other.goto("/login");
  await signIn(other);
  await expect(other).toHaveURL(/\/hub$/);
  const page = await as(null);
  await page.goto("/login");
  await signIn(page);
  await expect(page).toHaveURL(/\/hub$/);
  await step(1, async () => {
    await page.getByRole("button", { name: /^Account menu for/ }).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
  });
  await step(2, () => page.getByRole("region", { name: "Password" }).getByRole("link", { name: "Change password" }).click());
  const own = randomUUID();
  const current = page.getByLabel("Current password", { exact: true });
  await step(3, async () => {
    await current.fill(process.env.SEED_DEMO_PASSWORD!);
    await page.getByLabel("New password", { exact: true }).fill(own);
    await page.getByLabel("Type it again", { exact: true }).fill(own);
  });
  const save = page.getByRole("button", { name: "Save new password" });
  await step(4, () => save.click());
  await expect(page.getByText("Your password was updated")).toBeVisible();
  await expect(page.getByRole("heading", { name: /, Dana R\.$/ })).toBeVisible();
  await expect(page).toHaveURL(/\/hub$/);
  // Signed out everywhere else, where only the new password works.
  await other.goto("/hub");
  await expect(other).toHaveURL(/\/login/);
  await signIn(other);
  await expect(other.getByText("That username and password don't match. Check for typos and try again.")).toBeVisible();
  await signIn(other, own);
  await expect(other).toHaveURL(/\/hub$/);
  await sql(`DELETE FROM "user" WHERE username = 'dana_r'`);
});

walk("settings", async ({ as, step, shot, sql }) => {
  await sql(`UPDATE site_settings SET value = 'true' WHERE key IN ('registrationOpen', 'premoderation', 'leaderboardsEnabled')`);
  const page = await as("admin");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Admin console" }).click();
    await menu(page).getByRole("link", { name: "Settings", exact: true }).click();
  });
  const switches = page.getByRole("region", { name: "Club switches" });
  const signUps = switches.getByRole("switch", { name: "Sign-ups with invite codes" });
  const moderation = switches.getByRole("switch", { name: "Pre-moderation" });
  const boards = switches.getByRole("switch", { name: "Leaderboards" });
  await step(2, async () => {
    await switches.scrollIntoViewIfNeeded();
    await expect(switches.getByText("Open", { exact: true })).toBeVisible();
    await expect(signUps).toBeChecked();
  });
  await step(3, async () => {
    await expect(switches.getByText("On — posts wait for approval")).toBeVisible();
    await expect(moderation).toBeChecked();
  });
  await step(4, async () => {
    await expect(switches.getByText("On for members who opt in")).toBeVisible();
    await expect(boards).toBeChecked();
  });
  await shot(page, "settings", { focus: switches, pad: 16, marks: { 2: [signUps, "left"], 3: [moderation, "left"], 4: [boards, "left"] } });
});

walk("leaders", async ({ as, step, sql }) => {
  await sql(`DELETE FROM invites WHERE role = 'leader'`);
  const page = await as("admin");
  await page.goto("/admin");
  await step(1, () => menu(page).getByRole("link", { name: "Invites", exact: true }).click());
  const form = page.getByRole("region", { name: "Create an invite" });
  await step(2, async () => {
    await expect(form.getByText("Who is it for?")).toBeVisible();
    await form.getByRole("radio", { name: /^Student Leader/ }).check();
  });
  await step(3, async () => {
    await form.getByRole("button", { name: "1", exact: true }).click();
    await form.getByRole("button", { name: "Create invite" }).click();
  });
  await expect(form.getByText(/^Student Leader invite · single use/)).toBeVisible();
  await step(4, async () => {
    await expect(form.getByRole("button", { name: "Copy link" })).toBeVisible();
    await form.getByRole("link", { name: "Print invite card" }).click();
    await expect(page.getByRole("article", { name: "Invite card" })).toContainText("Leader invite");
    await page.evaluate(() => {
      window.print = () => void (document.body.dataset.printed = "yes");
    });
    await page.getByRole("button", { name: "Print card" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  });
  await sql(`DELETE FROM invites WHERE role = 'leader'`);
});

walk("visitor", async ({ as, step, shot }) => {
  const page = await as(null);
  await step(1, async () => {
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Member sign in" })).toBeVisible();
  });
  const main = page.getByRole("navigation", { name: "Main" });
  const link = (name: string) => main.getByRole("link", { name, exact: true });
  await shot(page, "visitor", { marks: { 2: main } });
  await step(2, async () => {
    for (const [name, heading] of [["Courses", "Learn to write, speak, and take part"], ["Events", /./], ["Schedule", /./], ["News", /./]] as const) {
      await link(name).click();
      await expect(page).toHaveURL(new RegExp(`/${name.toLowerCase()}$`));
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
  });
  await step(3, async () => {
    await link("Guide").click();
    await page.getByRole("link", { name: "Visitors and families" }).first().click();
  });
  await expect(page.getByRole("heading", { name: "Visitors and families", level: 1 })).toBeVisible();
});

walk("second-adult", async ({ as, step, sql }) => {
  const page = await as("admin");
  await page.goto("/admin");
  await step(1, async () => {
    await menu(page).getByRole("link", { name: "Invites", exact: true }).click();
    const form = page.getByRole("region", { name: "Create an invite" });
    await form.getByRole("radio", { name: "Guest (parent or speaker)" }).check();
    await form.getByRole("button", { name: "Create invite" }).click();
    await expect(form.getByText(/^Guest invite · single use/)).toBeVisible();
  });
  // The colleague signs up with it (advisor-people proves that part).
  await adult(sql, "guest");
  await step(2, async () => {
    await menu(page).getByRole("link", { name: "Members", exact: true }).click();
    await page.getByRole("searchbox", { name: /name or username/ }).fill("Dana");
    await expect(page.getByText("Showing 1 member that matches.")).toBeVisible();
  });
  await step(3, async () => {
    await page.getByRole("button", { name: "Actions for Dana R." }).click();
    await page.getByRole("menuitem", { name: "Change role…" }).click();
  });
  await step(4, async () => {
    const dialog = page.getByRole("dialog", { name: "Change Dana R.'s role" });
    await dialog.getByRole("radio", { name: /^Advisor \/ Admin/ }).check();
    await dialog.getByRole("button", { name: "Save role" }).click();
  });
  await expect(page.getByText("Dana R. is now Advisor / Admin.").first()).toBeVisible();
  const dana = await as(null);
  await dana.goto("/login");
  await signIn(dana);
  await expect(dana).toHaveURL(/\/hub$/);
  await dana.goto("/admin/users?q=admin");
  await dana.getByRole("button", { name: "Actions for Club Advisor" }).click();
  await expect(dana.getByRole("menuitem", { name: "Reset password…" })).toBeVisible();
  await sql(`DELETE FROM "user" WHERE username = 'dana_r'`);
  await sql(`DELETE FROM invites WHERE role = 'guest' AND note IS NULL`);
});
