import { expect, walk, type Page, type Sql } from "./walk";

/** member_demo has finished these lessons (by number) of these courses, the last course most recently, and has no notes. */
async function finished(sql: Sql, lessons: Record<string, number[]> = {}) {
  const mine = `user_id = (SELECT id FROM "user" WHERE username = 'member_demo')`;
  for (const table of ["learn_course_completions", "learn_progress", "learn_notes"]) await sql(`DELETE FROM ${table} WHERE ${mine}`);
  for (const [index, [slug, numbers]] of Object.entries(lessons).entries()) {
    await sql(
      `INSERT INTO learn_progress (id, user_id, lesson_id, lesson_revision, correct, total, feedback, completed_at)
       SELECT gen_random_uuid()::text, u.id, l.id, l.revision, 3, 3,
         (SELECT jsonb_agg(c || jsonb_build_object('choiceIndex', c->'answerIndex', 'correct', true)) FROM jsonb_array_elements(l.checks) c),
         now() - make_interval(days => 20 - 10 * $3 - l.position)
       FROM learn_lessons l JOIN learn_courses k ON k.id = l.course_id CROSS JOIN "user" u
       WHERE k.slug = $1 AND l.position = ANY($2) AND u.username = 'member_demo'`,
      [slug, numbers, index],
    );
  }
}

const menu = (page: Page, name: string) => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name, exact: true });
const checksOf = (page: Page) => page.getByRole("region", { name: "Check your understanding" });

/** Chooses an answer to each of the three questions at the end of a lesson. */
async function answerChecks(page: Page, answers: string[]) {
  await expect(checksOf(page).getByRole("group")).toHaveCount(3);
  for (const answer of answers) await checksOf(page).getByRole("radio", { name: answer, exact: true }).check();
}

walk("take-course", async ({ as, step, shot, sql }) => {
  await finished(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Courses").click();
    await page.getByRole("region", { name: "Find your next idea" }).getByRole("link", { name: /Public Speaking 101/ }).click();
  });
  await step(2, () => page.getByRole("link", { name: "Start course" }).click());
  await expect(page.getByRole("heading", { name: "Calm the Nerves", level: 1 })).toBeVisible();
  await step(3, () => expect(page.getByRole("article", { name: "Lesson reading" }).getByRole("heading", { name: "Try it", exact: true })).toBeVisible());
  await step(4, async () => {
    // The first answer is wrong: the lesson counts all the same.
    await answerChecks(page, [
      "They only happen to beginners and disappear forever with practice",
      "Nerves are usually strongest at the very start of a talk",
      "Pause calmly, glance at your notes, and keep going",
    ]);
    const complete = page.getByRole("button", { name: "Complete lesson & see feedback" });
    await page.mouse.move(0, 0);
    await shot(page, "checks", { focus: [checksOf(page).getByRole("group").last(), complete, checksOf(page).getByText("Your answers and progress are private.")], marks: { 4: [complete, "right"] } });
    await complete.click();
  });
  await expect(page.getByRole("heading", { name: "Lesson complete. Nicely done." })).toBeVisible();
  await expect(page.getByText("You matched 2 of 3 answers on your first try.")).toBeVisible();
  await step(5, async () => {
    await expect(page.getByText("A helpful correction:")).toBeVisible();
    await page.getByRole("link", { name: "Next lesson", exact: true }).click();
  });
  await expect(page.getByRole("heading", { name: "Build Your Talk: Opening, Body, Close", level: 1 })).toBeVisible();
  // The result and the notes: the course page marks the lesson, and any lesson opens, with the first answers in a finished one.
  await page.getByRole("link", { name: "Back to the course" }).click();
  const path = page.getByRole("region", { name: "Your lesson path" });
  await expect(path.getByRole("link", { name: /Calm the Nerves.*Completed/ })).toBeVisible();
  await path.getByRole("link", { name: /Think on Your Feet with PREP/ }).click();
  await expect(checksOf(page)).toBeVisible();
  await page.goBack();
  await path.getByRole("link", { name: /Calm the Nerves/ }).click();
  await expect(page.getByText("You chose: They only happen to beginners and disappear forever with practice")).toBeVisible();
  await expect(page.getByRole("button", { name: "Complete lesson & see feedback" })).toBeHidden();
});

walk("continue-course", async ({ as, step, shot, sql }) => {
  await finished(sql, { "persuasive-writing": [1], "public-speaking-101": [1, 2] });
  const page = await as("member_demo");
  await page.goto("/hub");
  // The first note: My Hub shows the next lesson, too.
  const next = page.getByRole("region", { name: "Pick up where you left off" });
  await expect(next.getByRole("heading", { name: "Your Voice and Body Language" })).toBeVisible();
  await step(1, () => menu(page, "Courses").click());
  await expect(page.getByRole("heading", { name: "Courses", level: 1 })).toBeVisible();
  await expect(next.getByRole("heading", { name: "Your Voice and Body Language" })).toBeVisible();
  const learning = page.getByRole("navigation", { name: "Learning" }).getByRole("link", { name: "My learning" });
  const go = next.getByRole("link", { name: "Continue", exact: true });
  await shot(page, "resume", { marks: { 1: [menu(page, "Courses"), "inside"], 2: [go, "right"] } });
  await step(2, () => go.click());
  await expect(page.getByRole("heading", { name: "Your Voice and Body Language", level: 1 })).toBeVisible();
  // Reading isn't enough: it is still the next lesson, and a course that was only opened isn't among yours.
  await page.goto("/learn/community-engagement");
  await page.getByRole("region", { name: "Your lesson path" }).getByRole("link", { name: /Find Your Cause/ }).first().click();
  await expect(page.getByRole("heading", { name: "Find Your Cause", level: 1 })).toBeVisible();
  await menu(page, "Courses").click();
  await expect(next.getByRole("heading", { name: "Your Voice and Body Language" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Find your next idea" }).getByRole("link", { name: /Community Engagement/ }).first()).toBeVisible();
  await step(3, async () => {
    await learning.click();
    await expect(page.getByRole("region", { name: "Your courses" }).getByText("Community Engagement")).toHaveCount(0);
    await page.getByRole("region", { name: "Your courses" }).getByRole("link", { name: "Continue with “Evidence and Reasoning”" }).click();
  });
  await expect(page.getByRole("heading", { name: "Evidence and Reasoning", level: 1 })).toBeVisible();
  await page.goBack();
  for (const region of ["Totals", "Certificates", "Recent notes"]) await expect(page.getByRole("region", { name: region, exact: true })).toBeVisible();
  await expect(page.getByText("Only you can see this page")).toBeVisible();
});

walk("keep-notes", async ({ as, step, shot, sql }) => {
  await finished(sql);
  const page = await as("member_demo");
  const phone = await as("member_demo", { phone: true });
  const lesson = "/learn/persuasive-writing/make-a-clear-claim";
  const box = page.getByRole("region", { name: "My notes" });
  await step(1, async () => {
    await phone.goto(lesson);
    await phone.waitForLoadState("networkidle");
    await phone.getByRole("button", { name: /^Notes/ }).click();
    await expect(phone.getByRole("dialog", { name: "My notes" }).getByRole("textbox", { name: "Notes for this lesson" })).toBeVisible();
    await page.goto(lesson);
    await expect(box).toBeVisible();
  });
  await step(2, async () => {
    await box.getByRole("textbox").fill("A claim is something people can disagree with. \"Parks are nice\" isn't one. \"Our park needs two lamps\" is.");
    await expect(box.getByText(/^Saved \w+ \d+, \d+:\d\d [AP]M$/)).toBeVisible();
  });
  await shot(page, "notes", { focus: [page.getByRole("article", { name: "Lesson reading" }), box], height: 625, marks: { 1: box.getByRole("heading", { name: "My notes" }), 2: box.getByText(/^Saved /) } });
  await step(3, async () => {
    await menu(page, "Courses").click();
    await page.getByRole("navigation", { name: "Learning" }).getByRole("link", { name: "Notes" }).click();
    await expect(page.getByRole("region", { name: "Persuasive Writing" }).getByRole("article", { name: "Make a Clear Claim" })).toBeVisible();
  });
  await step(4, async () => {
    await page.getByRole("searchbox", { name: "Search your notes" }).fill("lamps");
    await page.getByRole("button", { name: "Search", exact: true }).last().click();
    await expect(page.getByText("1 note found")).toBeVisible();
  });
  await step(5, () => page.getByRole("link", { name: /^Open lesson/ }).click());
  await expect(box.getByRole("textbox")).toHaveValue(/Our park needs two lamps/);
  // The notes: printing and deleting.
  await page.goto("/learn/notes");
  await expect(page.getByRole("button", { name: "Print notes" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Delete/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete note", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your notes will gather here" })).toBeVisible();
});

/** Finishes the last lesson of Public Speaking 101, which finishes the course. */
async function finishCourse(page: Page) {
  await page.goto("/learn/public-speaking-101/think-on-your-feet");
  await answerChecks(page, [
    "Point, Reason, Example, Point",
    "Pause for a breath and decide on your Point",
    "To remind listeners of your main idea and give your answer a clear finish",
  ]);
  await page.getByRole("button", { name: "Complete lesson & see feedback" }).click();
}

/** The name that member_demo has in the demo content. */
const demoName = (sql: Sql) => sql(`UPDATE "user" SET name = 'Maya R.' WHERE username = 'member_demo'`);

walk("certificate", async ({ as, step, shot, sql }) => {
  await demoName(sql);
  await finished(sql, { "public-speaking-101": [1, 2, 3, 4] });
  const page = await as("member_demo");
  await step(1, async () => {
    await finishCourse(page);
    await expect(page.getByRole("heading", { name: "Course complete" })).toBeVisible();
  });
  await step(2, () => page.getByRole("link", { name: "View your certificate" }).click());
  const sheet = page.getByRole("article", { name: "Certificate of completion" });
  const name = sheet.getByText("Maya R.", { exact: true });
  const print = page.getByRole("button", { name: "Print or save as PDF" });
  await step(3, async () => {
    await expect(name).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("href", "/hub/settings");
  });
  await shot(page, "certificate", { focus: page.locator("#main-content"), pad: 0, height: 1150, marks: { 3: [name, "right"], 4: print } });
  await step(4, async () => {
    // The browser's own window can't be opened here, so listen for the request to open it.
    await page.evaluate(() => {
      window.print = () => document.body.setAttribute("data-printed", "");
    });
    await print.click();
    await expect(page.locator("body[data-printed]")).toBeAttached();
  });
  // The notes: the line to sign, and where to find the certificate again.
  await expect(sheet.getByText("Ms. Liu, club advisor")).toBeVisible();
  await page.goto("/learn/progress");
  await expect(page.getByRole("region", { name: "Certificates", exact: true }).getByRole("link", { name: /Public Speaking 101/ })).toBeVisible();
  await page.goto("/learn/public-speaking-101");
  await expect(page.getByRole("link", { name: /^View your certificate/ })).toBeVisible();
  const other = await as("alumni_demo");
  await other.goto("/learn/public-speaking-101/certificate");
  await expect(other.getByRole("heading", { name: "5 lessons to go" })).toBeVisible();
  // Step 3 to the end: a new display name in Settings is on the certificate, too.
  await page.goto("/learn/public-speaking-101/certificate");
  await page.getByRole("main").getByRole("link", { name: "Settings", exact: true }).click();
  await page.waitForLoadState("networkidle");
  await page.getByRole("textbox", { name: "Display name" }).fill("Maya Ro.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Your profile is saved.")).toBeVisible();
  await page.goto("/learn/public-speaking-101/certificate");
  await expect(sheet.getByText("Maya Ro.", { exact: true })).toBeVisible();
  await demoName(sql);
});

walk("check-certificate", async ({ as, step, sql }) => {
  await finished(sql, { "public-speaking-101": [1, 2, 3, 4] });
  const page = await as("member_demo");
  await finishCourse(page);
  await page.getByRole("link", { name: "View your certificate" }).click();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await step(1, () => page.getByRole("button", { name: "Copy check link" }).click());
  await expect(page.getByText("Check link copied.")).toBeVisible();
  const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  const sheet = page.getByRole("article", { name: "Certificate of completion" });
  const code = link.pathname.split("/").at(-1)!;
  await expect(sheet.getByText(code, { exact: true })).toBeVisible();
  // Someone without an account. The link has the address of the real site, so only its path works here.
  const visitor = await as(null);
  const valid = visitor.getByRole("region", { name: "Valid certificate" });
  await step(2, async () => {
    await visitor.goto(link.pathname);
    await expect(valid.getByText("Public Speaking 101")).toBeVisible();
    await expect(valid.getByRole("time")).toBeVisible();
    await expect(visitor.getByText("Maya R.")).toHaveCount(0);
  });
  await step(3, () => expect(sheet.getByRole("img", { name: "QR code that opens the page to check this certificate" })).toBeVisible());
  await step(4, async () => {
    await visitor.goto("/");
    await visitor.getByRole("contentinfo").getByRole("link", { name: "Check a certificate" }).click();
    await visitor.getByRole("textbox", { name: "Certificate code" }).fill(code);
    await visitor.getByRole("button", { name: "Check certificate" }).click();
    await expect(valid.getByText("Public Speaking 101")).toBeVisible();
  });
  await page.getByRole("link", { name: "View check page" }).click();
  await expect(page.getByRole("heading", { name: "Valid certificate" })).toBeVisible();
});
