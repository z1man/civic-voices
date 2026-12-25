import { expect, walk, type Page, type Sql } from "./walk";

const SPEAKER = "Guest speaker: how a city budget works";
const PRACTICE = "Practice debate";
const WORKSHOP = "Speech workshop";
const TODAY = "(now() AT TIME ZONE 'America/Los_Angeles')::date";
/** Thursdays, because the regular meetings are on Tuesdays. */
const NEXT_THURSDAY = "(date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') + interval '10 days')::date";
const LAST_THURSDAY = "(date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') - interval '4 days')::date";

async function cleanUp(sql: Sql) {
  await sql(`DELETE FROM notifications WHERE type LIKE 'meeting%'`);
  await sql(`DELETE FROM meetings_meetings WHERE kind = 'special' AND title = ANY($1)`, [[SPEAKER, PRACTICE, WORKSHOP]]);
  // On a Tuesday, the workshop took the place of the regular meeting.
  await sql(
    `UPDATE meetings_meetings m SET title = r.title, location = r.location, starts_at = (m.date::date + r.starts) AT TIME ZONE 'America/Los_Angeles', ends_at = (m.date::date + r.ends) AT TIME ZONE 'America/Los_Angeles'
     FROM (SELECT title, location, (starts_at AT TIME ZONE 'America/Los_Angeles')::time AS starts, (ends_at AT TIME ZONE 'America/Los_Angeles')::time AS ends FROM meetings_meetings WHERE kind = 'regular' AND title <> $1 LIMIT 1) r
     WHERE m.kind = 'regular' AND m.title = $1`,
    [WORKSHOP],
  );
  await sql(`DELETE FROM meetings_attendance WHERE meeting_id IN (SELECT id FROM meetings_meetings WHERE date = ${TODAY}::text)`);
  await sql(`UPDATE meetings_meetings SET code = NULL, check_in_opened_at = NULL, check_in_closes_at = NULL WHERE date = ${TODAY}::text`);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'meetings:%'`);
}

/** A special meeting from 4:20 to 5:20 PM. Two people want to come, and one can't. */
async function meeting(sql: Sql, day: string, title: string): Promise<{ id: string; date: string }> {
  await cleanUp(sql);
  const [row] = await sql<{ id: string; date: string }>(
    `INSERT INTO meetings_meetings (id, date, kind, title, starts_at, ends_at, location)
     VALUES (gen_random_uuid()::text, ${day}::text, 'special', $1, (${day} + time '16:20') AT TIME ZONE 'America/Los_Angeles', (${day} + time '17:20') AT TIME ZONE 'America/Los_Angeles', 'School library')
     RETURNING id, date`,
    [title],
  );
  await sql(
    `INSERT INTO meetings_rsvps (id, meeting_id, user_id, response)
     SELECT gen_random_uuid()::text, $1, id, CASE username WHEN 'member_demo' THEN 'going' WHEN 'alumni_demo' THEN 'maybe' ELSE 'not_going' END FROM "user" WHERE username IN ('member_demo', 'alumni_demo', 'waiting_demo')`,
    [row.id],
  );
  return row;
}

/** Titles of a person's notifications about meetings, newest first. */
async function notices(sql: Sql, username: string): Promise<string[]> {
  const rows = await sql<{ title: string }>(`SELECT n.title FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = $1 AND n.type LIKE 'meeting%' ORDER BY n.created_at DESC`, [username]);
  return rows.map((row) => row.title);
}

const consoleLink = (page: Page) => page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Meetings" });
const calm = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

walk("prepare", async ({ as, step, shot, sql }) => {
  const { date } = await meeting(sql, NEXT_THURSDAY, SPEAKER);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("link", { name: SPEAKER }).click();
  });
  const agenda = page.getByRole("textbox", { name: "Agenda" });
  const save = page.getByRole("button", { name: "Save agenda" });
  const heading = page.getByRole("heading", { name: "Agenda & minutes" });
  await step(2, async () => {
    await expect(heading).toBeVisible();
    await agenda.fill("1. Hello, and one question from everyone (10 minutes)\n2. Our guest: where the money of a city goes (20 minutes)\n3. In pairs: plan a budget for one park (25 minutes)\n4. What comes next (5 minutes)");
  });
  await calm(page);
  await shot(page, "agenda", { focus: [heading, agenda.locator("xpath=ancestor::form")], pad: 30, height: 900, marks: { 2: agenda, 3: save } });
  await step(3, async () => {
    await save.click();
    await expect(page.getByText("Agenda saved.")).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual([]);
  await step(4, async () => {
    await expect(page.getByRole("heading", { name: "Reminder" })).toBeVisible();
    await page.getByRole("button", { name: /^Send reminder/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send reminder" }).click();
    await expect(page.getByText("Reminder sent to 2 members.")).toBeVisible();
  });
  // The result: only people who are going or might come are reminded, and everyone can read the agenda.
  expect((await notices(sql, "alumni_demo"))[0]).toContain(`Reminder: ${SPEAKER}`);
  expect(await notices(sql, "waiting_demo")).toEqual([]);
  const member = await as("member_demo");
  await member.goto(`/meetings/${date}`, { waitUntil: "networkidle" });
  await expect(member.getByRole("region", { name: "Agenda" }).getByText("Our guest: where the money of a city goes (20 minutes)")).toBeVisible();
  // The notes: a new place is sent to the same people.
  await page.getByLabel("Location").fill("Room 118");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved. 2 members who RSVP'd were told.")).toBeVisible();
  expect((await notices(sql, "member_demo"))[0]).toMatch(/^New place for /);
  // Without an answer from anyone, there is no button.
  await sql(`UPDATE meetings_meetings SET reminder_sent_at = NULL WHERE date = $1`, [date]);
  await sql(`DELETE FROM meetings_rsvps WHERE meeting_id = (SELECT id FROM meetings_meetings WHERE date = $1)`, [date]);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(/^Nobody has answered “Going” or “Maybe” yet\./)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Send reminder/ })).toHaveCount(0);
  await cleanUp(sql);
});

walk("check-in", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  await sql(
    `INSERT INTO meetings_meetings (id, date, kind, title, starts_at, ends_at, location) VALUES (gen_random_uuid()::text, ${TODAY}::text, 'special', $1, date_bin('5 minutes', now() - interval '5 minutes', timestamptz '2026-01-01'), date_bin('5 minutes', now() + interval '55 minutes', timestamptz '2026-01-01'), 'School library')
     ON CONFLICT (date) DO UPDATE SET title = EXCLUDED.title, starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, location = EXCLUDED.location, status = 'scheduled'`,
    [WORKSHOP],
  );
  const today = () => sql<{ code: string }>(`SELECT code FROM meetings_meetings WHERE date = ${TODAY}::text`);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("region", { name: WORKSHOP }).getByRole("link", { name: "Open check-in" }).click();
  });
  await step(2, async () => {
    await expect(page.getByRole("radiogroup", { name: "Keep it open for" })).toBeVisible();
    await page.getByText("30 min", { exact: true }).click();
    await page.getByRole("button", { name: "Open check-in" }).click();
    await expect(page.getByText("Check-in is open for 30 minutes.")).toBeVisible();
  });
  const [{ code }] = await today();
  const screen = page.getByRole("dialog");
  const exit = screen.getByRole("button", { name: "Exit" });
  await step(3, async () => {
    await page.getByRole("button", { name: "Projector view" }).click();
    await expect(screen.getByRole("img", { name: /QR code/ })).toBeVisible();
  });
  await calm(page);
  await shot(page, "projector", { marks: { 4: exit } });
  const member = await as("member_demo", { phone: true });
  await member.goto("/meetings", { waitUntil: "networkidle" });
  await member.getByRole("link", { name: "Check in now" }).first().click();
  await member.getByRole("textbox", { name: "Check-in code" }).pressSequentially(code);
  await member.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(member.getByRole("heading", { name: "You're checked in!" })).toBeVisible();
  await expect(screen.getByText("Maya R.")).toHaveCount(0);
  await step(4, () => exit.click());
  // The notes: closing it early, and a new code for people who come late.
  await page.getByRole("button", { name: "Close check-in" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Close check-in" }).click();
  await page.getByRole("button", { name: "Open again" }).click();
  await expect(page.getByRole("button", { name: "Projector view" })).toBeVisible();
  expect((await today())[0].code).not.toBe(code);
  await cleanUp(sql);
});

walk("attendance", async ({ as, step, shot, sql }) => {
  const { id } = await meeting(sql, LAST_THURSDAY, PRACTICE);
  await sql(`INSERT INTO meetings_attendance (id, meeting_id, user_id, method, checked_in_at) SELECT gen_random_uuid()::text, $1, id, 'code', (${LAST_THURSDAY} + time '16:24') AT TIME ZONE 'America/Los_Angeles' FROM "user" WHERE username IN ('member_demo', 'leader_demo')`, [id]);
  const page = await as("leader_demo");
  await page.goto("/admin/meetings", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: /^Past/ }).click();
    await page.getByRole("link", { name: PRACTICE }).click();
  });
  const attendance = page.getByRole("region", { name: "Attendance" });
  const find = attendance.getByRole("searchbox", { name: "Find a member" });
  const mark = attendance.getByRole("button", { name: "Mark present: Ava T." });
  await expect(mark).toBeVisible();
  await attendance.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 100));
  await shot(page, "attendance", { focus: attendance, height: 1150, marks: { 2: find, 3: [mark, "above"] } });
  await step(2, async () => {
    await expect(attendance.getByRole("heading", { name: "Attendance" })).toBeVisible();
    await find.fill("Ava");
    await expect(attendance.getByText("Maya R.")).toHaveCount(0);
  });
  await step(3, async () => {
    await mark.click();
    await expect(page.getByText("Ava T. is marked present.").first()).toBeVisible();
  });
  expect(await notices(sql, "alumni_demo")).toHaveLength(1);
  await step(4, async () => {
    await find.fill("Maya");
    await attendance.getByRole("button", { name: "Mark absent: Maya R." }).click();
    await expect(page.getByText("Maya R. is marked absent.").first()).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual([]);
  // The notes: the filter, and the file.
  await find.fill("");
  await attendance.getByRole("button", { name: "Not checked in" }).click();
  await expect(attendance.getByRole("link", { name: /^Maya R\./ })).toBeVisible();
  await expect(attendance.getByRole("link", { name: /^Ava T\./ })).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Attendance CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toContain("attendance");
  await cleanUp(sql);
});

walk("minutes", async ({ as, step, sql }) => {
  const { date } = await meeting(sql, LAST_THURSDAY, PRACTICE);
  const page = await as("leader_demo");
  await page.goto("/admin/meetings", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: /^Past/ }).click();
    await page.getByRole("link", { name: PRACTICE }).click();
  });
  await step(2, async () => {
    await expect(page.getByRole("heading", { name: "Agenda & minutes" })).toBeVisible();
    await page.getByRole("textbox", { name: "Minutes" }).fill("We debated one question: should the library stay open on Sundays? Both sides had a good point.\n\nWe decided to ask the library how many people would come.\n\nNext time: bring one number that surprised you.");
  });
  await step(3, async () => {
    await page.getByRole("button", { name: "Save minutes" }).click();
    await expect(page.getByText("Minutes saved.")).toBeVisible();
  });
  // The result: everyone who signs in can read them, and nobody is notified.
  expect(await notices(sql, "member_demo")).toEqual([]);
  for (const reader of ["member_demo", "guest_demo"] as const) {
    const screen = await as(reader);
    await screen.goto(`/meetings/${date}`, { waitUntil: "networkidle" });
    await expect(screen.getByRole("region", { name: "Minutes" }).getByText("We decided to ask the library")).toBeVisible();
  }
  await cleanUp(sql);
});

walk("special-meeting", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const [{ day }] = await sql<{ day: string }>(`SELECT ${NEXT_THURSDAY}::text AS day`);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("button", { name: "Add a special meeting" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Add a special meeting" });
  const title = dialog.getByLabel("Title");
  const notify = dialog.getByRole("checkbox", { name: "Send members an in-app notification about it" });
  const add = dialog.getByRole("button", { name: "Add meeting" });
  await step(2, async () => {
    await title.fill(SPEAKER);
    await dialog.getByLabel("Date").fill(day);
    await dialog.getByLabel("Starts").fill("16:20");
    await dialog.getByLabel("Ends").fill("17:20");
    await dialog.getByLabel("Location").fill("School library");
  });
  await step(3, () => expect(notify).toBeChecked());
  await calm(page);
  await shot(page, "special", { focus: dialog, pad: 30, marks: { 2: title, 3: notify, 4: [add, "above"] } });
  await step(4, async () => {
    await add.click();
    await expect(page.getByText("Special meeting added. 4 members notified.")).toBeVisible();
  });
  await expect(page.getByRole("heading", { name: "Agenda & minutes" })).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual([`New special meeting: ${SPEAKER}`]);
  expect(await notices(sql, "guest_demo")).toEqual([]);
  const member = await as("member_demo");
  await member.goto(`/meetings/${day}`, { waitUntil: "networkidle" });
  await expect(member.getByRole("region", { name: "Your RSVP" }).getByRole("button", { name: "Going" })).toBeVisible();
  // The notes: the title is on the public website and in the calendar, the place isn't, and there's one meeting per day.
  const visitor = await as(null);
  await visitor.goto("/schedule", { waitUntil: "networkidle" });
  await expect(visitor.getByText(SPEAKER).first()).toBeVisible();
  const calendar = (await (await visitor.request.get("/calendar.ics")).text()).replace(/\r?\n[ \t]/g, "");
  expect(calendar).toContain(SPEAKER);
  expect(calendar).not.toContain("School library");
  await page.goto("/admin/meetings", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add a special meeting" }).click();
  await title.fill(PRACTICE);
  await dialog.getByLabel("Date").fill(day);
  await add.click();
  await expect(dialog.getByText(/^There's already a meeting on /)).toBeVisible();
  await cleanUp(sql);
});

walk("cancel-meeting", async ({ as, step, sql }) => {
  const { date } = await meeting(sql, NEXT_THURSDAY, PRACTICE);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("link", { name: PRACTICE }).click();
  });
  const dialog = page.getByRole("dialog");
  await step(2, async () => {
    await page.getByRole("button", { name: "Cancel meeting…" }).click();
    await dialog.getByLabel("Reason members will see").fill("The building closes early that day. We meet again on Tuesday.");
  });
  await step(3, async () => {
    await dialog.getByRole("button", { name: "Cancel meeting" }).click();
    await expect(page.getByText("Meeting cancelled. 2 members who RSVP'd were notified.")).toBeVisible();
  });
  // The result.
  expect((await notices(sql, "alumni_demo"))[0]).toContain(`Cancelled: ${PRACTICE}`);
  expect(await notices(sql, "waiting_demo")).toEqual([]);
  const member = await as("member_demo");
  await member.goto(`/meetings/${date}`, { waitUntil: "networkidle" });
  await expect(member.getByText("This meeting is cancelled.")).toBeVisible();
  await expect(member.getByText("The building closes early that day.")).toBeVisible();
  // Families see it on the website, without the reason.
  const visitor = await as(null);
  await visitor.goto("/schedule", { waitUntil: "networkidle" });
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  await expect(visitor.getByRole("listitem").filter({ hasText: day }).filter({ hasText: "This meeting doesn't take place." }).last()).toBeVisible();
  await expect(visitor.getByText("The building closes early that day.")).toHaveCount(0);
  // The notes: bring it back, or delete a special meeting.
  await page.getByRole("button", { name: "Restore meeting" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore meeting" }).click();
  await expect(page.getByText("Meeting restored. 2 members notified.")).toBeVisible();
  await page.getByRole("button", { name: "Delete special meeting" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete meeting" }).click();
  await expect(page).toHaveURL(/\/admin\/meetings/);
  await expect(page.getByRole("link", { name: PRACTICE })).toHaveCount(0);
  await cleanUp(sql);
});
