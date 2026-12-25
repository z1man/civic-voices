import { expect, walk, type Page, type Sql } from "./walk";

const EVENING = { id: "e0d40000-0000-4000-8000-000000000001", slug: "letters-to-city-hall", title: "Letters to City Hall: a writing afternoon" };
const CLEANUP = { id: "e0d40000-0000-4000-8000-000000000002", slug: "park-cleanup-and-picnic", title: "Park cleanup and picnic" };
const TOUR = { id: "e0d40000-0000-4000-8000-000000000003", title: "A tour of City Hall" };
const MOVIE = { id: "e0d40000-0000-4000-8000-000000000004", title: "Movie night in the gym" };
const CLUB_DAY = "date_trunc('day', now() AT TIME ZONE 'America/Los_Angeles')";
/** 4 PM on a day that many days from now, club time. */
const at4pm = (days: number) => `((${CLUB_DAY} + interval '${days} days 16 hours') AT TIME ZONE 'America/Los_Angeles')`;

async function cleanUp(sql: Sql) {
  await sql(`DELETE FROM notifications WHERE type LIKE 'event%'`);
  await sql(`DELETE FROM events_ideas WHERE title = ANY($1)`, [[TOUR.title, MOVIE.title]]);
  await sql(`DELETE FROM events_events WHERE title = ANY($1)`, [[EVENING.title, CLEANUP.title, TOUR.title]]);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'events:%'`);
}

type Plan = { starts?: string; status?: "draft" | "published"; capacity?: number | null };

/** An event by leader_demo. */
async function plan(sql: Sql, event: { id: string; slug: string; title: string }, { starts = at4pm(6), status = "published", capacity = null }: Plan = {}) {
  await cleanUp(sql);
  await sql(
    `INSERT INTO events_events (id, slug, title, summary, description, kind, emoji, tone, audience, status, starts_at, ends_at, location, capacity, published_at, created_by, edited_by)
     SELECT $1, $2, $3, $4, $5, 'workshop', 'confetti-ball', 'sun', 'members', $6, ${starts}, ${starts} + interval '90 minutes', 'School library', $7, CASE WHEN $6 = 'draft' THEN NULL ELSE now() - interval '3 days' END, id, id
     FROM "user" WHERE username = 'leader_demo'`,
    [event.id, event.slug, event.title, "Write one real letter about something you want to change.", "We read two good letters together. Then everyone writes one.\n\nBring a pen, and one thing in our city that bothers you.", status, capacity],
  );
}

/** Signs people up in this order. */
async function signUp(sql: Sql, eventId: string, people: [username: string, status: "registered" | "waitlisted"][]) {
  for (const [index, [username, status]] of people.entries()) {
    await sql(
      `INSERT INTO events_registrations (id, event_id, user_id, status, created_at, updated_at) SELECT gen_random_uuid()::text, $1, id, $3, now() - make_interval(mins => $4), now() - make_interval(mins => $4) FROM "user" WHERE username = $2`,
      [eventId, username, status, 600 - index * 60],
    );
  }
}

/** Titles of a person's notifications about events, newest first. */
async function notices(sql: Sql, username: string): Promise<string[]> {
  const rows = await sql<{ title: string }>(`SELECT n.title FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = $1 AND n.type LIKE 'event%' ORDER BY n.created_at DESC`, [username]);
  return rows.map((row) => row.title);
}

const consoleLink = (page: Page) => page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Events" });
const tab = (page: Page, event: { title: string }, name: string) => page.getByRole("navigation", { name: `${event.title} sections` }).getByRole("link", { name });
const calm = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

walk("plan-event", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${CLUB_DAY} + interval '9 days', 'YYYY-MM-DD') AS day`);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("link", { name: "New event" }).first().click();
  });
  const title = page.getByRole("textbox", { name: "Title" });
  await step(2, async () => {
    await title.fill(EVENING.title);
    await page.getByRole("textbox", { name: "Summary" }).fill("Write one real letter about something you want to change.");
    await page.getByRole("textbox", { name: "What to expect" }).fill("We read two good letters together. Then everyone writes one.\n\nBring a pen, and one thing in our city that bothers you.");
  });
  const date = page.getByLabel("Date", { exact: true });
  const where = page.getByLabel("Where");
  await step(3, async () => {
    await date.fill(day);
    await page.getByLabel("Starts").fill("16:00");
    await page.getByLabel("Ends").fill("17:30");
    await where.fill("School library");
  });
  const spots = page.getByLabel(/^Spots/);
  await step(4, async () => {
    await spots.fill("12");
    await expect(page.getByRole("checkbox", { name: "Keep a waitlist when it's full" })).toBeChecked();
  });
  await calm(page);
  const preview = page.getByRole("complementary", { name: "Preview and status" });
  await expect(preview.getByText(EVENING.title)).toBeVisible();
  const save = page.getByRole("button", { name: "Save draft" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "plan", {
    focus: [page.getByRole("region", { name: "About the event" }), page.getByRole("region", { name: "Date and time" }), preview, save],
    pad: 20,
    height: 1290,
    marks: { 2: title, 3: date, 5: [save, "above"] },
  });
  await step(5, async () => {
    await save.click();
    await expect(page.getByText("Draft saved. Only organizers can see it.")).toBeVisible();
  });
  // The result: a draft that members can't see.
  const member = await as("member_demo");
  await member.goto("/hub/events", { waitUntil: "networkidle" });
  await expect(member.getByRole("heading", { name: "Events", level: 1 })).toBeVisible();
  await expect(member.getByText(EVENING.title)).toHaveCount(0);
  // The notes: "Preview" shows the member's page, "Duplicate" makes a copy, and public is locked.
  await expect(page.getByRole("link", { name: "Preview" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Public/ })).toBeDisabled();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByText("This is your copy.")).toBeVisible();
  await cleanUp(sql);
});

walk("helpers", async ({ as, step, sql }) => {
  await plan(sql, CLEANUP, { status: "draft" });
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("link", { name: /^Drafts/ }).click();
    await page.getByRole("link", { name: CLEANUP.title }).click();
    await tab(page, CLEANUP, "Helpers").click();
    await page.getByRole("button", { name: "Add a role" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Add a helper role" });
  await step(2, async () => {
    await dialog.getByLabel("Role").fill("Trash bag team");
    await dialog.getByLabel(/^What they'll do/).fill("Hand out bags and gloves at the start, and collect the full bags at the end.");
    await dialog.getByLabel("How many people").fill("2");
  });
  await step(3, async () => {
    await dialog.getByRole("button", { name: "Add role" }).click();
    await expect(page.getByRole("heading", { name: "Trash bag team" })).toBeVisible();
  });
  // Published in the meantime, and two people have a spot.
  await sql(`UPDATE events_events SET status = 'published', published_at = now() WHERE id = $1`, [CLEANUP.id]);
  await signUp(sql, CLEANUP.id, [["member_demo", "registered"], ["alumni_demo", "registered"]]);
  await page.reload({ waitUntil: "networkidle" });
  await step(4, async () => {
    await page.getByRole("combobox", { name: "Add someone to Trash bag team" }).selectOption({ label: "Ava T. (@alumni_demo)" });
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("list", { name: "Helpers for Trash bag team" }).getByText("Ava T.")).toBeVisible();
  });
  expect(await notices(sql, "alumni_demo")).toEqual(["You're helping with “Trash bag team”"]);
  // The result: members with a spot pick a role, and see how many people are needed, not who.
  const member = await as("member_demo");
  await member.goto(`/hub/events/${CLEANUP.slug}`, { waitUntil: "networkidle" });
  await expect(member.getByText("1 more needed")).toBeVisible();
  await expect(member.getByText("Ava T.")).toHaveCount(0);
  await member.getByRole("button", { name: "I'll help: Trash bag team" }).click();
  await expect(member.getByText("You're helping with this")).toBeVisible();
  // The note: a role opens up again with the spot.
  await member.getByRole("button", { name: "Cancel my spot" }).click();
  await member.getByRole("alertdialog").getByRole("button", { name: "Cancel my spot" }).click();
  await expect(member.getByText("1 more needed")).toBeVisible();
  await cleanUp(sql);
});

walk("publish-event", async ({ as, step, shot, sql }) => {
  await plan(sql, EVENING, { status: "draft", capacity: 2 });
  const page = await as("leader_demo");
  await page.goto("/admin/events", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: /^Drafts/ }).click();
    await page.getByRole("link", { name: EVENING.title }).click();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
  });
  await step(2, async () => {
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("checkbox", { name: "Tell every member" })).toBeChecked();
    await dialog.getByRole("button", { name: "Publish event" }).click();
    await expect(page.getByText("The event is published. 4 people were told.")).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual([`New event: ${EVENING.title}`]);
  expect(await notices(sql, "guest_demo")).toEqual([]);
  // The result: members see it and sign up. When it's full, they join the waitlist.
  await signUp(sql, EVENING.id, [["waiting_demo", "registered"]]);
  const member = await as("member_demo");
  await member.goto("/hub", { waitUntil: "networkidle" });
  await member.getByRole("link", { name: "Events" }).first().click();
  await member.getByRole("link", { name: EVENING.title }).first().click();
  await member.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(member.getByText("You have a spot")).toBeVisible();
  const late = await as("alumni_demo");
  await late.goto(`/hub/events/${EVENING.slug}`, { waitUntil: "networkidle" });
  await late.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(late.getByText("You're number 1 on the waitlist", { exact: true })).toBeVisible();

  await step(3, async () => {
    await tab(page, EVENING, "Sign-ups").click();
    await expect(page.getByRole("list", { name: "People with a spot" }).getByText("Maya R.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Waitlist" }).getByText("Ava T.")).toBeVisible();
  });
  // The numbers at the top are from when the event was opened.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("2 of 2 spots taken, 1 waiting")).toBeVisible();
  const remind = page.getByRole("button", { name: "Send reminder" });
  await shot(page, "sign-ups", {
    focus: [page.getByRole("navigation", { name: "breadcrumb" }), page.getByRole("region", { name: "Waitlist" }), page.getByRole("complementary", { name: "Reminder and export" })],
    pad: 20,
    height: 1000,
    marks: { 3: [tab(page, EVENING, "Sign-ups"), "below"], 4: remind },
  });
  await step(4, async () => {
    await remind.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send reminder" }).click();
    await expect(page.getByText(/^Sent on /)).toBeVisible();
  });
  expect((await notices(sql, "member_demo"))[0]).toContain(`Reminder: ${EVENING.title}`);
  expect(await notices(sql, "alumni_demo")).toEqual([`New event: ${EVENING.title}`]);
  // The notes: an extra spot for one person, and a free spot goes to the first person waiting.
  await expect(page.getByRole("link", { name: "Download CSV" })).toBeVisible();
  await page.getByRole("button", { name: "Give a spot to Ava T." }).click();
  await expect(page.getByRole("alertdialog", { name: "Add a spot for Ava T.?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await member.getByRole("button", { name: "Cancel my spot" }).click();
  await member.getByRole("alertdialog").getByRole("button", { name: "Cancel my spot" }).click();
  await expect(member.getByText("You're not signed up.")).toBeVisible();
  await late.reload({ waitUntil: "networkidle" });
  await expect(late.getByText("You have a spot")).toBeVisible();
  expect(await notices(sql, "alumni_demo")).toHaveLength(2);
  // On another day, there can be one more reminder.
  await expect(remind).toHaveCount(0);
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${CLUB_DAY} + interval '8 days', 'YYYY-MM-DD') AS day`);
  await tab(page, EVENING, "Details").click();
  await page.getByLabel("Date", { exact: true }).fill(day);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Changes saved\./).first()).toBeVisible();
  await tab(page, EVENING, "Sign-ups").click();
  await expect(remind).toBeVisible();
  await cleanUp(sql);
});

walk("check-in", async ({ as, step, shot, sql }) => {
  await plan(sql, CLEANUP, { starts: "date_bin('5 minutes', now() - interval '5 minutes', timestamptz '2026-01-01')" });
  await signUp(sql, CLEANUP.id, [["member_demo", "registered"], ["alumni_demo", "registered"]]);
  // A member and a guest already have the event open on their phones.
  const member = await as("member_demo", { phone: true });
  const guest = await as("guest_demo", { phone: true });
  for (const phone of [member, guest]) {
    await phone.goto(`/hub/events/${CLEANUP.slug}`, { waitUntil: "networkidle" });
    await expect(phone.getByRole("heading", { name: CLEANUP.title, level: 1 })).toBeVisible();
    await expect(phone.getByRole("link", { name: "Check in now" })).toHaveCount(0);
  }
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("region", { name: CLEANUP.title }).getByRole("link", { name: "Open check-in" }).click();
  });
  await step(2, async () => {
    await expect(page.getByRole("radiogroup", { name: "Keep it open for" })).toBeVisible();
    await page.getByText("30 min", { exact: true }).click();
    await page.getByRole("button", { name: "Open check-in" }).click();
    await expect(page.getByText("Check-in open").first()).toBeVisible();
  });
  const projector = page.getByRole("button", { name: "Projector view" });
  const mark = page.getByRole("button", { name: "Mark present: Ava T." });
  await calm(page);
  await shot(page, "check-in", {
    focus: [page.getByRole("region", { name: "Check-in" }), page.getByRole("region", { name: "Attendance" })],
    height: 1000,
    marks: { 3: projector, 4: mark },
  });
  await step(3, async () => {
    await projector.click();
    const screen = page.getByRole("dialog");
    await expect(screen.getByRole("img", { name: /QR code/ })).toBeVisible();
    await screen.getByRole("button", { name: "Exit" }).click();
  });
  const [{ code }] = await sql<{ code: string }>(`SELECT code FROM events_events WHERE id = $1`, [CLEANUP.id]);
  await member.bringToFront();
  await member.getByRole("link", { name: "Check in now" }).click({ timeout: 30_000 }); // without a reload
  await member.getByRole("textbox", { name: "Check-in code" }).fill(code);
  await member.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(member.getByRole("heading", { name: "You're checked in" })).toBeVisible();
  await step(4, async () => {
    await mark.click();
    await expect(page.getByRole("button", { name: "Mark absent: Ava T." })).toBeVisible();
  });
  await expect.poll(() => notices(sql, "alumni_demo")).toEqual([`You're marked present at ${CLEANUP.title}`]);
  // The notes: someone who didn't sign up counts, too. Check-in can be closed, and opened again.
  await page.getByRole("button", { name: /^Everyone/ }).click();
  await expect(page.getByRole("button", { name: "Mark present: Ben S." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark present: Rosa P." })).toHaveCount(0);
  await guest.reload({ waitUntil: "networkidle" });
  await expect(guest.getByRole("link", { name: "Check in now" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close check-in" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Close check-in" }).click();
  await expect(page.getByRole("button", { name: "Open again" })).toBeVisible();
  await cleanUp(sql);
});

walk("change-event", async ({ as, step, sql }) => {
  await plan(sql, EVENING, { capacity: 1 });
  await signUp(sql, EVENING.id, [["member_demo", "registered"], ["alumni_demo", "waitlisted"]]);
  const page = await as("leader_demo");
  await page.goto("/admin/events", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: EVENING.title }).click();
    await expect(tab(page, EVENING, "Details")).toBeVisible();
    await page.getByLabel("Where").fill("Room 118");
  });
  await step(2, async () => {
    await expect(page.getByText("Saving tells everyone who signed up about the new time or place.")).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/^Changes saved\. 2 people were told\./)).toBeVisible();
  });
  expect(await notices(sql, "alumni_demo")).toEqual([`New place: ${EVENING.title}`]);
  // The notes: another text sends nothing; more spots move people up from the waitlist.
  await page.getByRole("textbox", { name: "Summary" }).fill("Write one real letter, and send it the same day.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Changes saved\.$/)).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual([`New place: ${EVENING.title}`]);
  await page.getByLabel(/^Spots/).fill("5");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Changes saved\. ./)).toBeVisible();
  expect(await notices(sql, "alumni_demo")).toHaveLength(2);
  const manage = page.getByRole("region", { name: "Manage" });
  const dialog = page.getByRole("dialog");
  await step(3, () => manage.getByRole("button", { name: "Cancel event" }).click());
  await step(4, async () => {
    await dialog.getByLabel("Reason").fill("The library is closed that day. We'll pick a new date.");
    await dialog.getByRole("button", { name: "Cancel event" }).click();
    await expect(page.getByText("This event is cancelled.")).toBeVisible();
  });
  // The result.
  expect((await notices(sql, "member_demo"))[0]).toContain(`Cancelled: ${EVENING.title}`);
  const member = await as("member_demo");
  await member.goto(`/hub/events/${EVENING.slug}`, { waitUntil: "networkidle" });
  await expect(member.getByText("The library is closed that day. We'll pick a new date.")).toBeVisible();
  // The note: restoring brings everyone back.
  await manage.getByRole("button", { name: "Restore event" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore event" }).click();
  await expect(manage.getByRole("button", { name: "Cancel event" })).toBeVisible();
  await member.reload({ waitUntil: "networkidle" });
  await expect(member.getByText("You have a spot")).toBeVisible();
  await cleanUp(sql);
});

walk("recap", async ({ as, step, sql }) => {
  await plan(sql, CLEANUP, { starts: at4pm(-2) });
  await signUp(sql, CLEANUP.id, [["member_demo", "registered"]]);
  const page = await as("leader_demo");
  await page.goto("/admin/events", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: /^Past/ }).click();
    await page.getByRole("link", { name: `Write a recap of ${CLEANUP.title}` }).click();
  });
  await step(2, () =>
    page.getByRole("textbox", { name: "Recap" }).fill("Fourteen of us filled 22 bags in one afternoon. The best find: a ball from our own gym.\n\nThank you to the bag team, and to everyone who brought snacks. In April, we do the river path."),
  );
  await step(3, async () => {
    await page.getByRole("button", { name: "Post recap" }).click();
    await expect(page.getByText("The recap is on the event page")).toBeVisible();
  });
  const member = await as("member_demo");
  await member.goto(`/hub/events/${CLEANUP.slug}`, { waitUntil: "networkidle" });
  await expect(member.getByRole("region", { name: "Recap" }).getByText("Fourteen of us filled 22 bags")).toBeVisible();
  expect(await notices(sql, "member_demo")).toEqual([]);
  // The note: guests can read it, visitors can't.
  const guest = await as("guest_demo");
  await guest.goto(`/hub/events/${CLEANUP.slug}`, { waitUntil: "networkidle" });
  await expect(guest.getByText("Fourteen of us filled 22 bags")).toBeVisible();
  await sql(`UPDATE events_events SET audience = 'public' WHERE id = $1`, [CLEANUP.id]);
  const visitor = await as(null);
  await visitor.goto(`/events/${CLEANUP.slug}`, { waitUntil: "networkidle" });
  await expect(visitor.getByRole("heading", { name: CLEANUP.title })).toBeVisible();
  await expect(visitor.getByText("Fourteen of us filled 22 bags")).toHaveCount(0);
  // The notes: attendance still works after the event.
  await tab(page, CLEANUP, "Check-in").click();
  await expect(page.getByRole("button", { name: "Mark present: Maya R." })).toBeVisible();
  await cleanUp(sql);
});

walk("ideas", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const [{ day }] = await sql<{ day: string }>(`SELECT to_char(${CLUB_DAY} + interval '20 days', 'YYYY-MM-DD') AS day`);
  const idea = (id: string, title: string, details: string, status: string, hours: number) =>
    sql(
      `INSERT INTO events_ideas (id, author_id, title, details, status, created_at, updated_at) SELECT $1, id, $2, $3, $4, now() - make_interval(hours => $5), now() - make_interval(hours => $5) FROM "user" WHERE username = 'member_demo'`,
      [id, title, details, status, hours],
    );
  await idea(TOUR.id, TOUR.title, "I would like to see where the council meets, and sit in one of the big chairs.", "published", 50);
  await idea(MOVIE.id, MOVIE.title, "A documentary about young people who changed something, and then we talk about it.", "pending", 3);
  await sql(`INSERT INTO events_idea_votes (id, idea_id, user_id) SELECT gen_random_uuid()::text, $1, id FROM "user" WHERE username IN ('alumni_demo', 'waiting_demo', 'admin')`, [TOUR.id]);
  const page = await as("leader_demo");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await step(1, async () => {
    await consoleLink(page).click();
    await page.getByRole("navigation", { name: "Events sections" }).getByRole("link", { name: "Ideas" }).click();
  });
  const planIt = page.getByRole("link", { name: `Plan this event: ${TOUR.title}` });
  const card = (title: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });
  await expect(planIt).toBeVisible();
  await shot(page, "ideas", { focus: [card(MOVIE.title), card(TOUR.title)], pad: 12, height: 900, marks: { 2: planIt } });
  await step(2, () => planIt.click());
  await step(3, async () => {
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(TOUR.title);
    await page.getByRole("textbox", { name: "Summary" }).fill("See where the city council meets, and ask one question.");
    await page.getByLabel("Date", { exact: true }).fill(day);
    await page.getByLabel("Where").fill("City Hall, main entrance");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved. Only organizers can see it.")).toBeVisible();
  });
  expect(await notices(sql, "member_demo")).toEqual([`Your idea is being planned: ${TOUR.title}`]);
  expect(await notices(sql, "alumni_demo")).toEqual([]);
  await step(4, async () => {
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Publish event" }).click();
    await expect(page.getByText(/^The event is published\./)).toBeVisible();
  });
  expect(await notices(sql, "alumni_demo")).toEqual([`An idea you supported is happening: ${TOUR.title}`]);
  // The notes: approve a new idea, and answer one that doesn't work out.
  await page.goto("/admin/events/ideas", { waitUntil: "networkidle" });
  await card(MOVIE.title).getByRole("button", { name: "Approve" }).click();
  await page.getByRole("button", { name: `Not this time: ${MOVIE.title}` }).click();
  const answer = page.getByRole("dialog", { name: "Not this time?" });
  await answer.getByLabel("Your answer").fill("Thank you, we love this one. The gym is taken this term, so let's look again in the fall.");
  await answer.getByRole("button", { name: "Post answer" }).click();
  await expect(answer).toHaveCount(0);
  expect((await notices(sql, "member_demo"))[0]).toBe(`About your idea: ${MOVIE.title}`);
  const member = await as("alumni_demo");
  await member.goto("/hub/events/ideas", { waitUntil: "networkidle" });
  await expect(member.getByRole("heading", { name: /ideas/i, level: 1 })).toBeVisible();
  await cleanUp(sql);
});
