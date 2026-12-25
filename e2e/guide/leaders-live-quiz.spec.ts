import { expect, walk, type Page, type Sql } from "./walk";

const HOST = `(SELECT id FROM "user" WHERE username = 'leader_demo')`;
const QUIZ = "The Bill of Rights";

type Question = { answer: string; choices: { id: string; text: string }[] };

async function cleanUp(sql: Sql) {
  await sql(`DELETE FROM live_sessions WHERE host_id = ${HOST}`);
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id = (SELECT id FROM "user" WHERE username = 'alumni_demo')`);
  // The XP for live quizzes has a daily limit.
  await sql(`DELETE FROM ledger WHERE reason = 'live_quiz' AND created_at > now() - interval '1 day'`);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'live:%'`);
}

/** Opens the newest room again. */
async function reopen(page: Page) {
  await page.goto("/live", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Your rooms" })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(QUIZ) }).first().click();
}

/** The newest room of leader_demo. */
async function room(sql: Sql): Promise<{ id: string; pin: string }> {
  const [row] = await sql<{ id: string; pin: string }>(`SELECT id, pin FROM live_sessions WHERE host_id = ${HOST} ORDER BY created_at DESC LIMIT 1`);
  return row;
}

/** A player joins from the menu, the way the guide tells it. */
async function join(player: Page, pin: string) {
  await player.goto("/hub", { waitUntil: "networkidle" });
  // On a phone or a small screen, the menu is behind a button.
  if (player.viewportSize()!.width < 1152) await player.getByRole("button", { name: "Toggle Sidebar" }).first().click();
  await player.getByRole("link", { name: "Live Quiz", exact: true }).first().click();
  await player.getByLabel("Room PIN").fill(pin);
  await player.getByRole("button", { name: "Join the quiz" }).click();
  await expect(player.getByText("You're in. Find your thinking space.")).toBeVisible();
}

/** A room where two players are waiting. Its quiz is cut to three questions, so nobody has to wait for twelve. */
async function fullLobby(host: Page, players: Page[], sql: Sql): Promise<Question[]> {
  await cleanUp(sql);
  const [{ id: quiz }] = await sql<{ id: string }>(`SELECT id FROM practice_quizzes WHERE title = $1`, [QUIZ]);
  await host.goto("/live/host", { waitUntil: "networkidle" });
  await host.getByLabel("Choose a published quiz").selectOption(quiz);
  await host.getByRole("button", { name: "Create a lobby" }).click();
  await expect(host.getByRole("region", { name: "Quiz lobby" })).toBeVisible();
  const { id, pin } = await room(sql);
  const [{ questions }] = await sql<{ questions: Question[] }>(
    `UPDATE live_sessions SET snapshot = jsonb_set(snapshot, '{questions}', (SELECT jsonb_agg(q) FROM (SELECT q FROM jsonb_array_elements(snapshot->'questions') q WHERE q->>'type' = 'single' LIMIT 3) AS short))
     WHERE id = $1 RETURNING snapshot->'questions' AS questions`,
    [id],
  );
  for (const player of players) await join(player, pin);
  return questions;
}

async function lockIn(player: Page, question: Question, right: boolean) {
  const choice = question.choices.find(({ id }) => (id === question.answer) === right)!;
  await player.getByRole("radio", { name: choice.text }).check();
  await player.getByRole("button", { name: "Lock in answer" }).click();
  await expect(player.getByText("Your answer is locked in.")).toBeVisible();
}

walk("open-room", async ({ as, step, shot, sql }) => {
  await cleanUp(sql);
  const page = await as("leader_demo");
  await page.goto("/hub", { waitUntil: "networkidle" });
  await step(1, async () => {
    await page.getByRole("link", { name: "Live Quiz", exact: true }).first().click();
    await page.getByRole("link", { name: "Host a quiz" }).click();
  });
  await step(2, async () => {
    const quiz = page.getByLabel("Choose a published quiz");
    await quiz.selectOption((await quiz.getByRole("option", { name: new RegExp(`^${QUIZ}`) }).getAttribute("value"))!);
    await page.getByLabel("Time for each question").selectOption({ label: "60 seconds" });
  });
  await step(3, async () => {
    await page.getByRole("button", { name: "Create a lobby" }).click();
    await expect(page.getByRole("region", { name: "Quiz lobby" })).toBeVisible();
  });
  const fullscreen = page.getByRole("button", { name: "Fullscreen" });
  await step(4, async () => {
    await page.getByRole("link", { name: "Projector mode" }).click();
    await expect(page.getByRole("link", { name: "Exit projector" })).toBeVisible();
    await fullscreen.click();
    await page.getByRole("button", { name: "Exit fullscreen" }).click();
  });
  const { pin } = await room(sql);
  await step(5, async () => {
    await join(await as("member_demo", { phone: true }), pin);
    await join(await as("alumni_demo"), pin);
    await expect(page.getByText("2 players have joined")).toBeVisible();
  });
  await shot(page, "lobby", {
    focus: [fullscreen, page.getByText(/^Your progress is private\./)],
    pad: 32,
    height: 1000,
    marks: { 4: [fullscreen, "above"], 5: page.getByLabel(/^Room PIN:/) },
  });
  // The introduction and a note: it isn't in the console, and the site tells nobody about the room.
  const tools = await as("leader_demo");
  await tools.goto("/admin", { waitUntil: "networkidle" });
  await expect(tools.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: /Live Quiz/ })).toHaveCount(0);
  expect(await sql(`SELECT title FROM notifications WHERE href LIKE '/live%'`)).toEqual([]);
  await cleanUp(sql);
});

walk("run-quiz", async ({ as, step, shot, sql }) => {
  const page = await as("leader_demo");
  const [first, second] = [await as("member_demo", { phone: true }), await as("alumni_demo")];
  const questions = await fullLobby(page, [first, second], sql);
  await sql(`UPDATE user_stats SET leaderboard_opt_in = true WHERE user_id = (SELECT id FROM "user" WHERE username = 'alumni_demo')`);
  await page.getByRole("link", { name: "Projector mode" }).click();
  await expect(page.getByRole("link", { name: "Exit projector" })).toBeVisible();
  await step(1, async () => {
    await page.getByRole("button", { name: "Start quiz" }).click();
    await expect(page.getByText("Question 1 of 3")).toBeVisible();
  });
  await step(2, async () => {
    await lockIn(first, questions[0], true);
    await expect(page.getByText("1 of 2 answers received.")).toBeVisible();
    await lockIn(second, questions[0], false);
    await expect(page.getByText("2 of 2 answers received.")).toBeVisible();
  });
  const reveal = page.getByRole("button", { name: "Reveal answer" });
  await shot(page, "question", {
    focus: [page.getByRole("button", { name: "Fullscreen" }), page.getByRole("region", { name: "Host controls" })],
    pad: 20,
    height: 1000,
    marks: { 2: [page.getByText("2 of 2 answers received."), "right"], 3: reveal },
  });
  await step(3, async () => {
    await reveal.click();
    await expect(page.getByRole("heading", { name: "The answer" })).toBeVisible();
    await expect(first.getByText(/^That's right!/)).toBeVisible();
  });
  await step(4, async () => {
    for (const question of questions.slice(1)) {
      await page.getByRole("button", { name: "Next question" }).click();
      await lockIn(first, question, true);
      await lockIn(second, question, true);
      await reveal.click();
      await expect(page.getByRole("heading", { name: "The answer" })).toBeVisible();
    }
  });
  await step(5, async () => {
    await page.getByRole("button", { name: "Finish & show results" }).click();
    await expect(page.getByRole("heading", { name: "The opt-in podium" })).toBeVisible();
  });
  // The result: XP for both, but only the person who turned leaderboards on is on the podium.
  for (const player of [first, second]) await expect(player.getByText(/Participation: \+10 XP/)).toBeVisible();
  const podium = page.getByRole("list", { name: "Opt-in results" });
  await expect(podium.getByText("Ava T.")).toBeVisible();
  await expect(podium.getByText("Maya R.")).toHaveCount(0);

  // The notes: nobody can join after the start, a player finds the way back, and a room can be closed early.
  await fullLobby(page, [first], sql);
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page.getByText("Question 1 of 3")).toBeVisible();
  const { pin } = await room(sql);
  await second.goto("/live", { waitUntil: "networkidle" });
  await second.getByLabel("Room PIN").fill(pin);
  await second.getByRole("button", { name: "Join the quiz" }).click();
  await expect(second.getByText(/^This lobby is closed/).first()).toBeVisible();
  await reopen(first);
  await expect(first.getByText("Question 1 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Fullscreen" }).click();
  await expect(page.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  await page.getByRole("button", { name: "Close room" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Close room" }).click();
  await expect(first.getByText("This room has closed")).toBeVisible();
  await page.getByRole("button", { name: "Exit fullscreen" }).click();

  // The other notes: a guest plays without XP, and the podium can stay empty.
  const guest = await as("guest_demo");
  const again = await fullLobby(page, [guest], sql);
  await page.getByRole("button", { name: "Start quiz" }).click();
  for (const [index, question] of again.entries()) {
    await lockIn(guest, question, true);
    await reveal.click();
    await page.getByRole("button", { name: index < again.length - 1 ? "Next question" : "Finish & show results" }).click();
  }
  await expect(page.getByRole("heading", { name: "The opt-in podium" })).toBeVisible();
  await expect(podium).toHaveCount(0);
  await expect(guest.getByRole("heading", { name: "The opt-in podium" })).toBeVisible();
  await expect(guest.getByText(/Participation: \+/)).toHaveCount(0);
  await cleanUp(sql);
});

walk("look-back", async ({ as, step, shot, sql }) => {
  const page = await as("leader_demo");
  const [first, second] = [await as("member_demo"), await as("alumni_demo")];
  const questions = await fullLobby(page, [first, second], sql);
  await page.getByRole("link", { name: "Projector mode" }).click();
  await expect(page.getByRole("link", { name: "Exit projector" })).toBeVisible();
  await page.getByRole("button", { name: "Start quiz" }).click();
  for (const [index, question] of questions.entries()) {
    await lockIn(first, question, index !== 1);
    await lockIn(second, question, true);
    await page.getByRole("button", { name: "Reveal answer" }).click();
    await page.getByRole("button", { name: index < questions.length - 1 ? "Next question" : "Finish & show results" }).click();
  }
  await expect(page.getByRole("heading", { name: "The opt-in podium" })).toBeVisible();
  const summary = page.getByText(/^Private host summary/);
  await expect(summary).toHaveCount(0);
  const exit = page.getByRole("link", { name: "Exit projector" });
  await step(1, () => exit.click());
  await step(2, async () => {
    await summary.click();
    await expect(page.getByText(/^2 correct · 3 answered/)).toBeVisible();
    await expect(page.getByText(/^3 correct · 3 answered/)).toBeVisible();
  });
  const details = page.getByRole("group").filter({ has: summary });
  await shot(page, "summary", { focus: details, pad: 16, height: 1000, marks: { 2: details.getByRole("list") } });
  // The notes: the room stays on the list, players only see their own numbers, and nobody else can open the room.
  const advisor = await as("admin");
  await advisor.goto(new URL(page.url()).pathname, { waitUntil: "networkidle" });
  await expect(advisor.getByText("This room isn't available")).toBeVisible();
  await reopen(page);
  await expect(summary).toBeVisible();
  await expect(first.getByRole("region", { name: "Your private progress" })).toBeVisible();
  await expect(first.getByText(/^Private host summary/)).toHaveCount(0);
  await cleanUp(sql);
});
