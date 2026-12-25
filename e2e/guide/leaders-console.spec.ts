import { expect, walk, type Sql } from "./walk";

const CLASS = "d0d10000-0000-4000-8000-000000000001";
const TODAY = "(now() AT TIME ZONE 'America/Los_Angeles')::date::text";
/** The last full quarter of an hour: always today, even late in the evening. */
const JUST_NOW = "date_bin('15 minutes', now(), timestamptz '2026-01-01')";
/** This time today, club time. */
const today = (time: string) => `((now() AT TIME ZONE 'America/Los_Angeles')::date + time '${time}') AT TIME ZONE 'America/Los_Angeles'`;

/** A busy day: leader_demo teaches now, two students turned in work, and the club meets later. */
async function busyDay(sql: Sql) {
  await sql(`DELETE FROM classes_classes WHERE id = $1`, [CLASS]);
  await sql(
    `INSERT INTO classes_classes (id, title, summary, emoji, tone, status, enrollment, join_code, schedule_note, location, created_by)
     SELECT $1, 'Speak at City Council', 'Write a two-minute public comment and practice it until it feels natural.', 'classical-building', 'sky', 'active', 'code', 'CTYHAM', '', 'Room 118', id FROM "user" WHERE username = 'leader_demo'`,
    [CLASS],
  );
  await sql(
    `INSERT INTO classes_members (id, class_id, user_id, role)
     SELECT gen_random_uuid()::text, $1, id, CASE username WHEN 'leader_demo' THEN 'teacher' ELSE 'student' END FROM "user" WHERE username IN ('leader_demo', 'member_demo', 'alumni_demo')`,
    [CLASS],
  );
  await sql(
    `INSERT INTO classes_sessions (id, class_id, title, starts_at, ends_at, status) VALUES (gen_random_uuid()::text, $1, 'Your first sentence', ${JUST_NOW}, ${JUST_NOW} + interval '1 hour', 'scheduled')`,
    [CLASS],
  );
  await sql(
    `WITH work AS (
       INSERT INTO classes_assignments (id, class_id, title, kind, points, status, published_at) VALUES (gen_random_uuid()::text, $1, 'Your public comment', 'speech', 10, 'published', now() - interval '6 days') RETURNING id
     )
     INSERT INTO classes_submissions (id, assignment_id, user_id, body, status, attempt, submitted_at)
     SELECT gen_random_uuid()::text, work.id, u.id, 'Good evening. I ride the bus to school, and I want to talk about the stop on 8th Street.', 'submitted', 1, now() - interval '1 day' FROM work, "user" u WHERE u.username IN ('member_demo', 'alumni_demo')`,
    [CLASS],
  );
  await sql(
    `INSERT INTO meetings_meetings (id, date, kind, status, title, starts_at, ends_at, location) VALUES (gen_random_uuid()::text, ${TODAY}, 'special', 'scheduled', 'Speech workshop', LEAST(${JUST_NOW} + interval '2 hours', ${today("23:00")}), LEAST(${JUST_NOW} + interval '3 hours', ${today("23:59")}), 'School library')
     ON CONFLICT (date) DO UPDATE SET title = EXCLUDED.title, starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, location = EXCLUDED.location, status = 'scheduled'`,
  );
}

async function asBefore(sql: Sql) {
  await sql(`DELETE FROM classes_classes WHERE id = $1`, [CLASS]);
  await sql(`DELETE FROM meetings_meetings WHERE kind = 'special' AND title = 'Speech workshop'`);
  // On a Tuesday, the workshop took the place of the regular meeting.
  await sql(
    `UPDATE meetings_meetings m SET title = r.title, location = r.location, starts_at = (m.date::date + r.starts) AT TIME ZONE 'America/Los_Angeles', ends_at = (m.date::date + r.ends) AT TIME ZONE 'America/Los_Angeles'
     FROM (SELECT title, location, (starts_at AT TIME ZONE 'America/Los_Angeles')::time AS starts, (ends_at AT TIME ZONE 'America/Los_Angeles')::time AS ends FROM meetings_meetings WHERE kind = 'regular' AND title <> 'Speech workshop' LIMIT 1) r
     WHERE m.kind = 'regular' AND m.title = 'Speech workshop'`,
  );
}

walk("find-tools", async ({ as, step, shot }) => {
  const page = await as("leader_demo");
  await page.goto("/hub", { waitUntil: "networkidle" });
  await step(1, () => page.getByRole("link", { name: "Admin console", exact: true }).click());
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Admin console" });
  const actions = page.getByRole("heading", { name: "Quick actions" });
  await shot(page, "tools", {
    height: 1290,
    marks: { 2: [menu.getByRole("link", { name: "Classes" }), "right"], 3: actions, 4: page.getByRole("link", { name: "How to use this page" }) },
  });
  await step(2, async () => {
    for (const tool of ["Classes", "Moderation", "Events"]) {
      await menu.getByRole("link", { name: tool, exact: true }).click();
      await expect(page.getByRole("heading", { name: tool, level: 1 })).toBeVisible();
    }
  });
  await step(3, async () => {
    await menu.getByRole("link", { name: "Overview", exact: true }).click();
    await expect(actions).toBeVisible();
    await page.getByRole("link", { name: /^Post an announcement/ }).click();
    await expect(page.getByRole("heading", { name: "New announcement" })).toBeVisible();
  });
  await step(4, async () => {
    await page.getByRole("link", { name: "How to use this page" }).click();
    await expect(page).toHaveURL(/\/guide\/leaders\/announcements$/);
  });
  // The notes: the menu button on a phone, no live quiz in the console, and no console for members.
  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(menu.getByRole("link", { name: /Live Quiz/ })).toHaveCount(0);
  const phone = await as("leader_demo", { phone: true });
  await phone.goto("/hub", { waitUntil: "networkidle" });
  await phone.getByRole("button", { name: "Toggle Sidebar" }).first().click();
  await phone.getByRole("link", { name: "Admin console", exact: true }).click();
  await expect(phone.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  const member = await as("member_demo");
  await member.goto("/hub", { waitUntil: "networkidle" });
  await expect(member.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: "Calendar", exact: true })).toBeVisible();
  await expect(member.getByRole("link", { name: "Admin console", exact: true })).toHaveCount(0);
});

walk("needs-attention", async ({ as, step, shot, sql }) => {
  await busyDay(sql);
  const page = await as("leader_demo");
  await page.goto("/hub", { waitUntil: "networkidle" });
  await step(1, () => page.getByRole("link", { name: "Admin console", exact: true }).click());
  const list = page.getByRole("region", { name: "Needs your attention" });
  const heading = page.getByRole("heading", { name: "Needs your attention" });
  const grading = list.getByRole("link", { name: /2 pieces of class work to grade/ });
  const meeting = page.getByRole("region").filter({ hasText: "Speech workshop" }).last();
  const checkIn = meeting.getByRole("link", { name: "Open check-in" });
  await step(2, async () => {
    await expect(heading).toBeVisible();
    await expect(list.getByRole("link", { name: /You teach today: Your first sentence/ })).toBeVisible();
  });
  await shot(page, "attention", { focus: [list, meeting], marks: { 2: heading, 3: grading, 4: checkIn } });
  await step(3, async () => {
    await grading.click();
    await expect(page.getByRole("heading", { name: "Speak at City Council", level: 1 })).toBeVisible();
  });
  // The result: the line goes away once the work is returned.
  await sql(
    `UPDATE classes_submissions SET status = 'returned', score = 9, graded_at = now(), returned_at = now() WHERE assignment_id IN (SELECT id FROM classes_assignments WHERE class_id = $1)`,
    [CLASS],
  );
  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(list).toBeVisible();
  await expect(grading).toHaveCount(0);
  await step(4, async () => {
    await checkIn.click();
    await expect(page.getByRole("heading", { name: "Check-in", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open check-in" })).toBeVisible();
  });
  await asBefore(sql);
});

walk("back-and-forth", async ({ as, step }) => {
  const page = await as("leader_demo");
  await page.goto("/admin/meetings", { waitUntil: "networkidle" });
  const phone = await as("leader_demo", { phone: true });
  await phone.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: "My Hub", exact: true }).click();
    await expect(page).toHaveURL(/\/hub$/);
    await phone.getByRole("button", { name: "Toggle Sidebar" }).first().click();
    await phone.getByRole("link", { name: "Back to My Hub" }).click();
    await expect(phone).toHaveURL(/\/hub$/);
  });
  const bell = page.getByRole("button", { name: /notification/i });
  await expect(bell).toBeVisible();
  await step(2, async () => {
    for (const screen of [page, phone]) {
      await screen.getByRole("button", { name: /^Account menu/ }).click();
      await screen.getByRole("menuitem", { name: "Admin console" }).click();
      await expect(screen.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
    }
  });
  // The notes: no bell in the console, and pages that show what others see.
  await expect(bell).toHaveCount(0);
  await page.goto("/admin/classes", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Speak Up: Public Speaking Lab" }).click();
  await page.getByRole("link", { name: "Student view" }).click();
  await expect(page).toHaveURL(/\/classes\/[^/]+$/);
  await page.getByRole("link", { name: "Manage", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/classes\/[^/]+$/);
  await page.goto("/admin/meetings?view=all", { waitUntil: "networkidle" });
  await page.getByRole("region").getByRole("link").first().click();
  await page.getByRole("link", { name: "Member view" }).click();
  await expect(page).toHaveURL(/\/meetings\/\d{4}-\d\d-\d\d$/);
});

walk("ask-advisor", async ({ as }) => {
  const page = await as("leader_demo");
  const menu = page.getByRole("navigation", { name: "Admin console" });
  for (const [path, title] of [["users", "Members"], ["invites", "Invites"], ["settings", "Settings"], ["volunteer", "Volunteer hours"], ["feedback", "Feedback"], ["audit", "Audit log"]]) {
    await page.goto(`/admin/${path}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(page.getByText("This page is for the club advisor")).toBeVisible();
    await expect(menu.getByRole("link", { name: title, exact: true })).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Back to the console" }).click();
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  // Public announcements and events are locked.
  await page.goto("/admin/announcements/new", { waitUntil: "networkidle" });
  await expect(page.getByRole("radio", { name: "Public" })).toBeDisabled();
  await page.goto("/admin/events/new", { waitUntil: "networkidle" });
  await expect(page.getByRole("radio", { name: /^Public/ })).toBeDisabled();
});
