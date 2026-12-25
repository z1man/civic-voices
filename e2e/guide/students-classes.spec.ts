import { expect, walk, type Page, type Sql } from "./walk";

/** member_demo's work as the demo content has it: one assignment to do, one returned with 9 of 10 points. */
async function asSeeded(sql: Sql) {
  await sql(`DELETE FROM classes_submissions WHERE assignment_id = (SELECT id FROM classes_assignments WHERE title = 'Change one mind')`);
  // Returned, and not changed since: otherwise a revision has been started already.
  await sql(`UPDATE classes_submissions SET status = 'returned', attempt = 1, graded_at = returned_at, updated_at = returned_at WHERE assignment_id = (SELECT id FROM classes_assignments WHERE title = 'One-minute introduction')`);
}

/** Opens the assignment whose card is in this part of the Classes page. */
async function openFrom(page: Page, region: string, title: string) {
  await page.goto("/classes");
  await page.getByRole("region", { name: region }).getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

async function openClass(page: Page) {
  await page.getByRole("link", { name: "Classes", exact: true }).click();
  await page.getByRole("region", { name: "Your classes" }).getByRole("link", { name: "Speak Up: Public Speaking Lab" }).click();
  await expect(page.getByRole("heading", { name: "Speak Up: Public Speaking Lab" })).toBeVisible();
}

const CLASS = "c1a55000-0000-4000-8000-000000000001";
const JOIN_CODE = "SPEAK7";

walk("find-class", async ({ as, step, shot, sql }) => {
  await asSeeded(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  const menu = page.getByRole("link", { name: "Classes", exact: true });
  const mine = page.getByRole("region", { name: "Your classes" });
  const todo = page.getByRole("region", { name: "To do" });
  const returned = page.getByRole("region", { name: "Returned to you" });
  await step(1, () => menu.click());
  await expect(mine).toBeVisible();
  await shot(page, "find", { marks: { 1: [menu, "inside"], 2: mine.getByRole("link").first(), 3: todo.getByRole("link").first(), 4: returned.getByRole("link").first() } });
  await step(2, async () => {
    await mine.getByRole("link").first().click();
    for (const tab of ["Sessions", "Materials", "People"]) await expect(page.getByRole("link", { name: tab })).toBeVisible();
  });
  await page.goBack();
  await step(3, async () => {
    await todo.getByRole("link").first().click();
    await expect(page.getByRole("heading", { name: "Your work" })).toBeVisible();
  });
  await page.goBack();
  await step(4, async () => {
    await returned.getByRole("link").first().click();
    await expect(page.getByText("9 / 10")).toBeVisible();
  });
  // The note: sessions and due dates are on My Hub and in the calendar, too.
  for (const place of ["My Hub", "Calendar"]) {
    await page.getByRole("link", { name: place, exact: true }).first().click();
    await expect(page.getByText("Change one mind").first()).toBeVisible();
  }
});

walk("join-class", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM classes_members WHERE class_id = $1 AND user_id = (SELECT id FROM "user" WHERE username = 'alumni_demo')`, [CLASS]);
  const page = await as("alumni_demo");
  await page.goto("/hub");
  await step(1, () => page.getByRole("link", { name: "Classes", exact: true }).click());
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Class code" }).fill(JOIN_CODE);
    await page.getByRole("button", { name: "Continue" }).click();
  });
  const join = page.getByRole("button", { name: "Join this class" });
  await step(3, async () => {
    await expect(page.getByRole("heading", { name: "Speak Up: Public Speaking Lab" })).toBeVisible();
    await expect(page.getByText("Leo K.").first()).toBeVisible();
  });
  await shot(page, "join", { focus: page.locator("#main-content"), pad: 0, marks: { 3: page.getByRole("article").locator("header"), 4: join } });
  await step(4, () => join.click());
  await expect(page.getByText("You're in!")).toBeVisible();
  // The note about leaving.
  await page.getByRole("link", { name: "Overview" }).click();
  await page.getByRole("button", { name: "Leave class" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave class" }).click();
  await expect(page.getByRole("heading", { name: "Classes", exact: true })).toBeVisible();
});

walk("attend-session", async ({ as, step, shot, sql }) => {
  // A session that starts in ten minutes, so the room is open.
  await sql(`UPDATE classes_sessions SET starts_at = now() + interval '10 minutes', ends_at = now() + interval '70 minutes', online_url = 'https://meet.example.org/speak-up',
    plan = E'1. **Warm-up**: say your name and one thing you noticed today.\\n2. **One point**: cut your talk down to a single sentence.\\n3. **Practice** in pairs.\\n\\nBring a topic you care about.'
    WHERE class_id = $1 AND title = 'One clear point'`, [CLASS]);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await openClass(page);
    await page.getByRole("link", { name: "Sessions", exact: true }).click();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: /One clear point/ }).first().click();
    await expect(page.getByRole("heading", { name: "The plan" })).toBeVisible();
  });
  const room = page.getByRole("link", { name: /^Join class/ }).first();
  await shot(page, "session", { focus: page.locator("#main-content"), pad: 0, height: 900, marks: { 2: page.getByRole("heading", { name: "The plan" }), 3: room } });
  await step(3, async () => {
    await expect(room).toHaveAttribute("href", "https://meet.example.org/speak-up");
    await expect(room).toHaveAttribute("target", "_blank");
  });
  await step(4, () => expect(page.getByText("Room 204").first()).toBeVisible());
  // The notes: attendance and the recap are on the page of a session that is over.
  await page.goto(`/classes/${CLASS}/sessions`);
  await page.getByRole("link", { name: /Openings that wake people up/ }).first().click();
  await expect(page.getByRole("heading", { name: "Recap" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your attendance" })).toBeVisible();
});

walk("turn-in", async ({ as, step, shot, sql }) => {
  await asSeeded(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Classes", exact: true }).click();
    await page.getByRole("region", { name: "To do" }).getByRole("link", { name: /Change one mind/ }).click();
  });
  await step(2, async () => {
    await expect(page.getByRole("heading", { name: "Instructions" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
  });
  const editor = page.getByRole("textbox", { name: "Your work", exact: true });
  const saved = page.getByText(/^Saved at /).first();
  await step(3, async () => {
    await editor.fill("Our park closes at dusk, and that is exactly when families have time to go.\n\nPicture a father who finishes work at six. In winter it is already dark, the gate is locked, and his daughter's new bike stays in the garage. Two lamps on the main path would change that.\n\nSo here is my ask: write to the parks department this week and tell them which evening you would use the park.");
    await expect(saved).toBeVisible();
  });
  const link = page.getByRole("textbox", { name: /Link to your work/ });
  await step(4, async () => {
    await link.fill("https://docs.example.org/my-speech");
    await expect(saved).toBeVisible();
    await link.fill("");
    await expect(saved).toBeVisible();
  });
  const turnIn = page.getByRole("button", { name: "Turn in", exact: true });
  await shot(page, "work", { focus: [editor, saved, link, turnIn], pad: 40, height: 1100, marks: { 3: [saved, "above"], 4: link, 5: turnIn } });
  await step(5, async () => {
    await turnIn.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Turn in", exact: true }).click();
  });
  await expect(page.getByRole("heading", { name: "Turned in!" })).toBeVisible();
});

walk("take-back", async ({ as, step, sql }) => {
  await asSeeded(sql);
  await sql(`INSERT INTO classes_submissions (id, assignment_id, user_id, body, status, attempt, submitted_at)
    SELECT gen_random_uuid()::text, a.id, u.id, 'Our park closes at dusk, and that is when families have time to go.', 'submitted', 1, now()
    FROM classes_assignments a, "user" u WHERE a.title = 'Change one mind' AND u.username = 'member_demo'`);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await openClass(page);
    await page.getByRole("link", { name: /^Assignments/ }).first().click();
    await page.getByRole("link", { name: /Change one mind/ }).first().click();
  });
  await step(2, async () => {
    await page.getByRole("button", { name: "Take it back", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Take it back", exact: true }).click();
  });
  await step(3, async () => {
    const editor = page.getByRole("textbox", { name: "Your work", exact: true });
    await editor.fill("Our park closes at dusk. Two lamps on the main path would keep it open for families.");
    await expect(page.getByText(/^Saved at /).first()).toBeVisible();
    await page.getByRole("button", { name: "Turn in", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Turn in", exact: true }).click();
  });
  await expect(page.getByRole("heading", { name: "Your revision is turned in" })).toBeVisible();
  // The notes: what happens around the due date, with and without late work.
  const [before] = await sql<{ due: Date | null; late: boolean }>(`SELECT due_at AS due, allow_late AS late FROM classes_assignments WHERE title = 'Change one mind'`);
  const rules = (late: boolean, due: string) => sql(`UPDATE classes_assignments SET allow_late = $1, due_at = now() + $2::interval WHERE title = 'Change one mind'`, [late, due]);
  const back = page.getByRole("button", { name: "Take it back", exact: true });
  try {
    await rules(true, "-1 hour");
    await page.reload();
    await back.click();
    await expect(page.getByRole("alertdialog")).toContainText("turning it in again will mark it late");
    await page.getByRole("alertdialog").getByRole("button", { name: "Take it back", exact: true }).click();
    // A note of "turn in": after the due date, the last button has another name.
    await page.getByRole("button", { name: "Turn in", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Turn in late" }).click();
    await expect(page.getByRole("heading", { name: "Your revision is turned in" })).toBeVisible();
    await expect(page.getByText("Late", { exact: false }).first()).toBeVisible();
    await rules(false, "1 hour");
    await page.reload();
    await expect(page.getByText("Late work isn't accepted")).toBeVisible();
    await back.click();
    await expect(page.getByRole("alertdialog")).toContainText("late work isn't accepted");
    await page.getByRole("alertdialog").getByRole("button", { name: "Take it back", exact: true }).click();
    await expect(page.getByRole("button", { name: "Turn in", exact: true })).toBeVisible();
    await rules(false, "-1 minute");
    await page.reload();
    await expect(page.getByText("Missing", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Turn in", exact: true })).toHaveCount(0);
    await sql(`UPDATE classes_submissions SET status = 'submitted', submitted_at = now() - interval '1 day' WHERE assignment_id = (SELECT id FROM classes_assignments WHERE title = 'Change one mind')`);
    await page.reload();
    await expect(page.getByText("so your work stays turned in", { exact: false })).toBeVisible();
    await expect(back).toHaveCount(0);
  } finally {
    await sql(`UPDATE classes_assignments SET allow_late = $1, due_at = $2 WHERE title = 'Change one mind'`, [before.late, before.due]);
  }
});

walk("read-feedback", async ({ as, step, shot, sql }) => {
  await asSeeded(sql);
  const page = await as("member_demo");
  await step(1, () => openFrom(page, "Returned to you", "One-minute introduction"));
  const revise = page.getByRole("button", { name: "Revise and turn in again", exact: true });
  await step(2, () => expect(page.getByText("9 / 10").first()).toBeVisible());
  await shot(page, "returned", { focus: page.locator("#main-content"), pad: 0, height: 1400, marks: { 2: [page.getByRole("region", { name: "9 / 10" }).locator("> div").first(), "inside"], 3: revise } });
  await step(3, async () => {
    await revise.click();
    // The note: "Not now" is there until something changes.
    await page.getByRole("button", { name: "Not now" }).click();
    await revise.click();
    await page.getByRole("textbox", { name: "Your revision", exact: true }).fill("I'm Maya. I'm in eighth grade, and I once talked my whole street into planting trees.");
    await expect(page.getByText(/^Saved at /).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Not now" })).toHaveCount(0);
  });
  await step(4, async () => {
    await page.getByRole("button", { name: "Turn in again", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Turn in", exact: true }).click();
  });
  await expect(page.getByRole("heading", { name: "Your revision is turned in" })).toBeVisible();
  // The notes: score and feedback are hidden until the new version comes back, and the grades.
  await page.reload();
  await expect(page.getByText("Turned in", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("9 / 10")).toHaveCount(0);
  await expect(page.getByText("slow down in the last sentence", { exact: false })).toHaveCount(0);
  await page.goto(`/classes/${CLASS}`);
  await page.getByRole("link", { name: "Grades", exact: true }).click();
  await expect(page.getByText(/average/i).first()).toBeVisible();
});
