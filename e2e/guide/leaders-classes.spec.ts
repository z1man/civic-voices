import { expect, walk, type Page, type Sql } from "./walk";

const CLASS = "d0d20000-0000-4000-8000-000000000001";
const SESSION = "d0d20000-0000-4000-8000-000000000011";
const TITLE = "Letters That Change Things";
const CODE = "TREES4";
/** The last full quarter of an hour: always today, even late in the evening. */
const JUST_NOW = "date_bin('15 minutes', now(), timestamptz '2026-01-01')";
/** Next Thursday at 4 PM, club time. */
const THURSDAY = "((date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') + interval '10 days 16 hours') AT TIME ZONE 'America/Los_Angeles')";

type Setup = { status?: "draft" | "active" | "archived"; students?: string[]; session?: string };

/** leader_demo's class. `session` is when its session starts (SQL). */
async function prepare(sql: Sql, { status = "active", students = ["member_demo", "alumni_demo", "waiting_demo"], session }: Setup = {}) {
  await cleanUp(sql);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'classes:%'`);
  await sql(
    `INSERT INTO classes_classes (id, title, summary, emoji, tone, status, enrollment, join_code, capacity, schedule_note, location, created_by)
     SELECT $1, $2, 'Write a letter to a city official, and learn how to make one clear request.', 'writing-hand', 'berry', $3, 'code', $4, 12, 'Thursdays, 4:00–5:00 PM', 'Room 118', id FROM "user" WHERE username = 'leader_demo'`,
    [CLASS, TITLE, status, CODE],
  );
  await sql(
    `INSERT INTO classes_members (id, class_id, user_id, role)
     SELECT gen_random_uuid()::text, $1, id, CASE username WHEN 'leader_demo' THEN 'teacher' ELSE 'student' END FROM "user" WHERE username = 'leader_demo' OR username = ANY($2)`,
    [CLASS, students],
  );
  if (session) {
    await sql(
      `INSERT INTO classes_sessions (id, class_id, title, starts_at, ends_at, plan, status)
       VALUES ($1, $2, 'One clear request', ${session}, ${session} + interval '1 hour', E'1. Read two real letters\\n2. Find the request in each one\\n3. Write yours in a single sentence', 'scheduled')`,
      [SESSION, CLASS],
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

/** The tabs of the class. */
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: `${TITLE} sections` }).getByRole("link", { name });

/** Nothing is selected in a picture, so only the numbers stand out. */
const calm = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

walk("create-class", async ({ as, step, sql }) => {
  await cleanUp(sql);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'classes:%'`);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Classes" }).click();
    await page.getByRole("link", { name: "New class" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill(TITLE);
    await page.getByRole("textbox", { name: "Short summary" }).fill("Write a letter to a city official, and learn how to make one clear request.");
  });
  await step(3, async () => {
    await expect(page.getByRole("heading", { name: "Who can join" })).toBeVisible();
    await page.getByRole("radio", { name: /^Open to every member/ }).check();
    await page.getByRole("radio", { name: /^Added by a teacher/ }).check();
    await page.getByRole("radio", { name: /^Join with a code/ }).check();
  });
  await step(4, async () => {
    await page.getByRole("textbox", { name: /^Schedule/ }).fill("Thursdays, 4:00–5:00 PM");
    await page.getByRole("textbox", { name: /^Place/ }).fill("Room 118");
    await expect(page.getByRole("textbox", { name: /^Online room/ })).toBeVisible();
  });
  // The note: a class can follow a course.
  await expect(page.getByRole("heading", { name: "Follow a course" })).toBeVisible();
  await page.getByRole("combobox", { name: /^Course/ }).selectOption({ index: 1 });
  await step(5, () => page.getByRole("button", { name: "Create draft class" }).click());
  await expect(page.getByRole("heading", { name: "Get the class ready" })).toBeVisible();
  await tab(page, "Materials").click();
  await expect(page.getByRole("heading", { name: "For the whole class" })).toBeVisible();
  // It waits under "Draft", and only its teachers see it: its own page is closed to members.
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: "Speak Up: Public Speaking Lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: TITLE, exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: /^Draft/ }).click();
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  const [{ id }] = await sql<{ id: string }>(`SELECT id FROM classes_classes WHERE title = $1`, [TITLE]);
  const member = await as("member_demo");
  await member.goto(`/classes/${id}`, { waitUntil: "networkidle" });
  await expect(member.getByText(TITLE)).toHaveCount(0);
  // The note: everything can be changed later, except the course. More courses are added as material.
  await tab(page, "Settings").click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(TITLE);
  await expect(page.getByRole("button", { name: "Save details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Follow a course" })).toHaveCount(0);
  await tab(page, "Materials").click();
  await page.getByRole("link", { name: "Add material" }).first().click();
  await expect(page.getByText("A self-paced course")).toBeVisible();
  await cleanUp(sql);
});

walk("add-sessions", async ({ as, step, shot, sql }) => {
  await prepare(sql, { status: "draft" });
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Classes" }).click();
    await expect(page.getByRole("link", { name: /^Draft/ })).toBeVisible();
    await expect(page.getByRole("link", { name: TITLE, exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: /^Draft/ }).click();
    await page.getByRole("link", { name: TITLE, exact: true }).click();
    await tab(page, "Sessions").click();
    await page.getByRole("button", { name: "Add sessions" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Add sessions" });
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${THURSDAY} AT TIME ZONE 'America/Los_Angeles', 'YYYY-MM-DD') AS day`);
  await step(2, async () => {
    await dialog.getByRole("textbox", { name: "Title" }).fill("Letter workshop");
    await dialog.getByLabel("Date", { exact: true }).fill(day);
    await dialog.getByLabel("Starts").fill("16:00");
    await dialog.getByLabel("Ends").fill("17:00");
  });
  const weekly = dialog.getByRole("checkbox", { name: "Repeat every week" });
  const weeks = dialog.getByRole("spinbutton", { name: "Number of weeks" });
  await step(3, async () => {
    await weekly.check();
    await weeks.fill("6");
    await expect(dialog.getByText("This adds 6 sessions")).toBeVisible();
  });
  const add = dialog.getByRole("button", { name: "Add 6 sessions" });
  await calm(page);
  await shot(page, "sessions", { focus: dialog, pad: 12, height: 960, marks: { 2: dialog.getByRole("textbox", { name: "Title" }), 3: weekly, 4: [add, "right"] } });
  await step(4, async () => {
    await add.click();
    await expect(dialog).toBeHidden();
    // One session instead of a series.
    await page.getByRole("button", { name: "Add sessions" }).click();
    await dialog.getByRole("textbox", { name: "Title" }).fill("Read our letters out loud");
    await dialog.getByRole("button", { name: "Add session", exact: true }).click();
    await expect(dialog).toBeHidden();
  });
  await step(5, async () => {
    await page.getByRole("link", { name: "Letter workshop 1" }).click();
    await page.getByRole("textbox", { name: "Plan" }).fill("1. Read two real letters\n2. Find the request in each one\n\nBring a topic you care about.");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByText("Plan saved.")).toBeVisible();
  });
  // The result and the notes: students see the sessions and the plan, and nobody was notified.
  await sql(`UPDATE classes_classes SET status = 'active' WHERE id = $1`, [CLASS]);
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}/sessions`, { waitUntil: "networkidle" });
  await expect(student.getByRole("link", { name: /Letter workshop 6/ })).toBeVisible();
  await student.getByRole("link", { name: /Letter workshop 1/ }).first().click();
  await expect(student.getByText("Bring a topic you care about.")).toBeVisible();
  await expect(student.getByText("Room 118").first()).toBeVisible();
  await student.goto(`/hub/calendar?month=${day.slice(0, 7)}`, { waitUntil: "networkidle" });
  await expect(student.getByText("Letter workshop 1").first()).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual([]);
  await cleanUp(sql);
});

walk("invite-students", async ({ as, step, shot, sql }) => {
  await prepare(sql, { status: "draft", students: ["waiting_demo"], session: THURSDAY });
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Classes" }).click();
    await page.getByRole("link", { name: /^Draft/ }).click();
    await page.getByRole("link", { name: TITLE, exact: true }).click();
  });
  await step(2, async () => {
    await page.getByRole("button", { name: "Publish class" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Publish class" }).click();
    await expect(page.getByText("Active", { exact: true })).toBeVisible();
  });
  const copy = page.getByRole("button", { name: "Copy join link" });
  const show = page.getByRole("button", { name: "Show on screen" });
  const invite = page.getByRole("region", { name: "Invite students" });
  await calm(page);
  await shot(page, "invite", {
    focus: [page.getByRole("heading", { name: TITLE, level: 1 }), page.getByRole("navigation", { name: `${TITLE} sections` }), invite],
    pad: 16,
    height: 940,
    marks: { 3: copy, 4: show, 5: [tab(page, "People"), "above"] },
  });
  await step(3, async () => {
    await expect(page.getByRole("heading", { name: "Invite students" })).toBeVisible();
    await copy.click();
    await expect(page.getByText("Join link copied.")).toBeVisible();
  });
  await step(4, async () => {
    await show.click();
    const screen = page.getByRole("dialog", { name: TITLE });
    await expect(screen.getByRole("img", { name: /^QR code/ })).toBeVisible();
    await expect(screen.getByText(CODE)).toBeVisible();
    await screen.getByRole("button", { name: "Close" }).click();
  });
  await step(5, async () => {
    await tab(page, "People").click();
    await page.getByRole("button", { name: "Add a student" }).click();
    const dialog = page.getByRole("dialog", { name: "Add students" });
    await dialog.getByRole("searchbox", { name: "Name or username" }).fill("Maya");
    await dialog.getByRole("button", { name: "Add Maya R." }).click();
    await expect(dialog.getByText("In the class")).toBeVisible();
    await page.keyboard.press("Escape");
  });
  // The link works: another student joins with it, and the teacher isn't told.
  const student = await as("alumni_demo");
  await student.goto(`/classes/join?code=${CODE}`, { waitUntil: "networkidle" });
  await student.getByRole("button", { name: "Join this class" }).click();
  await expect(student.getByText("You're in!")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  for (const name of ["Maya R.", "Ava T.", "Ben S."]) await expect(page.getByText(name).first()).toBeVisible();
  expect(await notices(sql, "leader_demo")).toEqual([]);
  // Students a teacher added get a notification: when they are added, or when the class is published.
  expect(await notices(sql, "member_demo")).toEqual([`You're in ${TITLE}`]);
  expect(await notices(sql, "waiting_demo")).toEqual([`${TITLE} is open`]);
  await expect(page.getByRole("button", { name: "Add a co-teacher" })).toBeVisible();
  // A new code replaces the old one, and everyone stays in.
  await tab(page, "Overview").click();
  await page.getByRole("button", { name: "New code" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Make a new code" }).click();
  await expect(page.getByText("New code ready. The old one doesn't work anymore.")).toBeVisible();
  const [{ code, members }] = await sql<{ code: string; members: number }>(
    `SELECT join_code AS code, (SELECT count(*)::int FROM classes_members WHERE class_id = c.id) AS members FROM classes_classes c WHERE id = $1`,
    [CLASS],
  );
  expect(code).not.toBe(CODE);
  expect(members).toBe(4);
  // With "Added by a teacher", there is nothing to share.
  await sql(`UPDATE classes_classes SET enrollment = 'closed' WHERE id = $1`, [CLASS]);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Invite students" }).or(page.getByText(/Only teachers can add students/)).first()).toBeVisible();
  await expect(copy).toHaveCount(0);
  await expect(show).toHaveCount(0);
  await cleanUp(sql);
});

walk("take-attendance", async ({ as, step, shot, sql }) => {
  await prepare(sql, { session: JUST_NOW });
  await sql(`UPDATE classes_sessions SET online_url = 'https://meet.example.org/letters' WHERE id = $1`, [SESSION]);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Classes" }).click();
    await page.getByRole("region", { name: "Today" }).getByRole("link", { name: /^Take attendance for One clear request/ }).click();
    await expect(page.getByRole("heading", { name: "One clear request" })).toBeVisible();
  });
  await step(2, async () => {
    const room = page.getByRole("link", { name: /^Online room at meet\.example\.org/ });
    await expect(room).toHaveAttribute("href", "https://meet.example.org/letters");
    await expect(room).toHaveAttribute("target", "_blank");
  });
  const attendance = page.getByRole("region", { name: "Attendance" });
  const late = attendance.getByRole("group", { name: "Attendance for Maya R." }).getByRole("button", { name: "Late" });
  const everyone = attendance.getByRole("button", { name: "Mark everyone present" });
  await step(3, async () => {
    for (const status of ["Late", "Excused", "Absent"]) await expect(attendance.getByRole("button", { name: status }).first()).toBeVisible();
    await late.click();
    await expect(late).toHaveAttribute("aria-pressed", "true");
    await expect(everyone).toBeEnabled();
  });
  await calm(page);
  await shot(page, "attendance", { focus: attendance, height: 1000, marks: { 3: attendance.getByRole("group", { name: "Attendance for Maya R." }), 4: everyone } });
  await step(4, async () => {
    await everyone.click();
    await expect(page.getByText("2 students marked present.")).toBeVisible();
    await expect(late).toHaveAttribute("aria-pressed", "true");
  });
  // Later, when the class is over.
  await sql(`UPDATE classes_sessions SET starts_at = now() - interval '70 minutes', ends_at = now() - interval '10 minutes' WHERE id = $1`, [SESSION]);
  await page.reload({ waitUntil: "networkidle" });
  await step(5, async () => {
    await page.getByRole("textbox", { name: "Recap" }).fill("We read two real letters and found the one sentence that asks for something.\n\nFor next week, write your request in a single sentence.");
    await page.getByRole("button", { name: "Save recap" }).click();
    await expect(page.getByText("Recap saved.")).toBeVisible();
  });
  // The notes: marks can be corrected and cleared, and students see only their own.
  await attendance.getByRole("group", { name: "Attendance for Ben S." }).getByRole("button", { name: "Excused" }).click();
  await expect(attendance.getByRole("group", { name: "Attendance for Ben S." }).getByRole("button", { name: "Excused" })).toHaveAttribute("aria-pressed", "true");
  await late.click();
  await expect(late).toHaveAttribute("aria-pressed", "false");
  const student = await as("alumni_demo");
  await student.goto(`/classes/${CLASS}/sessions/${SESSION}`, { waitUntil: "networkidle" });
  await expect(student.getByRole("heading", { name: "Recap" })).toBeVisible();
  await expect(student.getByText("Present", { exact: true })).toBeVisible();
  await expect(student.getByText("Excused", { exact: true })).toHaveCount(0);
  // The next day, the session isn't under "Today" anymore.
  await sql(`UPDATE classes_sessions SET starts_at = starts_at - interval '1 day', ends_at = ends_at - interval '1 day' WHERE id = $1`, [SESSION]);
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  await tab(page, "Sessions").click();
  await page.getByRole("link", { name: /^Past/ }).click();
  await page.getByRole("link", { name: /One clear request/ }).first().click();
  await expect(attendance.getByRole("group", { name: "Attendance for Ben S." }).getByRole("button", { name: "Excused" })).toHaveAttribute("aria-pressed", "true");
  await cleanUp(sql);
});

walk("post-update", async ({ as, step, sql }) => {
  await prepare(sql, { session: THURSDAY });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: TITLE, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Class updates" })).toBeVisible();
    await page.getByRole("button", { name: "Write an update" }).click();
  });
  await step(2, () => page.getByRole("textbox", { name: "New update" }).fill("Please bring one thing on your street that you would like to change. A photo helps."));
  await step(3, async () => {
    await page.getByRole("button", { name: "Post update" }).click();
    await expect(page.getByText("Update posted. 3 students notified.")).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual([`New update in ${TITLE}`]);
  // The notes: pin it, and correct it without another notification.
  await page.getByRole("button", { name: "Pin", exact: true }).click();
  await expect(page.getByText("Pinned", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: "Edit update" }).fill("Please bring one thing on your street that you would like to change. A drawing is fine, too.");
  await page.getByRole("button", { name: "Save update" }).click();
  await expect(page.getByText("Update saved.")).toBeVisible();
  expect(await notices(sql, "member_demo")).toHaveLength(1);
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}`, { waitUntil: "networkidle" });
  await expect(student.getByText("A drawing is fine, too.")).toBeVisible();
  await cleanUp(sql);
});

walk("add-materials", async ({ as, step, shot, sql }) => {
  await prepare(sql, { session: THURSDAY });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: TITLE, exact: true }).click();
    await tab(page, "Materials").click();
    await page.getByRole("link", { name: "Add material" }).click();
  });
  const kinds = page.getByRole("group", { name: "What do you want to add?" });
  await step(2, async () => {
    for (const kind of ["Link", "Lesson", "Quiz", "Handout"]) await kinds.getByRole("radio", { name: new RegExp(`^${kind}`) }).check({ force: true });
  });
  const session = page.getByRole("combobox", { name: /^Session/ });
  const add = page.getByRole("button", { name: "Add material" });
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill("How a letter to the city works");
    await page.getByRole("textbox", { name: "Handout", exact: true }).fill("A good letter has three parts:\n\n1. Say who you are, in one sentence.\n2. Describe what you see, with one example.\n3. Ask for one thing, and say thank you.");
    await page.getByRole("textbox", { name: /^Note for students/ }).fill("Read this before you write your first draft.");
    await session.selectOption({ index: 1 });
  });
  await calm(page);
  await shot(page, "materials", {
    focus: [page.getByRole("link", { name: "All materials" }), page.getByRole("region", { name: "Handout" }), add],
    pad: 30,
    height: 1340,
    marks: { 2: kinds, 3: page.getByRole("textbox", { name: "Title" }), 4: add },
  });
  await step(4, async () => {
    await add.click();
    await expect(page.getByRole("link", { name: "How a letter to the city works", exact: true })).toBeVisible();
  });
  // The result and the notes.
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}/materials`, { waitUntil: "networkidle" });
  await expect(student.getByText("How a letter to the city works")).toBeVisible();
  await student.goto(`/classes/${CLASS}/sessions/${SESSION}`, { waitUntil: "networkidle" });
  await expect(student.getByText("How a letter to the city works")).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual([]);
  await expect(page.getByRole("link", { name: "Edit How a letter to the city works" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete How a letter to the city works" })).toBeVisible();
  // On a phone, the tab is out of sight until you swipe.
  const phone = await as("leader_demo", { phone: true });
  await phone.goto(`/admin/classes/${CLASS}`, { waitUntil: "networkidle" });
  await expect(tab(phone, "Sessions")).toBeInViewport({ ratio: 1 });
  await expect(tab(phone, "Materials")).not.toBeInViewport();
  await cleanUp(sql);
});

walk("change-session", async ({ as, step, sql }) => {
  await prepare(sql, { session: THURSDAY });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: TITLE, exact: true }).click();
    await tab(page, "Sessions").click();
    await page.getByRole("link", { name: "One clear request" }).click();
  });
  await step(2, async () => {
    const details = page.getByRole("region", { name: "Details" });
    await details.getByLabel("Starts").fill("16:30");
    await details.getByLabel("Ends").fill("17:30");
    await details.getByRole("textbox", { name: /^Place/ }).fill("School library");
    await details.getByRole("button", { name: "Save session" }).click();
    await expect(page.getByText("Session saved. 3 students notified.")).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual(["Moved: One clear request"]);
  await step(3, async () => {
    await page.getByRole("button", { name: "Cancel session" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Reason students will see" }).fill("The library is closed that day. We'll meet again next Thursday.");
    await dialog.getByRole("button", { name: "Cancel session" }).click();
    await expect(page.getByText("This session is cancelled.")).toBeVisible();
  });
  const [notice] = await sql<{ title: string; body: string }>(
    `SELECT n.title, n.body FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = 'member_demo' AND n.type = 'class_session_cancelled' AND n.href LIKE '%' || $1 || '%'`,
    [CLASS],
  );
  expect(notice.title).toMatch(/^Cancelled: One clear request on /);
  expect(notice.body).toContain("The library is closed that day.");
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}/sessions`, { waitUntil: "networkidle" });
  await expect(student.getByText("One clear request").first()).toBeVisible();
  await expect(student.getByText("Cancelled", { exact: true }).first()).toBeVisible();
  // The notes: undo it, change the title without a notification, or delete a mistake.
  await page.getByRole("button", { name: "Restore session" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore session" }).click();
  await expect(page.getByText("Session restored. 3 students notified.")).toBeVisible();
  await page.getByRole("region", { name: "Details" }).getByRole("textbox", { name: "Title" }).fill("One clear request, one page");
  await page.getByRole("region", { name: "Details" }).getByRole("textbox", { name: /^Online room/ }).fill("https://meet.example.org/letters");
  await page.getByRole("region", { name: "Details" }).getByRole("button", { name: "Save session" }).click();
  await expect(page.getByText("Session saved.", { exact: true })).toBeVisible();
  const before = await notices(sql, "member_demo");
  await page.getByRole("button", { name: "Delete session" }).click();
  await expect(page.getByRole("alertdialog").getByText(/Students aren't told\./)).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete session" }).click();
  await expect(page.getByText("Session deleted.")).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual(before);
  await cleanUp(sql);
});

walk("end-class", async ({ as, step, sql }) => {
  await prepare(sql, { session: "(now() - interval '7 days')", students: ["member_demo"] });
  const page = await as("leader_demo");
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: TITLE, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Class status" })).toBeVisible();
    await page.getByRole("button", { name: "Archive class" }).click();
  });
  await step(2, () => page.getByRole("alertdialog").getByRole("button", { name: "Archive class" }).click());
  await expect(page.getByText("This class is archived, so it's read-only.")).toBeVisible();
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /^Archived/ }).click();
  await expect(page.getByRole("link", { name: TITLE, exact: true })).toBeVisible();
  // Students can look back; nobody can join.
  const student = await as("member_demo");
  await student.goto(`/classes/${CLASS}/sessions/${SESSION}`, { waitUntil: "networkidle" });
  await expect(student.getByRole("heading", { name: "One clear request" })).toBeVisible();
  const late = await as("alumni_demo");
  await late.goto(`/classes/join?code=${CODE}`, { waitUntil: "networkidle" });
  await expect(late.getByRole("heading", { name: "Join a class" })).toBeVisible();
  await expect(late.getByRole("button", { name: "Join this class" })).toHaveCount(0);
  // The notes: reopen it, or delete a class that was a mistake.
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  await page.getByRole("button", { name: "Reopen class" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reopen class" }).click();
  await expect(page.getByText("Active", { exact: true })).toBeVisible();
  await tab(page, "Settings").click();
  await page.getByRole("button", { name: "Delete class" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Type the class title to confirm" }).fill(TITLE);
  await dialog.getByRole("button", { name: "Delete class" }).click();
  await expect(page.getByText("Class deleted.")).toBeVisible();
  await cleanUp(sql);
});
