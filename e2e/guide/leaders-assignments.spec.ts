import { expect, walk, type Page, type Sql } from "./walk";

const CLASS = "d0d30000-0000-4000-8000-000000000001";
const LETTER = "d0d30000-0000-4000-8000-000000000021";
const SPEECH = "d0d30000-0000-4000-8000-000000000022";
const REFLECTION = "d0d30000-0000-4000-8000-000000000023";
const TITLE = "Write to Your Representative";
/** Next Thursday at 4 PM, club time. */
const THURSDAY = "((date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') + interval '10 days 16 hours') AT TIME ZONE 'America/Los_Angeles')";

const MAYA = `Dear Councilmember,

My name is Maya, and I am in eighth grade. I walk to school along 8th Street, where the crosswalk light gives us nine seconds. My little brother needs fourteen.

Please ask the traffic office to add five seconds to the light at 8th and Pine. It would cost nothing, and it would help every family on our street.

Thank you for your time.`;
const AVA = `Dear Councilmember,

The library on our side of town closes at five, and most of us get there at half past four. Could it stay open until seven on two evenings a week?`;

type Work = { assignment: string; student: string; body: string; status?: "submitted" | "returned"; score?: number; feedback?: string; hoursAgo: number; late?: boolean; graded?: boolean };

/** leader_demo's class with one assignment (or three), and what students turned in. */
async function prepare(sql: Sql, { more = false, due = THURSDAY, revisions = true, work = [] }: { more?: boolean; due?: string; revisions?: boolean; work?: Work[] } = {}) {
  await cleanUp(sql);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'classes:%'`);
  await sql(
    `INSERT INTO classes_classes (id, title, summary, emoji, tone, status, enrollment, join_code, schedule_note, location, created_by)
     SELECT $1, $2, 'Letters and short speeches that ask for one clear change.', 'classical-building', 'teal', 'active', 'code', 'LETTR9', 'Thursdays, 4:00–5:00 PM', 'Room 118', id FROM "user" WHERE username = 'leader_demo'`,
    [CLASS, TITLE],
  );
  await sql(
    `INSERT INTO classes_members (id, class_id, user_id, role)
     SELECT gen_random_uuid()::text, $1, id, CASE username WHEN 'leader_demo' THEN 'teacher' ELSE 'student' END FROM "user" WHERE username IN ('leader_demo', 'member_demo', 'alumni_demo', 'waiting_demo')`,
    [CLASS],
  );
  const assignment = (id: string, title: string, kind: string, points: number, dueAt: string) =>
    sql(
      `INSERT INTO classes_assignments (id, class_id, title, instructions, kind, points, due_at, allow_resubmit, status, published_at, created_at)
       VALUES ($1, $2, $3, E'Write a letter of about 150 words to a city official.\\n\\n- say who you are\\n- describe **one** thing you see\\n- ask for **one** change', $4, $5, ${dueAt}, $6, 'published', now() - interval '12 days', now() - interval '12 days')`,
      [id, CLASS, title, kind, points, revisions],
    );
  await assignment(LETTER, "A letter with one clear request", "writing", 10, due);
  if (more) {
    await assignment(SPEECH, "Two minutes at the microphone", "speech", 20, "now() - interval '5 days'");
    await assignment(REFLECTION, "What I would say differently", "reflection", 5, "now() - interval '2 days'");
  }
  for (const { assignment: id, student, body, status = "submitted", score = null, feedback = "", hoursAgo, late = false, graded = status === "returned" } of work) {
    await sql(
      `INSERT INTO classes_submissions (id, assignment_id, user_id, body, status, attempt, submitted_at, late, score, feedback, graded_by, graded_at, returned_at, created_at, updated_at)
       SELECT gen_random_uuid()::text, $1, u.id, $3, $4, 1, t, $5, $6, $7, CASE WHEN $8 THEN l.id END, CASE WHEN $8 THEN t + interval '1 hour' END, CASE WHEN $4 = 'returned' THEN t + interval '1 hour' END, t, CASE WHEN $8 THEN t + interval '1 hour' ELSE t END
       FROM "user" u, "user" l, (SELECT now() - make_interval(hours => $9::int) AS t) at WHERE u.username = $2 AND l.username = 'leader_demo'`,
      [id, student, body, status, late, score, feedback, graded, hoursAgo],
    );
  }
}

async function cleanUp(sql: Sql) {
  await sql(`DELETE FROM classes_classes WHERE title = $1`, [TITLE]);
  await sql(`DELETE FROM notifications WHERE href LIKE '%' || $1 || '%'`, [CLASS]);
}

/** Titles of the notifications about the class that this person got. */
async function notices(sql: Sql, username: string): Promise<string[]> {
  const rows = await sql<{ title: string }>(
    `SELECT n.title FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = $1 AND n.href LIKE '%' || $2 || '%' ORDER BY n.created_at`,
    [username, CLASS],
  );
  return rows.map((row) => row.title);
}

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: `${TITLE} sections` }).getByRole("link", { name });

/** Opens a tab of the class and waits for it: the page before may have links with the same words. */
async function openTab(page: Page, name: string) {
  await tab(page, name).click();
  await expect(tab(page, name)).toHaveAttribute("aria-current", "page");
}

const openClass = (page: Page) => page.getByRole("link", { name: TITLE, exact: true }).click();
/** Nothing is selected in a picture, so only the numbers stand out. */
const calm = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

walk("set-assignment", async ({ as, step, shot, sql }) => {
  await prepare(sql);
  await sql(`DELETE FROM classes_assignments WHERE class_id = $1`, [CLASS]);
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${THURSDAY} AT TIME ZONE 'America/Los_Angeles', 'YYYY-MM-DD') AS day`);
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await openClass(page);
    await openTab(page, "Assignments");
    await page.getByRole("link", { name: "New assignment" }).click();
  });
  const title = page.getByRole("textbox", { name: "Title" });
  const points = page.getByRole("spinbutton", { name: /^Points/ });
  const rules = page.getByRole("region", { name: "Rules" });
  await step(2, async () => {
    await title.fill("A letter with one clear request");
    await page.getByRole("textbox", { name: "Instructions" }).fill("Write a letter of about 150 words to a city official.\n\n- Say who you are.\n- Describe one thing you see.\n- Ask for one change.\n\nA good letter can be read in one minute.");
  });
  await step(3, async () => {
    await points.fill("10");
    // Without a time, the whole day still counts.
    await page.getByLabel(/^Due date/).fill(day);
    await expect(page.getByLabel("Time", { exact: true })).toHaveValue("23:59");
  });
  await step(4, async () => {
    await expect(rules.getByRole("checkbox", { name: "Accept late work" })).toBeChecked();
    await expect(rules.getByRole("checkbox", { name: "Allow revisions" })).toBeChecked();
  });
  const publish = page.getByRole("button", { name: "Publish assignment" });
  await expect(page.getByRole("button", { name: "Save as draft" })).toBeVisible();
  await calm(page);
  await shot(page, "set", {
    focus: [page.getByRole("link", { name: "All assignments" }), page.getByRole("region", { name: "What to do" }), rules, publish],
    height: 1400,
    pad: 30,
    marks: { 2: title, 3: points, 4: rules, 5: publish },
  });
  await step(5, async () => {
    await publish.click();
    await expect(page.getByText("Assignment published. 3 students notified.")).toBeVisible();
  });
  // The result: it's in the class, on My Hub, and in the calendar.
  expect(await notices(sql, "member_demo")).toEqual(["New assignment: A letter with one clear request"]);
  const student = await as("member_demo");
  await student.goto("/classes", { waitUntil: "networkidle" });
  await student.getByRole("region", { name: "To do" }).getByRole("link", { name: /A letter with one clear request/ }).click();
  await expect(student.getByRole("heading", { name: "Your work" })).toBeVisible();
  await student.goto(`/hub/calendar?month=${day.slice(0, 7)}`, { waitUntil: "networkidle" });
  await expect(student.getByText("A letter with one clear request").first()).toBeVisible();
  // The note: edit it later. Only a new due date sends a notification.
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await title.fill("A letter with one clear request, please");
  await page.getByRole("button", { name: "Save assignment" }).click();
  await expect(page.getByText("Assignment saved.", { exact: true })).toBeVisible();
  expect(await notices(sql, "member_demo")).toHaveLength(1);
  // The teacher hears about work that comes in. Ben needs a parent's permission first, but the teacher doesn't see why nothing comes.
  await student.goto(page.url().replace("/admin", "").replace(/\/edit$/, ""), { waitUntil: "networkidle" });
  await student.getByRole("textbox", { name: "Your work", exact: true }).fill(MAYA);
  await expect(student.getByText(/^Saved at /).first()).toBeVisible();
  await student.getByRole("button", { name: "Turn in", exact: true }).click();
  await student.getByRole("alertdialog").getByRole("button", { name: "Turn in", exact: true }).click();
  await expect(student.getByRole("heading", { name: "Turned in!" })).toBeVisible();
  expect((await notices(sql, "leader_demo"))[0]).toMatch(/^Turned in|turned in/);
  const ben = await as("waiting_demo");
  await ben.goto(student.url(), { waitUntil: "networkidle" });
  await expect(ben.getByText("You can't turn in work yet")).toBeVisible();
  await cleanUp(sql);
});

walk("grade-work", async ({ as, step, shot, sql }) => {
  await prepare(sql, { work: [{ assignment: LETTER, student: "member_demo", body: MAYA, hoursAgo: 30 }, { assignment: LETTER, student: "alumni_demo", body: AVA, hoursAgo: 4 }] });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await openClass(page);
    await expect(page.getByRole("heading", { name: "Waiting for you" })).toBeVisible();
    await page.getByRole("link", { name: "Start grading" }).click();
  });
  const work = page.getByRole("article", { name: "Work by Maya R." });
  const panel = page.getByRole("region", { name: "Score and feedback" });
  const score = panel.getByRole("spinbutton", { name: "Score" });
  const save = panel.getByRole("button", { name: "Save", exact: true });
  const giveBack = panel.getByRole("button", { name: "Return to student" });
  await step(2, async () => {
    await expect(work.getByText("Dear Councilmember,")).toBeVisible();
    await expect(page.getByText("Assignment instructions")).toBeVisible();
  });
  await step(3, async () => {
    await score.fill("9");
    await panel.getByRole("textbox", { name: "Feedback" }).fill("What worked: the nine and the fourteen seconds. I could see it right away.\n\nTry next: put your request first, so nobody can miss it.");
  });
  await calm(page);
  await shot(page, "grade", {
    focus: [page.getByRole("navigation", { name: "breadcrumb" }), work, panel],
    height: 1000,
    marks: { 3: score, 4: [save, "right"], 5: giveBack, 6: page.getByRole("link", { name: /^Grade next: Ava T\./ }) },
  });
  const student = await as("member_demo");
  const theirs = `/classes/${CLASS}/assignments/${LETTER}`;
  await step(4, async () => {
    await save.click();
    await expect(page.getByText("Saved. Only teachers can see it.")).toBeVisible();
  });
  // Saved isn't returned: the student sees nothing yet, and the overview still lists the work.
  await student.goto(theirs, { waitUntil: "networkidle" });
  await expect(student.getByRole("heading", { name: "Your work" })).toBeVisible();
  await expect(student.getByText("Turned in", { exact: true }).first()).toBeVisible();
  await expect(student.getByText("9 / 10")).toHaveCount(0);
  expect(await notices(sql, "member_demo")).toEqual([]);
  await page.goto(`/admin/classes/${CLASS}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Not returned", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /^Maya R\./ }).click();
  await step(5, async () => {
    await giveBack.click();
    await expect(page.getByText("Returned to Maya R.").first()).toBeVisible();
  });
  await student.goto(theirs, { waitUntil: "networkidle" });
  await expect(student.getByText("9 / 10").first()).toBeVisible();
  await expect(student.getByText("put your request first")).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual(["Returned: A letter with one clear request"]);
  await step(6, async () => {
    await page.getByRole("link", { name: /^Grade next: Ava T\./ }).click();
    await expect(page.getByRole("heading", { name: "Ava T." })).toBeVisible();
  });
  // The notes: leaving keeps the text, privately, with a link and with the Back button. Returned work can be corrected, and the
  // student is told.
  const saved = async () => {
    const [ava] = await sql<{ status: string; score: string }>(
      `SELECT s.status, s.score::text AS score FROM classes_submissions s JOIN "user" u ON u.id = s.user_id WHERE s.assignment_id = $1 AND u.username = 'alumni_demo'`,
      [LETTER],
    );
    return ava;
  };
  await score.fill("7");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Maya R." })).toBeVisible();
  await expect.poll(saved).toEqual({ status: "submitted", score: "7.00" });
  await page.getByRole("link", { name: /Ava T\./ }).first().click();
  await expect(page.getByRole("heading", { name: "Ava T." })).toBeVisible();
  await score.fill("8");
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  await expect(page.getByRole("heading", { name: TITLE, level: 1 })).toBeVisible();
  expect(await saved()).toEqual({ status: "submitted", score: "8.00" });
  await openTab(page, "Gradebook");
  await page.getByRole("region", { name: "Scores by student and assignment" }).getByRole("link", { name: /Open Maya R\.'s A letter with one clear request/ }).click();
  await score.fill("10");
  await panel.getByRole("button", { name: "Update returned work" }).click();
  await expect(page.getByText("Updated. Maya R. can see the change.")).toBeVisible();
  // Reading the first notice isn't needed: a newer one about the same work takes its place.
  expect(await notices(sql, "member_demo")).toEqual(["Updated feedback: A letter with one clear request"]);
  // The yellow note.
  await sql(`UPDATE classes_submissions SET flags = '{phone}' WHERE assignment_id = $1 AND user_id = (SELECT id FROM "user" WHERE username = 'alumni_demo')`, [LETTER]);
  await page.goto(`/admin/classes/${CLASS}/assignments/${LETTER}`, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Grade Ava T.'s work" }).click();
  await expect(page.getByText(/^Our filter noticed: /)).toBeVisible();
  await cleanUp(sql);
});

walk("revisions", async ({ as, step, sql }) => {
  await prepare(sql, {
    revisions: false,
    due: "date_trunc('minute', now() - interval '1 day')",
    work: [{ assignment: LETTER, student: "member_demo", body: MAYA, status: "returned", score: 7, feedback: "Put your request first.", hoursAgo: 40 }],
  });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await openClass(page);
    await openTab(page, "Assignments");
    await page.getByRole("link", { name: "A letter with one clear request" }).click();
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByRole("checkbox", { name: "Allow revisions" }).check();
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByText("Assignment saved.", { exact: true })).toBeVisible();
  });
  // The student improves the returned letter, although the due date has passed.
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}/assignments/${LETTER}`, { waitUntil: "networkidle" });
  await student.getByRole("button", { name: "Revise and turn in again", exact: true }).click();
  await student.getByRole("textbox", { name: "Your revision", exact: true }).fill("Dear Councilmember,\n\nPlease add five seconds to the crosswalk light at 8th and Pine. My little brother needs fourteen seconds, and it gives us nine.");
  await expect(student.getByText(/^Saved at /).first()).toBeVisible();
  await page.goto(`/admin/classes/${CLASS}/assignments/${LETTER}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Revising", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Open Maya R.'s work" }).click();
  await expect(page.getByText("Maya R. is revising this")).toBeVisible();
  await student.getByRole("button", { name: "Turn in again", exact: true }).click();
  await student.getByRole("alertdialog").getByRole("button", { name: "Turn in", exact: true }).click();
  await expect(student.getByRole("heading", { name: "Your revision is turned in" })).toBeVisible();
  // The old score doesn't count anymore.
  await page.goto(`/admin/classes/${CLASS}/gradebook`, { waitUntil: "networkidle" });
  const row = page.getByRole("row", { name: /Maya R\./ });
  await expect(row.getByText("To grade")).toBeVisible();
  await expect(row.getByText("70%")).toHaveCount(0);
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(2, async () => {
    await openClass(page);
    await expect(page.getByRole("heading", { name: "Waiting for you" })).toBeVisible();
    await expect(page.getByText(/^Version 2 turned in/)).toBeVisible();
    await expect(page.getByText("Late", { exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Start grading" }).click();
  });
  const panel = page.getByRole("region", { name: "Score and feedback" });
  await step(3, async () => {
    await expect(panel.getByRole("spinbutton", { name: "Score" })).toHaveValue("");
    await panel.getByText("What you gave the last version").click();
    await panel.getByRole("button", { name: "Start from this" }).click();
    await expect(panel.getByRole("spinbutton", { name: "Score" })).toHaveValue("7");
  });
  // Until it's returned, the student doesn't see the old score anymore.
  await student.reload({ waitUntil: "networkidle" });
  await expect(student.getByRole("heading", { name: "Your work" })).toBeVisible();
  await expect(student.getByText("7 / 10")).toHaveCount(0);
  await step(4, async () => {
    await panel.getByRole("spinbutton", { name: "Score" }).fill("10");
    await panel.getByRole("button", { name: "Return to student" }).click();
    await expect(page.getByText("Returned to Maya R.").first()).toBeVisible();
  });
  await student.reload({ waitUntil: "networkidle" });
  await expect(student.getByText("10 / 10").first()).toBeVisible();
  await cleanUp(sql);
});

walk("more-time", async ({ as, step, sql }) => {
  await prepare(sql, { due: "date_trunc('minute', now() - interval '2 days')", work: [{ assignment: LETTER, student: "member_demo", body: MAYA, hoursAgo: 20, late: true }] });
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${THURSDAY} AT TIME ZONE 'America/Los_Angeles', 'YYYY-MM-DD') AS day`);
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await openClass(page);
    await openTab(page, "Assignments");
    await page.getByRole("link", { name: "A letter with one clear request" }).click();
    await expect(page.getByText("Turned in late")).toBeVisible();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByLabel(/^Due date/).fill(day);
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByText("Assignment saved. 3 students notified.")).toBeVisible();
  });
  expect(await notices(sql, "alumni_demo")).toEqual(["New due date: A letter with one clear request"]);
  // Work that is on time now isn't late anymore.
  await expect(page.getByText("Turned in", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("Turned in late")).toHaveCount(0);
  await step(3, async () => {
    await page.getByRole("button", { name: "Close assignment" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Close assignment" }).click();
    await expect(page.getByText("Assignment closed. You can still grade what's turned in.")).toBeVisible();
  });
  const student = await as("alumni_demo");
  await student.goto(`/classes/${CLASS}/assignments/${LETTER}`, { waitUntil: "networkidle" });
  await expect(student.getByRole("heading", { name: "Instructions" })).toBeVisible();
  await expect(student.getByRole("button", { name: "Turn in", exact: true })).toHaveCount(0);
  expect(await notices(sql, "alumni_demo")).toHaveLength(1);
  // The notes: grading still works, and it can be opened again.
  await expect(page.getByRole("link", { name: "Start grading" })).toBeVisible();
  await page.getByRole("button", { name: "Reopen assignment" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reopen assignment" }).click();
  await expect(page.getByText("Assignment reopened. Students can turn in work again.")).toBeVisible();
  await cleanUp(sql);
});

walk("gradebook", async ({ as, step, shot, sql }) => {
  await prepare(sql, {
    more: true,
    work: [
      { assignment: SPEECH, student: "member_demo", body: MAYA, status: "returned", score: 18, feedback: "Clear and calm.", hoursAgo: 140 },
      { assignment: SPEECH, student: "alumni_demo", body: AVA, status: "returned", score: 16, feedback: "Good pace.", hoursAgo: 141 },
      { assignment: REFLECTION, student: "alumni_demo", body: AVA, score: 4, feedback: "Honest and specific.", hoursAgo: 60, graded: true },
      { assignment: REFLECTION, student: "member_demo", body: MAYA, status: "returned", score: 5, feedback: "Lovely.", hoursAgo: 61 },
      { assignment: LETTER, student: "member_demo", body: MAYA, hoursAgo: 20 },
    ],
  });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await openClass(page);
    await openTab(page, "Gradebook");
    await expect(page.getByRole("heading", { name: "Gradebook" })).toBeVisible();
  });
  const table = page.getByRole("region", { name: "Scores by student and assignment" });
  const average = table.getByRole("columnheader", { name: "Average", exact: true });
  const toGrade = table.getByRole("link", { name: /Open Maya R\.'s A letter with one clear request/ });
  const dotted = table.getByRole("link", { name: /^4, graded, not returned/i });
  const download = page.getByRole("link", { name: "Download CSV" });
  await step(2, async () => {
    // 18 of 20 and 5 of 5 points; the letter isn't graded yet.
    await expect(average).toBeVisible();
    await expect(table.getByRole("row", { name: /Maya R\./ }).getByText("92%")).toBeVisible();
    // 16 of 20: the saved 4 points don't count before they are returned.
    await expect(table.getByRole("row", { name: /Ava T\./ }).getByText("80%")).toBeVisible();
    await expect(dotted).toBeVisible();
    await expect(table.getByText("Missing").first()).toBeVisible();
  });
  await expect(toGrade).toHaveText("To grade");
  await shot(page, "gradebook", { focus: [page.getByRole("heading", { name: "Gradebook" }), download, table, page.getByText(/^Dotted scores are saved/)], marks: { 2: [average, "above"], 3: [toGrade, "right"], 4: download } });
  await step(3, async () => {
    await toGrade.click();
    await expect(page.getByRole("article", { name: "Work by Maya R." })).toBeVisible();
    await page.goBack();
  });
  await step(4, async () => {
    const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
    expect(file.suggestedFilename()).toMatch(/^gradebook-write-to-your-representative-\d{4}-\d\d-\d\d\.csv$/);
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
    const csv = Buffer.concat(chunks).toString("utf8");
    expect(csv).toContain("Maya R.,member_demo");
    expect(csv).not.toContain("@");
    // Ava's saved score isn't in it.
    expect(csv.split(/\r?\n/).find((line) => line.startsWith("Ava T."))).toMatch(/^Ava T\.,alumni_demo,16,,?,?80/);
  });
  // The note: on a phone, the tab is out of sight until you swipe.
  const phone = await as("leader_demo", { phone: true });
  await phone.goto(`/admin/classes/${CLASS}`, { waitUntil: "networkidle" });
  await expect(tab(phone, "Gradebook")).not.toBeInViewport({ ratio: 1 });
  await cleanUp(sql);
});
