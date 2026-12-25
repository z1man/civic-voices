import { randomUUID } from "node:crypto";
import { expect, walk, type Page, type Sql } from "./walk";

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: "Members" | "Invites" | "Classes") {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: item, exact: true }).click();
  await expect(page.getByRole("heading", { name: item, level: 1 })).toBeVisible();
}

type Person = { username: string; name: string; role?: "member" | "leader"; grade: number; under13?: boolean; emoji: string; color: string };

/** An account of its own for a walk. It has the password of the demo accounts. */
async function person(sql: Sql, { username, name, role = "member", grade, under13 = false, emoji, color }: Person) {
  await sql(`DELETE FROM "user" WHERE username = $1`, [username]);
  await sql(
    `WITH new_user AS (
       INSERT INTO "user" (id, name, email, username, display_username, role, grade, age_band, consent_status, avatar, created_at)
       VALUES (gen_random_uuid()::text, $2, $1 || '@guide.invalid', $1, $1, $3, $4, $5, $6, jsonb_build_object('emoji', $7::text, 'color', $8::text), now() - interval '1 hour') RETURNING id
     )
     INSERT INTO account (id, account_id, provider_id, user_id, password)
     SELECT gen_random_uuid()::text, new_user.id, 'credential', new_user.id, (SELECT a.password FROM account a JOIN "user" u ON u.id = a.user_id WHERE u.username = 'member_demo') FROM new_user`,
    [username, name, role, grade, under13 ? "under13" : "teen", under13 ? "pending" : "not_required", emoji, color],
  );
}

async function signIn(page: Page, username: string, password = process.env.SEED_DEMO_PASSWORD!) {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Username" }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const dots = (page: Page, name: string) => page.getByRole("button", { name: `Actions for ${name}` });
const search = (page: Page) => page.getByRole("searchbox", { name: /name or username/ });

walk("invite", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM "user" WHERE username = 'nora_w'`);
  await sql(`DELETE FROM invites WHERE note = 'Seventh graders, January'`);
  const page = await as("admin");
  await step(1, () => openInConsole(page, "Invites"));
  const form = page.getByRole("region", { name: "Create an invite" });
  const student = form.getByRole("radio", { name: /^Student member/ });
  await step(2, async () => {
    await expect(form.getByText("Who is it for?")).toBeVisible();
    await student.check();
  });
  const people = form.getByRole("spinbutton", { name: "How many people can use it?" });
  await step(3, async () => {
    await form.getByRole("button", { name: "1", exact: true }).click();
    await expect(people).toHaveValue("1");
    await form.getByRole("button", { name: "5", exact: true }).click();
    await expect(people).toHaveValue("5");
  });
  const expires = form.getByRole("combobox", { name: "Expires after" });
  await step(4, async () => {
    await expires.selectOption({ label: "1 week" });
    await form.getByRole("textbox", { name: /^Private note/ }).fill("Seventh graders, January");
  });
  const create = form.getByRole("button", { name: "Create invite" });
  await form.getByRole("heading", { name: "Create an invite" }).click();
  await shot(page, "invite", { focus: form, pad: 16, height: 1000, marks: { 2: student, 3: people, 4: expires, 5: create } });
  await step(5, () => create.click());
  await expect(form.getByRole("heading", { name: "Invite ready" })).toBeVisible();
  const address = await form.getByText(/\/signup\?code=/).innerText();
  await step(6, async () => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await form.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Sign-up link copied.")).toBeVisible();
    await form.getByRole("link", { name: "Print invite card" }).click();
    await expect(page.getByRole("article", { name: "Invite card" })).toContainText("Scan the code with a camera");
    await page.evaluate(() => {
      window.print = () => void (document.body.dataset.printed = "yes");
    });
    await page.getByRole("button", { name: "Print card" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  });
  await page.getByRole("link", { name: "4 per page" }).click();
  await expect(page.getByRole("button", { name: "Print sheet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "8 per page" })).toBeVisible();

  // Someone joins with the link, and the advisor hears about it, under the bell.
  const nora = await as(null);
  const { pathname, search: query } = new URL(address);
  await nora.goto(pathname + query);
  await expect(nora.getByRole("textbox", { name: "Invite code" })).toHaveValue(/^CIVIC-/);
  await nora.getByRole("textbox", { name: "Display name" }).fill("Nora W.");
  await nora.getByRole("textbox", { name: "Username" }).fill("nora_w");
  await nora.getByLabel("Password", { exact: true }).fill(randomUUID());
  await nora.getByRole("combobox", { name: "Grade" }).selectOption({ label: "Grade 7" });
  await nora.getByRole("radio", { name: "Yes, I'm 13 or older" }).check();
  await nora.getByRole("checkbox").check();
  await nora.getByRole("button", { name: "Join Civic Voices" }).click();
  await expect(nora).toHaveURL(/\/hub/);
  await page.goto("/hub");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByRole("menu").getByText("Nora W. joined Civic Voices")).toBeVisible();
  await page.keyboard.press("Escape");

  // The notes: how often it was used, stopping it, and where it is then.
  await openInConsole(page, "Invites");
  const row = page.getByRole("region", { name: "Invite codes" }).getByRole("listitem").filter({ hasText: "Seventh graders, January" });
  await expect(row).toContainText("1 of 5 used");
  await row.getByRole("button", { name: "Revoke" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revoke invite" }).click();
  await expect(page.getByText("Invite revoked. Accounts already created with it stay active.")).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.getByRole("navigation", { name: "Which invites" }).getByRole("link", { name: /^All/ }).click();
  await expect(row).toBeVisible();
  await expect(form.getByRole("radio", { name: /Advisor/ })).toHaveCount(0);
  await expect(form.getByRole("radio", { name: /^Guest \(parent or speaker\).*reads, learns, and practices/ })).toBeVisible();
  await sql(`DELETE FROM "user" WHERE username = 'nora_w'`);
});

walk("permission", async ({ as, step, shot, sql }) => {
  await person(sql, { username: "theo_m", name: "Theo M.", grade: 6, under13: true, emoji: "panda", color: "sun" });
  const page = await as("admin");
  await step(1, () => openInConsole(page, "Members"));
  const waiting = page.getByRole("link", { name: /^Waiting for consent/ });
  await step(2, async () => {
    await waiting.click();
    await expect(waiting).toHaveAttribute("aria-current", "page");
  });
  const row = page.getByRole("row").filter({ hasText: "Theo M." });
  const confirm = row.getByRole("button", { name: "Confirm consent" });
  await shot(page, "permission", { focus: [waiting, page.getByRole("table")], pad: 32, marks: { 2: [waiting, "above"], 3: confirm } });
  await step(3, () => confirm.click());
  await step(4, () => page.getByRole("dialog", { name: "Confirm parent consent?" }).getByRole("button", { name: "Yes, consent received" }).click());
  await expect(page.getByText("Parent consent confirmed — Theo M. can post now.").first()).toBeVisible();
  const theo = await as(null);
  await signIn(theo, "theo_m");
  await expect(theo).toHaveURL(/\/hub/);
  await theo.goto("/hub/notifications");
  await expect(theo.getByText("You're all set to post!").first()).toBeVisible();
  await theo.goto("/forum/new");
  await expect(theo.getByRole("textbox", { name: "Your post" })).toBeVisible();

  await theo.getByRole("radio", { name: /^Civic Ideas/ }).click();
  await theo.getByRole("textbox", { name: "Title" }).fill("Which park should we clean up first?");
  await theo.getByRole("textbox", { name: "Your post" }).fill("I think the one behind the library needs it most.");
  await theo.getByRole("button", { name: "Post discussion" }).click();
  await expect(theo).toHaveURL(/\/forum\/t\//);
  await sql("UPDATE forum_threads SET status = 'published' WHERE title = 'Which park should we clean up first?'");

  // The notes: a parent who takes it back, and a birthday.
  const answer = async (choice: RegExp, message: RegExp) => {
    await openInConsole(page, "Members");
    await search(page).fill("Theo");
    await dots(page, "Theo M.").click();
    await page.getByRole("menuitem", { name: "Parent consent…" }).click();
    const dialog = page.getByRole("dialog", { name: "Parent consent" });
    await dialog.getByRole("radio", { name: choice }).check();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(message).first()).toBeVisible();
  };
  await answer(/^Waiting for parent/, /^Theo M\. is waiting for parent consent again/);
  await theo.goto("/forum/new");
  await expect(theo.getByRole("textbox", { name: "Your post" })).toHaveCount(0);
  const maya = await as("member_demo");
  await maya.goto("/forum");
  await expect(maya.getByRole("link", { name: "Which park should we clean up first?" }).first()).toBeVisible();
  await answer(/^Not needed/, /^Theo M\. doesn't need a parent's permission\./);
  await theo.goto("/forum/new");
  await expect(theo.getByRole("textbox", { name: "Your post" })).toBeVisible();
  await sql(`DELETE FROM "user" WHERE username = 'theo_m'`);
});

walk("password", async ({ as, step, shot, sql }) => {
  await person(sql, { username: "lena_f", name: "Lena F.", grade: 9, emoji: "rabbit-face", color: "sky" });
  // Without someone who waits for consent, because the yellow box about it would only distract here.
  const waiting = (status: "granted" | "pending") => sql(`UPDATE "user" SET consent_status = $1 WHERE username = 'waiting_demo'`, [status]);
  await waiting("granted");
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Members");
    await search(page).fill("Lena");
    await expect(page.getByText("Showing 1 member that matches.")).toBeVisible();
  });
  const menu = dots(page, "Lena F.");
  const reset = page.getByRole("menuitem", { name: "Reset password…" });
  await step(2, async () => {
    await menu.click();
    await shot(page, "password", { focus: [page.getByRole("link", { name: /^Everyone/ }), page.getByRole("table")], pad: 32, marks: { 1: search(page).locator("xpath=.."), 2: reset } });
    await waiting("pending");
    await reset.click();
  });
  let temporary = "";
  await step(3, async () => {
    await page.getByRole("dialog", { name: "Reset password?" }).getByRole("button", { name: "Reset password" }).click();
    const issued = page.getByRole("dialog", { name: "Temporary password for Lena F." });
    await expect(issued.getByText("Temporary password", { exact: true })).toBeVisible();
    temporary = (await issued.getByText(/^[a-z]+-[a-z]+-[a-z]+-\d{3}$/).innerText()).trim();
  });
  await step(4, async () => {
    const issued = page.getByRole("dialog", { name: "Temporary password for Lena F." });
    await expect(issued.getByRole("button", { name: "Copy password" })).toBeVisible();
    await issued.getByRole("button", { name: "Done" }).click();
    await expect(issued).toBeHidden();
  });
  const lena = await as(null);
  await signIn(lena, "lena_f");
  await expect(lena.getByText("That username and password don't match.", { exact: false })).toBeVisible();
  await signIn(lena, "lena_f", temporary);
  await expect(lena.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  const own = randomUUID();
  await lena.getByLabel("Temporary password", { exact: true }).fill(temporary);
  await lena.getByLabel("New password", { exact: true }).fill(own);
  await lena.getByLabel("Type it again", { exact: true }).fill(own);
  await lena.getByRole("button", { name: "Save new password" }).click();
  await expect(lena).toHaveURL(/\/hub/);
  await sql(`DELETE FROM "user" WHERE username = 'lena_f'`);
});

walk("role", async ({ as, step, shot, sql }) => {
  await person(sql, { username: "omar_h", name: "Omar H.", grade: 10, emoji: "penguin", color: "grape" });
  const page = await as("admin");
  await openInConsole(page, "Members");
  await step(1, async () => {
    await search(page).fill("Omar");
    await dots(page, "Omar H.").click();
    await page.getByRole("menuitem", { name: "Change role…" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Change Omar H.'s role" });
  const leader = dialog.getByRole("radio", { name: /^Student Leader/ });
  const save = dialog.getByRole("button", { name: "Save role" });
  await step(2, async () => {
    for (const role of ["Member", "Alumni", "Guest", "Advisor / Admin"]) await expect(dialog.getByRole("radio", { name: new RegExp(`^${role}`) })).toBeVisible();
    await leader.check();
  });
  await page.setViewportSize({ width: 767, height: 730 });
  await shot(page, "role", { marks: { 2: leader, 3: [save, "right"] } });
  await page.setViewportSize({ width: 1280, height: 800 });
  // Omar has the website open. His menu changes without a reload.
  const omar = await as(null);
  await signIn(omar, "omar_h");
  await expect(omar).toHaveURL(/\/hub/);
  const consoleLink = omar.getByRole("link", { name: "Admin console" });
  await expect(consoleLink).toHaveCount(0);
  await step(3, () => save.click());
  await expect(page.getByText("Omar H. is now Student Leader.").first()).toBeVisible();
  await omar.bringToFront();
  await expect(consoleLink).toBeVisible({ timeout: 65_000 });
  await omar.goto("/hub/notifications");
  await expect(omar.getByText("You're now: Student Leader").first()).toBeVisible();
  // The note: a leader who graduates.
  await page.bringToFront();
  await dots(page, "Omar H.").click();
  await page.getByRole("menuitem", { name: "Change role…" }).click();
  await dialog.getByRole("radio", { name: /^Alumni/ }).check();
  await save.click();
  await expect(page.getByText("Omar H. is now Alumni.").first()).toBeVisible();
  await omar.goto("/hub");
  await expect(omar.getByRole("link", { name: "Classes", exact: true }).first()).toBeVisible();
  await expect(consoleLink).toHaveCount(0);
  // The note about names and grades.
  await dots(page, "Omar H.").click();
  await page.getByRole("menuitem", { name: "Edit name & grade…" }).click();
  await page.getByRole("dialog").getByRole("combobox", { name: "Grade" }).selectOption({ label: "Grade 11" });
  await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved Omar H.'s profile.").first()).toBeVisible();
  await sql(`DELETE FROM "user" WHERE username = 'omar_h'`);
});

walk("details", async ({ as, step, sql }) => {
  const question = "Which book about the ocean should I read next?";
  await sql("DELETE FROM qa_questions WHERE title = $1", [question]);
  await person(sql, { username: "finn_a", name: "Fin A.", grade: 8, emoji: "turtle", color: "sky" });
  await sql(`INSERT INTO qa_questions (id, author_id, title, body, tags, status, first_published_at) SELECT gen_random_uuid()::text, id, $1, 'I liked the one about whales.', ARRAY['writing'], 'published', now() FROM "user" WHERE username = 'finn_a'`, [question]);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Members");
    await search(page).fill("finn_a");
    await expect(page.getByText("Showing 1 member that matches.")).toBeVisible();
    await dots(page, "Fin A.").click();
    await page.getByRole("menuitem", { name: "Edit name & grade…" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Edit name & grade" });
  await expect(dialog.getByRole("textbox")).toHaveCount(1);
  await expect(dialog.getByRole("combobox", { name: "Grade" }).getByRole("option", { name: "Adult / alumni (no grade)" })).toBeAttached();
  await step(2, async () => {
    await dialog.getByRole("textbox", { name: "Display name" }).fill("Finn A.");
    await dialog.getByRole("combobox", { name: "Grade" }).selectOption({ label: "Grade 9" });
  });
  await step(3, () => dialog.getByRole("button", { name: "Save changes" }).click());
  await expect(dialog).toBeHidden();
  const row = page.getByRole("row").filter({ hasText: "@finn_a" });
  await expect(row).toContainText("Finn A.");
  await expect(row).toContainText("Grade 9");
  const maya = await as("member_demo");
  await maya.goto("/qa");
  await maya.getByRole("link", { name: question }).first().click();
  await expect(maya.getByText("Finn A.").first()).toBeVisible();
  await maya.goto("/hub/settings");
  await expect(maya.getByRole("textbox", { name: "Display name" })).toBeEditable();
  await sql(`DELETE FROM "user" WHERE username = 'finn_a'`);
});

walk("pause", async ({ as, step, sql }) => {
  await person(sql, { username: "omar_h", name: "Omar H.", grade: 10, emoji: "penguin", color: "grape" });
  const page = await as("admin");
  await openInConsole(page, "Members");
  await step(1, async () => {
    await search(page).fill("Omar");
    await dots(page, "Omar H.").click();
    await page.getByRole("menuitem", { name: "Pause account…" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Pause this account?" });
  await step(2, async () => {
    // The note: this is what's chosen at first.
    await expect(dialog.getByRole("combobox", { name: "How long?" }).locator("option:checked")).toHaveText("Until I unpause it");
    await dialog.getByRole("combobox", { name: "How long?" }).selectOption({ label: "1 week" });
    await dialog.getByRole("textbox", { name: /^Reason/ }).fill("Unkind replies after two warnings. Talked with the family.");
  });
  await step(3, () => dialog.getByRole("button", { name: "Pause account" }).click());
  await expect(page.getByText("Omar H.'s account is paused for 7 days. They've been signed out.").first()).toBeVisible();
  const omar = await as(null);
  await signIn(omar, "omar_h");
  await expect(omar.getByText("This account is paused. Please talk to the club advisor.")).toBeVisible();
  await dots(page, "Omar H.").click();
  await page.getByRole("menuitem", { name: "Unpause account…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unpause" }).click();
  await expect(page.getByText("Omar H. can sign in again.").first()).toBeVisible();
  await signIn(omar, "omar_h");
  await expect(omar).toHaveURL(/\/hub/);
  await sql(`DELETE FROM "user" WHERE username = 'omar_h'`);
});

walk("delete", async ({ as, step, sql }) => {
  await person(sql, { username: "omar_h", name: "Omar H.", role: "leader", grade: 10, emoji: "penguin", color: "grape" });
  // What a leader made for the club, which stays: a course and a quiz.
  await sql(`DELETE FROM learn_courses WHERE slug = 'guide-listening'`);
  await sql(`DELETE FROM practice_quizzes WHERE slug = 'guide-listening'`);
  await sql(
    `INSERT INTO learn_courses (id, slug, title, summary, description, level, pillar, emoji, tone, position, created_by)
     SELECT gen_random_uuid()::text, 'guide-listening', 'Listening Well', 'Hear what people really say.', 'Practice listening before you answer.', 'beginner', 'speak', 'microphone', 'teal', 95, id FROM "user" WHERE username = 'omar_h'`,
  );
  await sql(
    `INSERT INTO practice_quizzes (id, slug, title, description, category, difficulty, created_by)
     SELECT gen_random_uuid()::text, 'guide-listening', 'Listening well', 'What good listeners do.', 'speaking', 'easy', id FROM "user" WHERE username = 'omar_h'`,
  );
  // His class, and a discussion with someone else's reply.
  const TOPIC = "Should our park have more benches?";
  await sql(`DELETE FROM classes_classes WHERE title = 'Listening Lab'`);
  await sql(
    `WITH klass AS (INSERT INTO classes_classes (id, title, summary, status, join_code, created_by) SELECT gen_random_uuid()::text, 'Listening Lab', 'Hear what people really say.', 'active', 'LSTEN5', id FROM "user" WHERE username = 'omar_h' RETURNING id, created_by)
     INSERT INTO classes_members (id, class_id, user_id, role) SELECT gen_random_uuid()::text, id, created_by, 'teacher' FROM klass`,
  );
  await sql(
    `WITH thread AS (INSERT INTO forum_threads (id, category_id, author_id, title, body, status, reply_count) SELECT gen_random_uuid()::text, (SELECT id FROM forum_categories ORDER BY sort LIMIT 1), id, $1, 'There are only two.', 'published', 1 FROM "user" WHERE username = 'omar_h' RETURNING id)
     INSERT INTO forum_posts (id, thread_id, author_id, body, status) SELECT gen_random_uuid()::text, thread.id, u.id, 'Yes, next to the playground.', 'published' FROM thread, "user" u WHERE u.username = 'member_demo'`,
    [TOPIC],
  );
  const page = await as("admin");
  // The note: another teacher first.
  await openInConsole(page, "Classes");
  await page.getByRole("link", { name: "Listening Lab" }).first().click();
  await page.getByRole("link", { name: "People", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add a co-teacher" })).toBeVisible();
  await openInConsole(page, "Members");
  await step(1, async () => {
    await search(page).fill("Omar");
    await dots(page, "Omar H.").click();
    await page.getByRole("menuitem", { name: "Delete account…" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Delete this account forever?" });
  await step(2, async () => {
    await expect(dialog.getByText("This can't be undone.")).toBeVisible();
    await expect(dialog.getByText("Discussions and questions they started go together with everyone's replies and answers.", { exact: false })).toBeVisible();
    await dialog.getByRole("textbox", { name: "Type omar_h to confirm" }).fill("omar_h");
  });
  await step(3, () => dialog.getByRole("button", { name: "Delete account" }).click());
  await expect(page.getByText("Omar H.'s account and everything it owned were deleted.").first()).toBeVisible();
  const omar = await as(null);
  await signIn(omar, "omar_h");
  await expect(omar.getByText("That username and password don't match.", { exact: false })).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/forum/search?q=benches");
  await expect(maya.getByText("next to the playground")).toHaveCount(0);
  await expect(maya.getByRole("link", { name: TOPIC })).toHaveCount(0);
  await page.goto("/admin/classes?view=all");
  await expect(page.getByText("Listening Lab").first()).toBeVisible();
  await page.goto("/admin/courses");
  await expect(page.getByRole("link", { name: /Listening Well/ })).toBeVisible();
  await page.goto("/admin/quizzes");
  await expect(page.getByRole("link", { name: /Listening well/i })).toBeVisible();
  await sql(`DELETE FROM classes_classes WHERE title = 'Listening Lab'`);
  await sql(`DELETE FROM learn_courses WHERE slug = 'guide-listening'`);
  await sql(`DELETE FROM practice_quizzes WHERE slug = 'guide-listening'`);
});
