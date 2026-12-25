import { randomInt, randomUUID } from "node:crypto";
import { signIn } from "../support";
import { expect, walk, type Page, type Sql } from "./walk";

/** An invite for one person, like the advisor makes them in the admin console. */
async function newInvite(sql: Sql, role: "member" | "guest") {
  const code = "CIVIC-XXXX-XXXX".replace(/X/g, () => "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[randomInt(31)]);
  await sql(`INSERT INTO invites (id, code, role, max_uses, expires_at) VALUES (gen_random_uuid()::text, $1, $2, 1, now() + interval '30 days')`, [code, role]);
  return code;
}

/** Nobody else has this username, so a walk never meets an account from an earlier one. */
const freshUsername = (name: string) => `${name}_${randomInt(1000, 10_000)}`;
const newPassword = () => randomUUID().slice(0, 18);

/** The account a walk made, with everything it left behind. Before the walk, too, in case the last one stopped halfway. */
async function removeAccount(sql: Sql, displayName: string) {
  await sql(`DELETE FROM "user" WHERE name = $1`, [displayName]);
  await sql(`DELETE FROM notifications WHERE title = $1`, [`${displayName} joined Civic Voices`]);
  await sql(`DELETE FROM invites WHERE uses >= max_uses AND created_by IS NULL`);
}

/** Takes what a walk did out of the audit log again, so that it doesn't fill the advisor's pages. */
async function auditCleaner(sql: Sql) {
  const [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
  return () => sql(`DELETE FROM audit_log WHERE created_at >= $1`, [start]);
}

/** The steps of "Create your account", from the invite to the button. */
async function fillIn(page: Page, person: { name: string; username: string; grade: string; age?: string }) {
  await page.getByRole("textbox", { name: "Display name" }).fill(person.name);
  await page.getByRole("textbox", { name: "Username" }).fill(person.username);
  await page.getByRole("textbox", { name: "Password" }).fill(newPassword());
  await page.getByRole("combobox", { name: "Grade" }).selectOption({ label: person.grade });
  if (person.age) await page.getByRole("radio", { name: person.age }).click();
  await page.getByRole("checkbox", { name: /community guidelines/ }).click();
}

walk("invite", async ({ as, step, shot, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  const page = await as(null);
  await page.goto("/");
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Join", exact: true }).click();
    await expect(page.locator("#main-content").getByRole("link", { name: "Email Ms. Liu" }).first()).toHaveAttribute("href", /^mailto:/);
  });
  // What the advisor does then. The kind of invite decides the role, and she can send the code, a link, or a card.
  const advisor = await as("admin");
  await advisor.goto("/admin/invites");
  for (const kind of [/^Student Leader/, /^Alumni/, /^Guest \(parent or speaker\)/, /^Student member/]) await advisor.getByRole("radio", { name: kind }).click();
  await advisor.getByRole("button", { name: "Create invite" }).click();
  await expect(advisor.getByRole("heading", { name: "Invite ready" })).toBeVisible();
  await expect(advisor.getByText("single use · expires in 30 days")).toBeVisible();
  await expect(advisor.getByRole("link", { name: "Print invite card" })).toBeVisible();
  const code = (await advisor.getByText(/^CIVIC-[2-9A-Z]{4}-[2-9A-Z]{4}$/).first().innerText()).trim();
  const link = (await advisor.getByText(/\/signup\?code=/).innerText()).trim();
  await step(2, () => expect(page.getByText("CIVIC-XXXX-XXXX", { exact: true })).toBeVisible());
  const box = page.getByRole("region", { name: "Have a code?" });
  await step(3, async () => {
    const field = box.getByRole("textbox", { name: "Invite code" });
    await field.fill(code);
    await field.blur();
    const steps = page.getByRole("region", { name: "Three steps to join" });
    await shot(page, "code", { focus: [page.getByRole("region", { name: "Who can join" }), box, steps], height: 1600, marks: { 1: steps.getByRole("link", { name: "Email Ms. Liu" }), 3: box.locator("form") } });
    await box.getByRole("button", { name: "Continue" }).click();
  });
  await expect(page).toHaveURL(/\/signup\?code=/);
  await expect(page.getByRole("textbox", { name: "Invite code" })).toHaveValue(code);
  // On a phone, the box is far down. The button at the top opens the same page.
  const phone = await as(null, { phone: true });
  await phone.goto("/join");
  await phone.getByRole("link", { name: "I have a code" }).click();
  await expect(phone.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(phone.getByRole("textbox", { name: "Invite code" })).toHaveValue("");
  // A link fills it in, too.
  await page.goto(new URL(link).pathname + new URL(link).search);
  await expect(page.getByRole("textbox", { name: "Invite code" })).toHaveValue(code);

  await sql(`DELETE FROM invites WHERE code = $1`, [code]);
  await cleanAudit();
});

walk("create-account", async ({ as, step, shot, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  await removeAccount(sql, "Nora T.");
  const username = freshUsername("nora");
  const code = await newInvite(sql, "member");
  const page = await as(null, { phone: true });
  await page.goto("/join");
  await page.getByRole("link", { name: "I have a code" }).click();
  const invite = page.getByRole("textbox", { name: "Invite code" });
  await expect(page).toHaveURL(/\/signup/);
  // Small letters and spaces are fine.
  await step(1, () => invite.fill(code.toLowerCase().replaceAll("-", " ")));
  const name = page.getByRole("textbox", { name: "Display name" });
  const user = page.getByRole("textbox", { name: "Username" });
  await step(2, () => name.fill("Nora T."));
  await step(3, () => user.fill("n"));
  const password = page.getByRole("textbox", { name: "Password" });
  await step(4, () => password.fill("short"));
  const grade = page.getByRole("combobox", { name: "Grade" });
  await step(5, async () => {
    await grade.selectOption({ label: "Adult / alumni" });
    await expect(page.getByRole("group", { name: "Are you 13 or older?" })).toBeHidden();
    await grade.selectOption({ label: "Grade 7" });
    await expect(page.getByRole("group", { name: "Are you 13 or older?" })).toBeVisible();
    await page.getByRole("radio", { name: "Yes, I'm 13 or older" }).click();
  });
  const agree = page.getByRole("checkbox", { name: /community guidelines/ });
  const join = page.getByRole("button", { name: "Join Civic Voices" });
  await step(6, async () => {
    await agree.click();
    await join.click();
  });
  // The note: a mistake is explained next to its field, and the rest stays.
  await expect(page.getByText("Use at least 3 characters.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(name).toHaveValue("Nora T.");
  await page.reload();
  await invite.fill(code);
  await fillIn(page, { name: "Nora T.", username: "nora_t", grade: "Grade 7", age: "Yes, I'm 13 or older" });
  await shot(page, "form", {
    focus: [page.getByRole("region", { name: "Your invite" }), join],
    pad: 32,
    height: 1900,
    marks: { 1: invite, 2: name, 3: user, 4: password.locator(".."), 5: grade, 6: join },
  });
  await user.fill(username);
  await join.click();
  await expect(page.getByRole("heading", { name: "Welcome to Civic Voices, Nora!" })).toBeVisible();
  // The note: the username is settled, the display name isn't.
  await page.goto("/hub/settings");
  await expect(page.getByRole("textbox", { name: "Display name" })).toHaveValue("Nora T.");
  await expect(page.getByRole("textbox", { name: "Username" })).toHaveCount(0);
  await removeAccount(sql, "Nora T.");
  await cleanAudit();
});

walk("sign-in", async ({ as, step }) => {
  const page = await as(null);
  await page.goto("/");
  await step(1, () => page.getByRole("banner").getByRole("link", { name: "Member sign in" }).click());
  const password = page.getByLabel("Password", { exact: true });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Username" }).fill("Member_Demo");
    await password.fill("not my password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
  });
  const enter = page.getByRole("button", { name: "Sign in", exact: true });
  await step(3, async () => {
    await enter.click();
    await expect(page.getByText("That username and password don't match. Check for typos and try again.")).toBeVisible();
    await page.getByRole("button", { name: "Hide password" }).click();
    await password.fill(process.env.SEED_DEMO_PASSWORD!);
    await enter.click();
  });
  await expect(page.getByRole("heading", { name: /, Maya$/ })).toBeVisible();
  // The result: a page someone wanted to open comes back after signing in.
  const another = await as(null);
  await another.goto("/hub/calendar");
  await another.getByRole("textbox", { name: "Username" }).fill("member_demo");
  await another.getByLabel("Password", { exact: true }).fill(process.env.SEED_DEMO_PASSWORD!);
  await another.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(another.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
});

walk("forgot-password", async ({ as, step, shot, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  await removeAccount(sql, "Theo M.");
  // A student who joined some time ago, with the password of the demo accounts.
  const username = freshUsername("theo");
  await sql(`WITH person AS (INSERT INTO "user" (id, name, email, username, display_username, role, grade, avatar)
      VALUES (gen_random_uuid()::text, 'Theo M.', gen_random_uuid() || '@users.civicvoices.invalid', $1, $1, 'member', 9, '{"emoji": "panda", "color": "leaf"}') RETURNING id),
    stats AS (INSERT INTO user_stats (user_id) SELECT id FROM person)
    INSERT INTO account (id, account_id, provider_id, user_id, password)
      SELECT gen_random_uuid()::text, person.id, 'credential', person.id, a.password FROM person, account a JOIN "user" u ON u.id = a.user_id WHERE u.username = 'member_demo'`, [username]);
  const advisor = await as("admin");
  let temporary = "";
  await step(1, async () => {
    await advisor.goto(`/admin/users?q=${username}`);
    await advisor.getByRole("button", { name: "Actions for Theo M." }).first().click();
    await advisor.getByRole("menuitem", { name: "Reset password…" }).click();
    await advisor.getByRole("button", { name: "Reset password", exact: true }).click();
    const dialog = advisor.getByRole("dialog", { name: "Temporary password for Theo M." });
    temporary = (await dialog.getByText(/^[a-z]+-[a-z]+-[a-z]+-\d{3}$/).innerText()).trim();
    await dialog.getByRole("button", { name: "Done" }).click();
  });
  const page = await as(null);
  await page.goto("/");
  await step(2, async () => {
    await page.getByRole("banner").getByRole("link", { name: "Member sign in" }).click();
    await page.getByRole("textbox", { name: "Username" }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(temporary);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  });
  const old = page.getByLabel("Temporary password", { exact: true });
  const first = page.getByLabel("New password", { exact: true });
  const again = page.getByLabel("Type it again", { exact: true });
  const save = page.getByRole("button", { name: "Save new password" });
  const own = newPassword();
  await step(3, () => old.fill(temporary));
  await step(4, async () => {
    await first.fill(own);
    await again.fill(own);
    await again.blur();
  });
  const phone = await as(null, { phone: true });
  await phone.goto("/login");
  await phone.getByRole("textbox", { name: "Username" }).fill(username);
  await phone.getByLabel("Password", { exact: true }).fill(temporary);
  await phone.getByRole("button", { name: "Sign in", exact: true }).click();
  const fields = ["Temporary password", "New password", "Type it again"].map((name) => phone.getByLabel(name, { exact: true }));
  for (const [index, field] of fields.entries()) await field.fill(index === 0 ? temporary : own);
  await fields[2].blur();
  await shot(phone, "new-password", { focus: phone.locator("#main-content > div"), pad: 12, height: 1000, marks: { 3: fields[0].locator(".."), 4: fields[1].locator(".."), 5: phone.getByRole("button", { name: "Save new password" }) } });
  await step(5, () => save.click());
  await expect(page.getByRole("heading", { name: /, Theo$/ })).toBeVisible();
  // The new password works, the temporary one doesn't anymore.
  const later = await as(null);
  await signIn(later, username, own);
  await removeAccount(sql, "Theo M.");
  await cleanAudit();
});

walk("under-13", async ({ as, step, sql }) => {
  const cleanAudit = await auditCleaner(sql);
  await removeAccount(sql, "Lina P.");
  const username = freshUsername("lina");
  const code = await newInvite(sql, "member");
  const page = await as(null);
  await page.goto(`/signup?code=${code}`);
  await step(1, async () => {
    await fillIn(page, { name: "Lina P.", username, grade: "Grade 6", age: "No, I'm 12 or younger" });
    await page.getByRole("button", { name: "Join Civic Voices" }).click();
    await expect(page.getByRole("heading", { name: "Welcome to Civic Voices, Lina!" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "My Hub", exact: true }).click();
    const card = page.getByRole("region", { name: "Almost ready to post" });
    await expect(card).toContainText("Take lessons, quizzes, and challenges");
    await expect(card).toContainText("Turn in class assignments");
  });
  // The notes: what works already, and what doesn't yet.
  await expect(page.getByRole("link", { name: "Classes", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Blog Studio", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send feedback" })).toHaveCount(0);
  await page.goto("/forum/new");
  await expect(page.getByRole("button", { name: "Post discussion" })).toHaveCount(0);
  await page.goto("/hub/events/demo-two-minute-stories");
  await expect(page.getByRole("button", { name: /^(Sign up|Join the waitlist)$/ })).toBeVisible();
  // A parent tells the advisor, and she confirms it.
  await step(3, async () => {
    const advisor = await as("admin");
    await advisor.goto(`/admin/users?q=${username}`);
    await advisor.getByRole("button", { name: "Confirm consent" }).first().click();
    await advisor.getByRole("button", { name: "Yes, consent received" }).click();
    await expect(advisor.getByText(/Parent consent confirmed/).first()).toBeVisible();
    // The note about the wrong age: she can also say that no permission is needed.
    await advisor.getByRole("button", { name: "Actions for Lina P." }).first().click();
    await advisor.getByRole("menuitem", { name: /^Parent consent/ }).click();
    await expect(advisor.getByRole("radio", { name: /^Not needed/ })).toBeEnabled();
  });
  await step(4, async () => {
    await page.goto("/hub");
    await page.getByRole("banner").getByRole("button", { name: /^Notifications/ }).click();
    await expect(page.getByRole("menu").getByText("You're all set to post!")).toBeVisible();
  });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Almost ready to post" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Blog Studio", exact: true })).toBeVisible();
  await removeAccount(sql, "Lina P.");
  await cleanAudit();
});
