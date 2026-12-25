import { expect, walk } from "./walk";

const COURSE = "Community Engagement & Service";

walk("try-lesson", async ({ as, step, shot }) => {
  const page = await as(null);
  await page.goto("/");
  const courses = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Courses", exact: true });
  await step(1, () => courses.click());
  await step(2, async () => {
    await page.getByRole("region", { name: "All courses" }).getByRole("link", { name: new RegExp(COURSE) }).click();
    await expect(page.getByRole("heading", { name: COURSE, level: 1 })).toBeVisible();
    for (const part of ["What you'll learn", "Lessons", "Who it's for"]) await expect(page.getByRole("heading", { name: part, exact: true })).toBeVisible();
  });
  const read = page.getByRole("link", { name: "Read the first lesson" });
  // The note: the other lessons need an account.
  await expect(page.getByText("For members", { exact: true }).first()).toBeVisible();
  const guest = await as("guest_demo");
  await guest.goto("/learn/persuasive-writing/evidence-and-reasoning");
  await expect(guest.getByRole("heading", { name: "Evidence and Reasoning", level: 1 })).toBeVisible();
  await shot(page, "lesson", { height: 860, marks: { 1: courses, 3: read } });
  await step(3, () => read.click());
  await step(4, async () => {
    await expect(page.getByRole("article", { name: "Lesson reading" })).toBeVisible();
    await page.getByRole("heading", { name: "Try it", exact: true }).scrollIntoViewIfNeeded();
  });
  await expect(page.getByRole("heading", { name: `That was lesson 1 of ${COURSE}` })).toBeVisible();
});

walk("whats-on", async ({ as, step }) => {
  const page = await as(null);
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });
  await step(1, async () => {
    await menu.getByRole("link", { name: "Schedule", exact: true }).click();
    await expect(page.getByRole("heading", { name: /^(First|Next|Last) meeting$|^Meeting now$/ })).toBeVisible();
    await expect(page.getByText("All dates", { exact: true })).toBeVisible();
  });
  await step(2, async () => {
    await menu.getByRole("link", { name: "Events", exact: true }).click();
    await page.getByRole("region", { name: "Upcoming events" }).getByRole("link", { name: /Two-Minute Stories/ }).click();
    await expect(page.getByRole("heading", { name: "What to expect" })).toBeVisible();
    await expect(page.getByRole("region", { name: "For families" })).toContainText("ride home");
  });
  // The notes: only members sign up, and they see the place.
  await expect(page.getByText("Location shared with members")).toBeVisible();
  await page.getByRole("link", { name: "Member sign-up" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/");
  await step(3, async () => {
    await menu.getByRole("link", { name: "News", exact: true }).click();
    await expect(page.getByRole("region", { name: "Announcements" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Stories from members" })).toBeVisible();
  });
});

walk("calendar", async ({ as, step, shot }) => {
  const page = await as(null);
  await page.goto("/");
  await step(1, () => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Schedule", exact: true }).click());
  const add = page.locator("#main-content").getByRole("link", { name: "Add to calendar" }).first();
  await expect(page.getByRole("heading", { name: "Meeting schedule", level: 1 })).toBeVisible();
  await shot(page, "schedule", { marks: { 2: add } });
  const download = page.waitForEvent("download");
  await step(2, () => add.click());
  const file = await download;
  expect(file.suggestedFilename()).toBe("civic-voices-calendar.ics");
  await step(3, async () => {
    // What the calendar app reads: every meeting of the term and the public events, with their times.
    const { readFile } = await import("node:fs/promises");
    const calendar = await readFile(await file.path(), "utf8");
    expect(calendar.match(/SUMMARY:Civic Voices club meeting/g)?.length).toBeGreaterThan(15);
    expect(calendar).toContain("Two-Minute Stories");
    expect(calendar).not.toContain("School library");
  });
  // The notes: the address behind the button stays up to date, and each event has a button of its own.
  const address = await add.evaluate((link: HTMLAnchorElement) => link.href);
  expect((await page.request.get(address)).headers()["content-type"]).toContain("text/calendar");
  await page.goto("/events");
  await page.getByRole("link", { name: /Two-Minute Stories/ }).click();
  await expect(page.getByRole("link", { name: "Add to calendar" })).toHaveAttribute("href", /calendar\.ics$/);
});

walk("certificate", async ({ as, step, shot, sql }) => {
  await sql(`DELETE FROM learn_course_completions WHERE certificate_code = '4SP7KQ2M'`);
  await sql(`INSERT INTO learn_course_completions (id, user_id, course_id, lesson_ids, completed_at, certificate_code, certificate_title)
    SELECT gen_random_uuid()::text, u.id, c.id, '[]'::jsonb, now() - interval '3 days', '4SP7KQ2M', c.title
    FROM learn_courses c, "user" u WHERE c.slug = 'community-engagement' AND u.username = 'alumni_demo'
    ON CONFLICT (user_id, course_id) DO UPDATE SET certificate_code = excluded.certificate_code, certificate_title = excluded.certificate_title, completed_at = excluded.completed_at`);
  const page = await as(null);
  await page.goto("/");
  await step(1, () => page.getByRole("contentinfo").getByRole("link", { name: "Check a certificate" }).click());
  const field = page.getByRole("textbox", { name: "Certificate code" });
  // The note: small letters and missing dashes don't matter.
  await step(2, () => field.fill("cv4sp7 kq2m"));
  await step(3, () => page.getByRole("button", { name: "Check certificate" }).click());
  const course = page.getByText(COURSE, { exact: true });
  await expect(page.getByRole("heading", { name: "Valid certificate" })).toBeVisible();
  await step(4, async () => {
    await expect(course).toBeVisible();
    await expect(page.locator("time")).toBeVisible();
  });
  // The note: it never says who earned it.
  await expect(page.locator("#main-content")).not.toContainText("Ava");
  await shot(page, "certificate", { focus: page.getByRole("region", { name: "Valid certificate" }), pad: 30, marks: { 4: page.getByRole("region", { name: "Valid certificate" }).locator("dl") } });
  // The QR code opens the same page.
  await page.goto("/certificates/CV-4SP7-KQ2M");
  await expect(page.getByRole("heading", { name: "Valid certificate" })).toBeVisible();
  await page.goto("/certificates");
  await field.fill("CV-2222-2222");
  await page.getByRole("button", { name: "Check certificate" }).click();
  await expect(page.getByRole("heading", { name: "We couldn't find that certificate" })).toBeVisible();
  await sql(`DELETE FROM learn_course_completions WHERE certificate_code = '4SP7KQ2M'`);
});

walk("phone", async ({ as, step, shot }) => {
  const page = await as(null, { phone: true });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Open menu" });
  const menu = page.getByRole("dialog");
  await step(1, () => open.click());
  const events = menu.getByRole("link", { name: "Events" });
  const dark = menu.getByRole("radio", { name: "Dark" });
  const signIn = menu.getByRole("link", { name: "Member sign in" });
  await expect(signIn).toBeVisible();
  await shot(page, "menu", { marks: { 2: events, 3: [dark, "above"], 4: signIn } });
  await step(2, async () => {
    await expect(menu.getByRole("link", { name: "Courses" })).toBeVisible();
    await events.click();
    await expect(page.getByRole("heading", { name: "What's coming up" })).toBeVisible();
  });
  await step(3, async () => {
    await open.click();
    await expect(menu.getByRole("radio", { name: "System" })).toBeChecked();
    await dark.click();
    await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  });
  await step(4, async () => {
    await signIn.click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });
  // The notes: the choice stays in this browser, and computers have a button for it.
  await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  const computer = await as(null);
  await computer.goto("/");
  await computer.getByRole("button", { name: "Change theme" }).click();
  for (const theme of ["Light", "Dark", "System"]) await expect(computer.getByRole("menuitemradio", { name: theme })).toBeVisible();
});
