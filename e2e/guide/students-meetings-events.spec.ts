import { expect, walk, type Page, type Sql } from "./walk";

const LETTERS = { id: "c0de0000-0000-4000-8000-000000000031", slug: "letters-to-the-city", title: "Letters to the city: a writing afternoon" };
const COUNTING = { id: "c0de0000-0000-4000-8000-000000000032", slug: "how-votes-are-counted", title: "How votes are counted: a visit" };
const TRIVIA = { id: "c0de0000-0000-4000-8000-000000000033", slug: "trivia-hour", title: "Trivia hour" };
const PODCAST = { id: "c0de0000-0000-4000-8000-000000000041", title: "Make a podcast episode together" };
const CITY_WALK = "Walk with a city planner";
const MEETING = "Practice debate";
const PEOPLE = `(SELECT id FROM "user" WHERE username IN ('member_demo', 'alumni_demo'))`;
const TODAY = "(now() AT TIME ZONE 'America/Los_Angeles')::date";

/** Takes away what these walks add, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM events_events WHERE id = ANY($1)`, [[LETTERS.id, COUNTING.id, TRIVIA.id]]);
  await sql(`DELETE FROM events_ideas WHERE id = $1 OR title = $2`, [PODCAST.id, CITY_WALK]);
  // A special meeting today would take the place of the next regular one.
  await sql(`DELETE FROM meetings_meetings WHERE kind = 'special' AND (title = $1 OR date = ${TODAY}::text)`, [MEETING]);
  await sql(`UPDATE meetings_meetings SET code = NULL, check_in_opened_at = NULL, check_in_closes_at = NULL WHERE check_in_closes_at > now()`);
  await sql(`DELETE FROM ledger WHERE reason IN ('meeting_attend', 'event_attend') AND user_id IN ${PEOPLE} AND created_at > now() - interval '1 day'`);
  await sql(`DELETE FROM rate_limits`);
}

let start: Date;
walk.beforeEach(async ({ sql }) => {
  await clean(sql);
  [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
});
walk.afterEach(async ({ sql }) => {
  await clean(sql);
  await sql(`DELETE FROM meetings_attendance WHERE checked_in_at >= $1`, [start]);
  await sql(`DELETE FROM meetings_rsvps WHERE created_at >= $1`, [start]);
  await sql(`DELETE FROM notifications WHERE created_at >= $1`, [start]);
});

type Job = { title: string; description: string; slots: number };

/** An event nine days from now that members can sign up for. */
async function event(sql: Sql, { id, slug, title }: { id: string; slug: string; title: string }, details: { summary: string; description: string; family: string; kind: string; emoji: string; tone: string; place: string; capacity: number; signedUp: string[]; jobs?: Job[] }) {
  await sql(
    `INSERT INTO events_events (id, slug, title, summary, description, family_note, kind, emoji, tone, location, capacity, status, starts_at, ends_at, registration_closes_at, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'published', (${TODAY} + 9 + time '15:30') AT TIME ZONE 'America/Los_Angeles', (${TODAY} + 9 + time '17:00') AT TIME ZONE 'America/Los_Angeles', (${TODAY} + 8 + time '20:00') AT TIME ZONE 'America/Los_Angeles', now() - interval '3 days')`,
    [id, slug, title, details.summary, details.description, details.family, details.kind, details.emoji, details.tone, details.place, details.capacity],
  );
  await sql(`INSERT INTO events_registrations (id, event_id, user_id, status) SELECT gen_random_uuid()::text, $1, id, 'registered' FROM "user" WHERE username = ANY($2)`, [id, details.signedUp]);
  for (const job of details.jobs ?? []) await sql(`INSERT INTO events_roles (id, event_id, title, description, slots) VALUES (gen_random_uuid()::text, $1, $2, $3, $4)`, [id, job.title, job.description, job.slots]);
}

const letters = (sql: Sql) =>
  event(sql, LETTERS, {
    summary: "Write one clear letter about something you'd like to change, and mail it the same day.",
    description: "- Pick one thing near your home or your school.\n- Write three paragraphs: what you see, why it matters, and what you'd like.\n- Trade letters with a partner and fix what isn't clear yet.\n- Address the envelope and put it in the mail on the way out.\n\nBring a pen. We have paper, envelopes, and stamps. If you already know who decides about your topic, write down the address.",
    family: "We finish at 5:00 PM at the main entrance. Please plan a ride home. Brothers and sisters can wait in the library.",
    kind: "workshop",
    emoji: "writing-hand",
    tone: "berry",
    place: "School library",
    capacity: 12,
    signedUp: ["leader_demo", "alumni_demo"],
    jobs: [
      { title: "Welcome desk", description: "Greet people and help them find a seat.", slots: 1 },
      { title: "Snack table", description: "Set out the snacks, and tidy up afterward.", slots: 2 },
    ],
  });

/** The menu, then the event on the page Events. */
async function openEvent(page: Page, title: string) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Events", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(`^${title}`) }).first().click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
}

walk("rsvp", async ({ as, step, shot, sql }) => {
  // The schedule ends in May. The walk works after that, too.
  await sql(
    `INSERT INTO meetings_meetings (id, date, kind, title, starts_at, ends_at, location)
     SELECT gen_random_uuid()::text, to_char(day, 'YYYY-MM-DD'), 'special', $1, (day + time '16:20') AT TIME ZONE 'America/Los_Angeles', (day + time '17:20') AT TIME ZONE 'America/Los_Angeles', 'School library'
     FROM generate_series(${TODAY} + 7, ${TODAY} + 14, interval '7 days') AS day
     WHERE (SELECT count(*) FROM meetings_meetings WHERE status = 'scheduled' AND starts_at > now()) < 2 ON CONFLICT (date) DO NOTHING`,
    [MEETING],
  );
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, () => page.getByRole("link", { name: "Meetings", exact: true }).click());
  const next = page.getByRole("region").filter({ hasText: "Next meeting" });
  const answers = next.getByRole("group", { name: "Will you be there?" });
  const choose = async (group: typeof answers, answer: string) => {
    const button = group.getByRole("button", { name: answer });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).not.toHaveAttribute("aria-busy", "true");
  };
  await step(2, async () => {
    for (const answer of ["Can't make it", "Maybe", "Going"]) await choose(answers, answer);
  });
  await page.setViewportSize({ width: 1060, height: 800 });
  await shot(page, "rsvp", { focus: next, pad: 20, marks: { 2: answers } });
  await step(3, async () => {
    await page.getByRole("region", { name: "Coming up" }).getByRole("link").first().click();
    await choose(page.getByRole("region", { name: "Your RSVP" }).getByRole("group"), "Maybe");
  });
  // The notes: leaders see each member's answer. While check-in is open, the answers are one page further.
  const leader = await as("leader_demo");
  await leader.goto(`/admin${new URL(page.url()).pathname}`);
  await expect(leader.getByRole("list", { name: "Members" }).getByRole("listitem").filter({ hasText: "@member_demo" }).getByText("Maybe", { exact: true })).toBeVisible();
  await sql(
    `INSERT INTO meetings_meetings (id, date, kind, title, starts_at, ends_at, location) VALUES (gen_random_uuid()::text, ${TODAY}::text, 'special', $1, now() - interval '5 minutes', now() + interval '55 minutes', 'School library') ON CONFLICT (date) DO NOTHING`,
    [MEETING],
  );
  const [{ today }] = await sql<{ today: string }>(`SELECT ${TODAY}::text AS today`);
  await leader.goto(`/admin/meetings/${today}`);
  await leader.getByRole("button", { name: /^Open (check-in|again)$/ }).click();
  await expect(leader.getByRole("button", { name: "Close check-in" })).toBeVisible();
  await page.goto("/meetings");
  await expect(page.getByRole("link", { name: "Check in now" }).first()).toBeVisible();
  await expect(page.getByRole("group", { name: "Will you be there?" })).toHaveCount(0);
  await page.getByRole("link", { name: "Meeting details" }).first().click();
  await choose(page.getByRole("region", { name: "Your RSVP" }).getByRole("group"), "Going");
});

walk("check-in", async ({ as, step, shot, sql }) => {
  await sql(
    `INSERT INTO meetings_meetings (id, date, kind, title, starts_at, ends_at, location) VALUES (gen_random_uuid()::text, ${TODAY}::text, 'special', $1, now() - interval '5 minutes', now() + interval '55 minutes', 'School library') ON CONFLICT (date) DO NOTHING`,
    [MEETING],
  );
  const [{ today }] = await sql<{ today: string }>(`SELECT ${TODAY}::text AS today`);
  const leader = await as("leader_demo");
  await leader.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await leader.goto(`/admin/meetings/${today}`);
  await leader.getByRole("button", { name: /^Open (check-in|again)$/ }).click();
  await leader.getByRole("button", { name: "Copy check-in link" }).click();
  await expect(leader.getByText("Check-in link copied.")).toBeVisible();
  // The QR code on the screen has this address. (Its host comes from the settings of the site, so a local copy needs its own.)
  const address = new URL(await leader.evaluate(() => navigator.clipboard.readText()));
  const code = address.searchParams.get("code")!;

  const phone = await as(null, { phone: true });
  await step(1, () => phone.goto(address.pathname + address.search));
  await step(2, async () => {
    await phone.getByLabel("Username", { exact: true }).fill("member_demo");
    await phone.getByLabel("Password", { exact: true }).fill(process.env.SEED_DEMO_PASSWORD ?? "");
    await phone.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(phone.getByRole("heading", { name: "Check in", level: 1 })).toBeVisible();
  });
  const typed = (page: Page) => page.getByRole("textbox", { name: "Check-in code" });
  const checkIn = (page: Page) => page.getByRole("button", { name: "Check in", exact: true });
  await expect(typed(phone)).toHaveValue(code);
  await shot(phone, "check-in", { marks: { 3: checkIn(phone) } });
  await step(3, () => checkIn(phone).click());
  await expect(phone.getByRole("heading", { name: "You're checked in!" })).toBeVisible();
  await expect(phone.getByText("+30 XP")).toBeVisible();

  // Someone without a phone.
  const page = await as("alumni_demo");
  await step(4, async () => {
    await page.goto("/hub");
    await page.getByRole("link", { name: "Meetings", exact: true }).click();
    await page.getByRole("link", { name: "Check in now" }).first().click();
    await typed(page).pressSequentially(code);
    await checkIn(page).click();
  });
  await expect(page.getByRole("heading", { name: "You're checked in!" })).toBeVisible();
  // An event works the same way, also for people who didn't sign up.
  await sql(
    `INSERT INTO events_events (id, slug, title, status, starts_at, ends_at, published_at, code, check_in_opened_at, check_in_closes_at) VALUES ($1, $2, $3, 'published', now() - interval '5 minutes', now() + interval '55 minutes', now() - interval '3 days', 'TRVNQK', now(), now() + interval '30 minutes')`,
    [TRIVIA.id, TRIVIA.slug, TRIVIA.title],
  );
  await page.goto("/hub");
  await page.getByRole("link", { name: "Events", exact: true }).click();
  await page.getByRole("link", { name: "Check in", exact: true }).click();
  await typed(page).pressSequentially("TRVNQK");
  await checkIn(page).click();
  await expect(page.getByRole("heading", { name: "You're checked in" })).toBeVisible();
});

walk("sign-up", async ({ as, step, shot, sql }) => {
  await letters(sql);
  await event(sql, COUNTING, {
    summary: "See the machines, and ask the people who run them.",
    description: "We take the bus together after school. Bring one question.",
    family: "We're back at school by 5:00 PM.",
    kind: "field_trip",
    emoji: "ballot-box",
    tone: "sky",
    place: "King County Elections",
    capacity: 2,
    signedUp: ["leader_demo", "alumni_demo"],
  });
  const page = await as("member_demo");
  await step(1, () => openEvent(page, LETTERS.title));
  const about = page.getByRole("region", { name: "What to expect" });
  const family = page.getByRole("region", { name: "For your family" });
  const panel = page.getByRole("complementary", { name: "Date, place, and sign-up" });
  await step(2, async () => {
    await expect(about.getByText("Bring a pen.")).toBeVisible();
    await expect(family.getByText("Please plan a ride home.")).toBeVisible();
  });
  const signUp = panel.getByRole("button", { name: "Sign up", exact: true });
  await page.setViewportSize({ width: 1140, height: 800 });
  await shot(page, "sign-up", { focus: [about, family, panel], pad: 14, height: 1000, marks: { 2: [family, "above"], 3: [signUp, "above"] } });
  await step(3, async () => {
    await signUp.click();
    await expect(page.getByText("You have a spot")).toBeVisible();
    await openEvent(page, COUNTING.title);
    await page.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(page.getByText("You're number 1 on the waitlist", { exact: true })).toBeVisible();
  });
  await page.goto("/hub/events");
  const mine = page.getByRole("region", { name: "You're signed up" });
  await expect(mine.getByRole("link", { name: LETTERS.title })).toBeVisible();
  await expect(mine.getByRole("link", { name: COUNTING.title })).toBeVisible();
  // Someone else can't come after all, and the first in line gets the spot.
  const ava = await as("alumni_demo");
  await ava.goto(`/hub/events/${COUNTING.slug}`);
  await ava.getByRole("button", { name: "Cancel my spot" }).click();
  await ava.getByRole("alertdialog").getByRole("button", { name: "Cancel my spot" }).click();
  await expect(ava.getByText("You're not signed up.")).toBeVisible();
  // The note: back at the end of the line, and out of it.
  await ava.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(ava.getByText("You're number 1 on the waitlist", { exact: true })).toBeVisible();
  await ava.getByRole("button", { name: "Leave the waitlist" }).click();
  await ava.getByRole("alertdialog").getByRole("button", { name: "Leave the waitlist" }).click();
  await expect(ava.getByText("You're not signed up.")).toBeVisible();
  await page.goto("/hub/notifications");
  await expect(page.getByRole("link", { name: /You're in: How votes are counted/ })).toBeVisible();
  await step(4, async () => {
    await openEvent(page, LETTERS.title);
    await page.getByRole("button", { name: "Cancel my spot" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel my spot" }).click();
  });
  await expect(page.getByText("You're not signed up.")).toBeVisible();
  // The note about online events, here for the visit she still has a spot for.
  await sql(`UPDATE events_events SET online_url = 'https://meet.example.org/votes', starts_at = now() + interval '10 minutes', ends_at = now() + interval '1 hour', registration_closes_at = NULL WHERE id = $1`, [COUNTING.id]);
  await openEvent(page, COUNTING.title);
  await expect(page.getByRole("link", { name: /^Join online/ })).toBeVisible();
});

walk("help-out", async ({ as, step, sql }) => {
  await letters(sql);
  const page = await as("member_demo");
  const jobs = page.getByRole("region", { name: "Lend a hand" });
  await step(1, async () => {
    await openEvent(page, LETTERS.title);
    await expect(jobs.getByText("Helpers need a spot at the event. Sign up first, then pick a role.")).toBeVisible();
    await page.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(page.getByText("You have a spot")).toBeVisible();
  });
  await step(2, () => expect(jobs.getByText("Greet people and help them find a seat.")).toBeVisible());
  await step(3, () => jobs.getByRole("button", { name: "I'll help: Welcome desk" }).click());
  await expect(jobs.getByText("You're helping with this")).toBeVisible();
  // The notes: enough helpers, giving the job back, and losing it with the spot.
  const ava = await as("alumni_demo");
  await ava.goto(`/hub/events/${LETTERS.slug}`);
  await expect(ava.getByRole("button", { name: "All set: Welcome desk" })).toBeDisabled();
  await jobs.getByRole("button", { name: "Give back: Welcome desk" }).click();
  await jobs.getByRole("button", { name: "I'll help: Snack table" }).click();
  await expect(jobs.getByRole("button", { name: "Give back: Snack table" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel my spot" }).click();
  await expect(page.getByRole("alertdialog").getByText("You'll also give back your helper role: Snack table.")).toBeVisible();
});

walk("ideas", async ({ as, step, shot, sql }) => {
  await sql(
    `INSERT INTO events_ideas (id, author_id, title, details, status, created_at) SELECT $1, id, $2, 'Everyone brings one question about our city. We record the answers in one afternoon, and cut them together the next week.', 'published', now() - interval '2 days' FROM "user" WHERE username = 'alumni_demo'`,
    [PODCAST.id, PODCAST.title],
  );
  await sql(`INSERT INTO events_idea_votes (id, idea_id, user_id) SELECT gen_random_uuid()::text, $1, id FROM "user" WHERE username = 'leader_demo'`, [PODCAST.id]);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Events", exact: true }).click();
    await page.getByRole("link", { name: /^Ideas/ }).first().click();
    await expect(page.getByRole("heading", { name: "Event ideas" })).toBeVisible();
  });
  const vote = page.getByRole("button", { name: `I'd go: ${PODCAST.title}` });
  await step(2, async () => {
    await vote.click();
    await expect(vote).toHaveAttribute("aria-pressed", "true");
    await expect(vote).toContainText("2");
  });
  const idea = page.getByRole("textbox", { name: "What should we do?" });
  await step(3, async () => {
    await idea.fill(CITY_WALK);
    await page.getByRole("textbox", { name: /^Tell us more/ }).fill("One hour outside. I'd like to know who decides where a crosswalk goes.");
  });
  const send = page.getByRole("button", { name: "Send idea" });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.getByRole("textbox", { name: /^Tell us more/ }).blur();
  await shot(page, "ideas", { focus: [page.getByRole("region", { name: "Ideas", exact: true }), page.getByRole("complementary", { name: "Suggest an event" })], pad: 16, height: 900, marks: { 2: [vote, "above"], 3: [idea, "right"], 4: [send, "right"] } });
  await step(4, () => send.click());
  await expect(page.getByText("Thank you! A moderator reads it first. Until then, only you can see it.").first()).toBeVisible();
  // A moderator approves it, and others can vote for it.
  const leader = await as("leader_demo");
  await leader.goto("/admin/moderation");
  const waiting = leader.getByRole("listitem").filter({ hasText: CITY_WALK }).filter({ has: leader.getByRole("button", { name: "Approve", exact: true }) });
  await waiting.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(waiting).toHaveCount(0);
  const ava = await as("alumni_demo");
  await ava.goto("/hub/events/ideas");
  await expect(ava.getByRole("button", { name: `I'd go: ${CITY_WALK}` })).toBeVisible();
  await page.goto("/hub/notifications");
  await page.getByRole("link", { name: /Your event idea is on the board/ }).click();
  // The notes: changing and deleting your own, where the answers are, and the shortcut on a phone.
  const own = page.getByRole("listitem").filter({ hasText: CITY_WALK });
  await expect(own.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(own.getByRole("button", { name: "Delete" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Planned/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Not this time/ })).toBeVisible();
  const phone = await as("member_demo", { phone: true });
  await phone.goto("/hub/events/ideas");
  await phone.getByRole("link", { name: "Suggest an event" }).click();
  await expect(phone.getByRole("textbox", { name: "What should we do?" })).toBeInViewport();
});
