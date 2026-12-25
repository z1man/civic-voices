import { expect, walk } from "./walk";

walk("permission", async ({ as, step, shot, sql }) => {
  const [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
  // The demo child: signed up as 12 or younger, nobody confirmed anything yet.
  await sql(`UPDATE "user" SET consent_status = 'pending' WHERE username = 'waiting_demo'`);
  await sql(`DELETE FROM notifications WHERE type = 'consent' AND user_id = (SELECT id FROM "user" WHERE username = 'waiting_demo')`);
  const page = await as(null);
  await step(1, async () => {
    await page.goto("/signup");
    await expect(page.getByRole("radio", { name: "No, I'm 12 or younger" })).toBeVisible();
  });
  const child = await as("waiting_demo");
  await child.goto("/hub");
  const card = child.getByRole("region", { name: "Almost ready to post" });
  // The note: what works until then.
  for (const text of ["Read everything in the club spaces", "Take lessons, quizzes, and challenges", "Join classes and meetings, and earn XP and badges"]) await expect(card).toContainText(text);
  await shot(child, "waiting", { focus: card });
  await page.goto("/");
  const box = page.getByRole("region", { name: "For parents & guardians" });
  await step(2, async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Join", exact: true }).click();
    await box.getByRole("link", { name: "Privacy notice" }).click();
    await expect(page.getByRole("region", { name: "Students under 13" })).toContainText("posting and turning in class work stay off until Ms. Liu has the permission");
    await page.goBack();
    await box.getByRole("link", { name: "Community guidelines" }).click();
    await expect(page.getByRole("heading", { name: "Community guidelines", level: 1 })).toBeVisible();
  });
  await step(3, async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Join", exact: true }).click();
    const email = box.getByRole("link", { name: "Email Ms. Liu" });
    await expect(email).toHaveAttribute("href", /^mailto:/);
    // The note: the same address to copy.
    await expect(box).toContainText(/^mailto:([^?]+)/.exec((await email.getAttribute("href"))!)![1]);
  });
  await step(4, async () => {
    const advisor = await as("admin");
    await advisor.goto("/admin/users?q=waiting_demo");
    await advisor.getByRole("button", { name: "Confirm consent" }).first().click();
    await advisor.getByRole("button", { name: "Yes, consent received" }).click();
    await expect(advisor.getByText(/Parent consent confirmed/).first()).toBeVisible();
    await child.reload();
    await child.getByRole("banner").getByRole("button", { name: /^Notifications/ }).click();
    await expect(child.getByRole("menu").getByText("You're all set to post!")).toBeVisible();
    await child.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    // The note: she can switch posting off again.
    await advisor.getByRole("button", { name: "Actions for Ben S." }).first().click();
    await advisor.getByRole("menuitem", { name: "Parent consent…" }).click();
    await advisor.getByRole("radio", { name: /^Waiting for parent/ }).click();
    await advisor.getByRole("button", { name: "Save", exact: true }).click();
    await expect(advisor.getByText(/waiting for parent consent again/).first()).toBeVisible();
    await child.reload();
    await expect(card).toBeVisible();
  });
  await sql(`DELETE FROM notifications WHERE type = 'consent' AND user_id = (SELECT id FROM "user" WHERE username = 'waiting_demo')`);
  await sql(`DELETE FROM audit_log WHERE created_at >= $1`, [start]);
});

walk("protection", async ({ as, step }) => {
  const page = await as(null);
  await page.goto("/");
  await step(1, () => page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click());
  await step(2, () => expect(page.getByRole("region", { name: "The short version" })).toContainText("We never ask students for an email address, phone number, photo, or location."));
  await step(3, async () => {
    await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Who can see what" }).click();
    const table = page.getByRole("table", { name: "Who can see each kind of information" });
    await expect(table.getByRole("row", { name: /^Class assignments, scores, feedback/ })).toContainText("the teachers of that class, and Ms. Liu");
    await expect(table.getByRole("row", { name: /^Display name, @username, avatar/ })).toContainText("Signed-in members");
  });
  await step(4, async () => {
    await page.getByRole("contentinfo").getByRole("link", { name: "Community guidelines" }).click();
    await expect(page.getByRole("heading", { name: "How moderation works" })).toBeVisible();
  });
  // What another member sees of a student: no level, no history, no way to write to them.
  const classmate = await as("alumni_demo");
  await classmate.goto("/u/member_demo");
  await expect(classmate.getByRole("heading", { name: "Maya R.", level: 1 })).toBeVisible();
  await expect(classmate.getByRole("heading", { name: "Progress" })).toHaveCount(0);
  await expect(classmate.getByRole("button", { name: /message|chat/i })).toHaveCount(0);
});

walk("concern", async ({ as, step }) => {
  const page = await as(null);
  await page.goto("/");
  const contact = page.getByRole("contentinfo").getByRole("link", { name: "Contact Ms. Liu" });
  await step(1, () => expect(contact).toHaveAttribute("href", /^mailto:/));
  await step(2, () => expect(contact).toHaveAttribute("href", /subject=/));
  await step(3, async () => {
    const child = await as("member_demo");
    await child.goto("/forum");
    await child.getByRole("region", { name: "Latest discussions" }).getByRole("link", { name: "Welcome! Introduce yourself here" }).click();
    await child.getByRole("button", { name: "Report", exact: true }).click();
    // The note: it stays between the moderators.
    await expect(child.getByRole("dialog")).toContainText("Reports are confidential");
    await child.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  });
});

walk("follow", async ({ as, step, shot }) => {
  const page = await as(null);
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });
  await step(1, async () => {
    await menu.getByRole("link", { name: "News", exact: true }).click();
    await page.getByRole("link", { name: "Spring meetings start January 5" }).click();
    await expect(page.getByRole("heading", { name: "Spring meetings start January 5", level: 1 })).toBeVisible();
  });
  const families = page.getByRole("region", { name: "For families" });
  await step(2, async () => {
    await menu.getByRole("link", { name: "Events", exact: true }).click();
    await page.getByRole("region", { name: "Upcoming events" }).getByRole("link", { name: /Two-Minute Stories/ }).click();
    await expect(families).toContainText("Please plan a ride home for noon.");
  });
  await shot(page, "event", { focus: [page.getByRole("region", { name: "What to expect" }), families, page.getByRole("complementary", { name: "Date, place, and sign-up" })], pad: 40, height: 1100, marks: { 2: families } });
  await step(3, async () => {
    await menu.getByRole("link", { name: "Schedule", exact: true }).click();
    await expect(page.locator("#main-content").getByRole("link", { name: "Add to calendar" }).first()).toHaveAttribute("href", "/calendar.ics");
  });
  // The note: what's for members only isn't here, but a guest account shows it.
  await page.goto("/news");
  await expect(page.getByText("How our meetings work")).toHaveCount(0);
  await step(4, async () => {
    const guest = await as("guest_demo");
    await guest.goto("/announcements");
    await expect(guest.getByRole("link", { name: /How our meetings work/ })).toBeVisible();
  });
});
