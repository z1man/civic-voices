import { expect, walk, type Page, type Sql } from "./walk";

const menu = (page: Page, name: string) => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name, exact: true });
const MEMBER = `(SELECT id FROM "user" WHERE username = 'member_demo')`;

/** member_demo hasn't done any quiz yet. */
async function noQuizzes(sql: Sql) {
  await sql(`DELETE FROM practice_attempts WHERE user_id = ${MEMBER}`);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'practice:%' OR key LIKE 'live:%'`);
}

/** Answers the questions that are left (the first choice each time, or the right word), up to the results. */
async function answerTheRest(page: Page, sql: Sql) {
  await page.waitForURL(/\/practice\/attempt\//);
  const [{ questions, answered }] = await sql<{ questions: { type: string; answer: string }[]; answered: number }>(
    `SELECT questions, jsonb_array_length(answers) AS answered FROM practice_attempts WHERE id = $1`,
    [new URL(page.url()).pathname.split("/").at(-1)],
  );
  for (const [index, question] of questions.entries()) {
    if (index < answered) continue;
    await expect(page.getByText(`Question ${index + 1} of ${questions.length}`)).toBeVisible();
    if (question.type === "short") await page.getByRole("textbox", { name: "Your answer" }).fill(question.answer);
    else await page.getByRole(question.type === "multi" ? "checkbox" : "radio").first().check();
    await page.getByRole("button", { name: "Check my answer" }).click();
    await page.getByRole("button", { name: index === questions.length - 1 ? "See my results" : "Next question" }).click();
  }
  await expect(page.getByRole("heading", { name: "Practice makes progress." })).toBeVisible();
}

walk("take-quiz", async ({ as, step, shot, sql }) => {
  await noQuizzes(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Practice").click();
    const library = page.getByRole("region", { name: "Find your next question" });
    const topics = library.getByRole("combobox", { name: "Filter by topic" });
    await expect(topics.getByRole("option", { name: "All topics" })).toHaveAttribute("value", "all");
    await topics.selectOption({ label: "Speaking" });
    await library.getByRole("button", { name: "Find quizzes" }).click();
    await expect(library.getByRole("link", { name: /Community and Service/ })).toHaveCount(0);
    await library.getByRole("link", { name: /Public Speaking Skills/ }).click();
  });
  await step(2, () => page.getByRole("button", { name: "Start practice" }).click());
  const answer = page.getByRole("radio", { name: "Start with a question, a short story or a surprising fact" });
  await step(3, async () => {
    await answer.check();
    await page.getByRole("button", { name: "Check my answer" }).click();
  });
  const next = page.getByRole("button", { name: "Next question" });
  await expect(page.getByText("Nice thinking!")).toBeVisible();
  await expect(answer).toBeDisabled();
  await page.mouse.move(0, 0);
  const card = page.locator("form").filter({ has: next });
  await shot(page, "explained", { focus: [page.getByText("Question 1 of 12"), card], height: 1020, marks: { 4: [next, "right"] } });
  await step(4, async () => {
    await expect(page.getByText("A hook grabs attention in the first few seconds")).toBeVisible();
    await next.click();
  });
  // The first note: stop, and go on with question 2.
  await expect(page.getByText("Question 2 of 12")).toBeVisible();
  await page.goto("/practice/public-speaking-skills");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Start practice" }).click();
  await expect(page.getByText("Question 2 of 12")).toBeVisible();
  // Step 5 is the button "See my results" after the last question.
  await step(5, () => answerTheRest(page, sql));
  await expect(page.getByText(/^\d+ \/ 12$/)).toBeVisible();
  await expect(page.getByRole("region", { name: "What you learned" }).getByRole("article")).toHaveCount(12);
  // The other notes: nobody else can open it, and the finished quiz can be started again.
  const leader = await as("leader_demo");
  await leader.goto(new URL(page.url()).pathname);
  await expect(leader.getByRole("heading", { name: "This practice page is not available" })).toBeVisible();
  await page.goto("/practice/public-speaking-skills");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Start practice" }).click();
  await expect(page.getByText("Question 1 of 12")).toBeVisible();
});

walk("daily-challenge", async ({ as, step, shot, sql }) => {
  await noQuizzes(sql);
  const page = await as("member_demo");
  await page.goto("/practice");
  await expect(page.getByRole("region", { name: "Daily challenge" }).getByRole("link", { name: "Today's challenge" })).toBeVisible();
  await menu(page, "My Hub").click();
  const card = page.getByRole("region", { name: "Daily challenge" });
  const open = card.getByRole("link", { name: "Today's challenge" });
  await shot(page, "daily", { focus: card, marks: { 1: open } });
  await step(1, () => open.click());
  await step(2, () => page.getByRole("button", { name: "Take today's challenge" }).click());
  // Step 3 ends with the button "See my results".
  await step(3, () => answerTheRest(page, sql));
  const results = page.getByRole("region", { name: "Practice makes progress." });
  await expect(results.getByText("Today's challenge")).toBeVisible();
  await expect(results.getByText("Completed", { exact: true })).toBeVisible();
  await menu(page, "My Hub").click();
  await expect(card.getByText("A new one arrives tomorrow.")).toBeVisible();
});

walk("look-back", async ({ as, step, sql }) => {
  await noQuizzes(sql);
  // Two finished quizzes, and one that was left in the middle.
  await sql(
    `INSERT INTO practice_attempts (id, user_id, quiz_id, quiz_slug, title, mode, day_key, questions, answers, correct, total, reward_xp, started_at, completed_at)
     SELECT gen_random_uuid()::text, ${MEMBER}, q.id, q.slug, q.title, 'practice', '2026-12-01', s.questions,
       CASE WHEN q.slug = 'media-literacy' THEN '[]'::jsonb ELSE s.answers END, CASE WHEN q.slug = 'media-literacy' THEN 0 ELSE s.total END, s.total, 0,
       now() - interval '3 days', CASE q.slug WHEN 'grammar-and-punctuation' THEN now() - interval '2 days' WHEN 'persuasive-techniques' THEN now() - interval '1 day' END
     FROM practice_quizzes q JOIN LATERAL (
       SELECT count(*)::int AS total, jsonb_agg(p.content || jsonb_build_object('id', p.id) ORDER BY p.position) AS questions,
         jsonb_agg(jsonb_build_object('questionId', p.id, 'answer', p.content->'answer', 'correct', true, 'answeredAt', '2026-12-01T20:00:00.000Z') ORDER BY p.position) AS answers
       FROM practice_questions p WHERE p.quiz_id = q.id) s ON true
     WHERE q.slug IN ('grammar-and-punctuation', 'persuasive-techniques', 'media-literacy')`,
  );
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Practice").click();
    await page.getByRole("link", { name: "My history" }).click();
  });
  const list = page.getByRole("main").getByRole("link", { name: /correct/ });
  await expect(list).toHaveCount(2);
  await expect(list.first()).toHaveText(/Persuasive Techniques/);
  await step(2, () => list.first().click());
  await step(3, async () => {
    const learned = page.getByRole("region", { name: "What you learned" });
    await expect(learned.getByText("Your answer:").first()).toBeVisible();
    await expect(learned.getByRole("article")).toHaveCount(12);
  });
});

walk("live-quiz", async ({ as, step, shot, sql }) => {
  await noQuizzes(sql);
  await sql(`DELETE FROM live_sessions`);
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id = ${MEMBER}`);
  const host = await as("leader_demo");
  await host.goto("/live/host");
  await host.waitForLoadState("networkidle");
  await host.getByRole("combobox", { name: "Choose a published quiz" }).selectOption({ label: "Public Speaking Skills · 12 questions" });
  await host.getByRole("combobox", { name: "Time for each question" }).selectOption({ label: "60 seconds" });
  await host.getByRole("button", { name: "Create a lobby" }).click();
  const pin = (await host.getByLabel(/^Room PIN/).innerText()).trim();
  // Three questions are enough to see how it goes.
  await sql(`UPDATE live_sessions SET snapshot = jsonb_set(snapshot, '{questions}', jsonb_path_query_array(snapshot, '$.questions[0 to 2]')) WHERE pin = $1`, [pin]);

  const phone = await as("member_demo", { phone: true });
  await phone.goto("/hub");
  await phone.waitForLoadState("networkidle");
  await step(1, async () => {
    await phone.getByRole("banner").getByRole("button", { name: "Toggle Sidebar" }).click();
    await phone.getByRole("dialog").getByRole("link", { name: "Live Quiz" }).click();
  });
  await step(2, async () => {
    await phone.getByRole("textbox", { name: "Room PIN" }).fill(pin);
    await phone.getByRole("button", { name: "Join the quiz" }).click();
  });
  await expect(phone.getByRole("heading", { name: "You're in. Find your thinking space." })).toBeVisible();
  await step(3, async () => {
    await host.getByRole("button", { name: "Start quiz" }).click();
    await expect(phone.getByText("Question 1 of 3")).toBeVisible();
  });
  // The first note: someone who comes now can't get in.
  const late = await as("alumni_demo");
  await late.goto("/live");
  await late.waitForLoadState("networkidle");
  await late.getByRole("textbox", { name: "Room PIN" }).fill(pin);
  await late.getByRole("button", { name: "Join the quiz" }).click();
  await expect(late.getByText(/^This lobby is closed\./)).toBeVisible();

  const lock = phone.getByRole("button", { name: "Lock in answer" });
  await step(4, async () => {
    const answer = phone.getByRole("radio", { name: /Start with a question, a short story or a surprising fact/ });
    await answer.check();
    await answer.blur();
    await shot(phone, "live", { focus: phone.getByRole("region", { name: "Which is the strongest way to open a speech?" }), pad: 12, height: 1150, marks: { 4: [lock, "above"] } });
    await lock.click();
  });
  await expect(phone.getByText("Your answer is locked in.")).toBeVisible();
  await expect(lock).toBeHidden();
  await step(5, async () => {
    await host.getByRole("button", { name: "Reveal answer" }).click();
    await expect(phone.getByText(/^That's right! \+(\d{3}|1,?000) points\.$/)).toBeVisible();
    await expect(phone.getByText("A hook grabs attention in the first few seconds")).toBeVisible();
    await host.getByRole("button", { name: "Next question" }).click();
    await expect(phone.getByText("Question 2 of 3")).toBeVisible();
  });
  // The second note: come back through "Your rooms".
  await phone.goto("/live");
  await phone.getByRole("main").getByRole("link", { name: "Public Speaking Skills" }).click();
  await expect(phone.getByRole("heading", { name: "Your rooms" })).toBeHidden();
  const progress = phone.getByRole("region", { name: "Your private progress" });
  await expect(progress.getByText("1 / 3")).toBeVisible();
  // To the end, without an answer to the other two.
  await host.getByRole("button", { name: "Reveal answer" }).click();
  await host.getByRole("button", { name: "Next question" }).click();
  await host.getByRole("button", { name: "Reveal answer" }).click();
  await host.getByRole("button", { name: "Finish & show results" }).click();
  await expect(phone.getByRole("heading", { name: "A little more confident, together." })).toBeVisible();
  await expect(progress.getByText("Only you and this room's host can see these results.")).toBeVisible();
  // The last note: the podium only knows people who turned the leaderboards on.
  const podium = phone.getByRole("region", { name: "The opt-in podium" });
  await expect(podium.getByText("Everyone's own progress still counts")).toBeVisible();
  await phone.goto("/hub/settings");
  await phone.waitForLoadState("networkidle");
  await phone.getByRole("switch", { name: "Show me on club leaderboards" }).click();
  await expect(phone.getByRole("switch", { name: "Show me on club leaderboards" })).toBeChecked();
  await expect.poll(async () => (await sql(`SELECT 1 FROM user_stats WHERE user_id = ${MEMBER} AND leaderboard_opt_in`)).length).toBe(1);
  await phone.goto("/live");
  await phone.getByRole("main").getByRole("link", { name: "Public Speaking Skills" }).click();
  await expect(podium.getByText("Maya R.")).toBeVisible();
  await sql(`UPDATE user_stats SET leaderboard_opt_in = false WHERE user_id = ${MEMBER}`);
});
