import { expect, walk, type Page, type Sql } from "./walk";

const menu = (page: Page, name: string) => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name, exact: true });
/** The tabs at the top of every page of Speech Studio. */
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Speech Studio" }).getByRole("link", { name, exact: true });
const userId = (username: string) => `(SELECT id FROM "user" WHERE username = '${username}')`;

const TITLE = "Two lamps for our park";
const REFLECTION = "My opening worked: people looked up when I described the locked gate. Next time I want to slow down before my last sentence.";

async function noSpeeches(sql: Sql) {
  await sql(`DELETE FROM speech_logs`);
  await sql(`DELETE FROM notifications WHERE type IN ('speech_request', 'speech_feedback', 'moderation')`);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'speech:%' OR key LIKE 'admin:moderate:%'`);
}

/** An approved speech of this person, given yesterday. Returns its id. */
async function approvedSpeech(sql: Sql, username: string) {
  const [log] = await sql<{ id: string }>(
    `INSERT INTO speech_logs (id, speaker_id, title, speech_type_id, spoken_at, duration_sec, reflection, status)
     VALUES (gen_random_uuid()::text, ${userId(username)}, $1, 'elevator-pitch', now() - interval '1 day', 52, $2, 'published') RETURNING id`,
    [TITLE, REFLECTION],
  );
  return log.id;
}

/** A student leader approves what is waiting. With pre-moderation on, that comes before anyone else can read it. */
async function approve(leader: Page, type: "speech_log" | "speech_feedback", text: string) {
  await leader.goto(`/admin/moderation?type=${type}`);
  await leader.waitForLoadState("networkidle");
  await leader.getByRole("listitem").filter({ hasText: text }).getByRole("button", { name: "Approve", exact: true }).click();
  await expect(leader.getByText("Approved. The author was told.")).toBeVisible();
}

walk("draw-topic", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Speech Studio").click();
    await tab(page, "Table Topics").click();
  });
  const category = page.getByRole("combobox", { name: "Choose a category" });
  const level = page.getByRole("combobox", { name: "Choose your stretch" });
  await step(2, async () => {
    await category.selectOption({ label: "Our community · 22" });
    await level.selectOption({ label: "Warm-up" });
  });
  const again = page.getByRole("button", { name: "Draw another" });
  const question = page.getByText("One clear point. One example. One memorable closing line.").locator("xpath=preceding-sibling::*[1]");
  await step(3, async () => {
    await page.getByRole("button", { name: "Draw a prompt" }).click();
    const first = await question.innerText();
    await again.click();
    await expect(question).not.toHaveText(first);
    // A longer question fills the card in the picture.
    while ((await question.innerText()).length < 80) await again.click();
  });
  const go = page.getByRole("link", { name: "Try it with the timer" });
  await page.mouse.move(0, 0);
  await again.blur();
  await shot(page, "draw", { focus: [page.getByRole("navigation", { name: "Speech Studio" }), page.getByText(/^A prompt is an invitation/)], pad: 30, height: 900, marks: { 1: [tab(page, "Table Topics"), "above"], 2: category, 3: again, 4: [go, "right"] } });
  const drawn = (await question.innerText()).trim();
  await step(4, () => go.click());
  await expect(page.getByRole("button", { name: "Start speaking" })).toBeVisible();
  await expect(page.getByText(drawn)).toBeVisible();
  // The note: every question comes once, until someone leaves the page or resets the deck.
  await tab(page, "Table Topics").click();
  await category.selectOption({ label: "Our community · 22" });
  await level.selectOption({ label: "Warm-up" });
  const total = Number((await page.getByText(/ cards left$/).innerText()).match(/of (\d+) cards/)![1]);
  await expect(page.getByText(`${total} of ${total} cards left`)).toBeVisible();
  await page.getByRole("button", { name: "Draw a prompt" }).click();
  for (let card = 1; card < total; card += 1) await again.click();
  await expect(page.getByText(`0 of ${total} cards left`)).toBeVisible();
  await expect(again).toBeDisabled();
  await page.getByRole("button", { name: "Reset deck" }).click();
  await expect(page.getByText(`${total} of ${total} cards left`)).toBeVisible();
});

walk("time-speech", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  // So nobody has to wait: the page's clock jumps forward.
  await page.clock.install();
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Speech Studio").click();
    await tab(page, "Timing lights").click();
  });
  const type = page.getByRole("combobox", { name: "Speech type" });
  await step(2, async () => {
    await type.selectOption({ label: "Elevator Pitch" });
    for (const [light, time] of [["Green", "00:30"], ["Yellow", "00:45"], ["Red", "01:00"]]) {
      await expect(page.getByRole("term").filter({ hasText: light }).locator("xpath=following-sibling::*[1]")).toHaveText(time);
    }
  });
  await step(3, () => page.getByRole("button", { name: "Start speaking" }).click());
  const pause = page.getByRole("button", { name: "Pause" });
  await step(4, async () => {
    await expect(page.getByText("Before green · build your message")).toBeVisible();
    await page.clock.fastForward("00:31");
    await expect(page.getByText("Green · minimum time reached")).toBeVisible();
    await page.clock.fastForward("00:16");
    const yellow = page.getByText("Yellow · head toward your close");
    await expect(yellow).toBeVisible();
    await page.mouse.move(0, 0);
    await pause.blur();
    await expect(page.getByRole("timer")).toHaveText("00:48");
    await shot(page, "timer", {
      focus: [page.getByRole("navigation", { name: "Speech Studio" }), page.getByText(/^No recording, no uploads\./)],
      pad: 30,
      height: 1100,
      marks: { 1: [tab(page, "Timing lights"), "above"], 2: [type, "right"], 4: [yellow, "above"], 5: pause },
    });
    await page.clock.fastForward("00:13");
    await expect(page.getByText("Red · wrap up")).toBeVisible();
  });
  await step(5, () => pause.click());
  await expect(page.getByText("Paused · take a breath")).toBeVisible();
  const spoken = await page.getByRole("timer").innerText();
  // The result and the notes.
  const [minutes, seconds] = spoken.split(":").map(Number);
  await page.getByRole("link", { name: "Log this practice" }).click();
  await expect(page.getByRole("spinbutton", { name: "Duration in seconds" })).toHaveValue(String(minutes * 60 + seconds));
  await tab(page, "Timing lights").click();
  await expect(page.getByRole("timer")).toHaveText("00:00");
  await page.getByRole("button", { name: "Projector / fullscreen" }).click();
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(page.getByRole("term").filter({ hasText: "Grace ends" }).locator("xpath=following-sibling::*[1]")).toHaveText("02:30");
  await type.selectOption({ label: "Custom Timing" });
  await page.getByRole("spinbutton", { name: "green" }).fill("20");
  await page.getByRole("spinbutton", { name: "yellow" }).fill("40");
  await page.getByRole("spinbutton", { name: "red" }).fill("50");
  await page.getByRole("button", { name: "Apply & reset" }).click();
  await expect(page.getByRole("definition").first()).toHaveText("00:20");
});

walk("log-speech", async ({ as, step, shot, sql }) => {
  await noSpeeches(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Speech Studio").click();
    await tab(page, "My speech log").click();
  });
  await step(2, () => page.getByRole("link", { name: "Log a speech" }).first().click());
  const title = page.getByRole("textbox", { name: "Speech title" });
  const date = page.getByLabel("Date spoken · club time");
  await step(3, async () => {
    await title.fill(TITLE);
    await page.getByRole("combobox", { name: "Speech type" }).selectOption({ label: "Elevator Pitch" });
    const yesterday = new Date(`${await date.inputValue()}T12:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    await date.fill(yesterday.toISOString().slice(0, 10));
  });
  const duration = page.getByRole("spinbutton", { name: "Duration in seconds" });
  await step(4, async () => {
    await duration.fill("52");
    await expect(page.getByText("For example, 90 = 1 minute 30 seconds.")).toBeVisible();
  });
  const reflection = page.getByRole("textbox", { name: "Your reflection · optional" });
  await step(5, () => reflection.fill(REFLECTION));
  const save = page.getByRole("button", { name: "Save private speech" });
  await reflection.blur();
  await shot(page, "log", { focus: page.locator("form").filter({ has: save }), height: 1100, marks: { 3: title, 4: [duration, "right"], 5: reflection, 6: [save, "above"] } });
  await step(6, () => save.click());
  await expect(page.getByRole("heading", { name: TITLE, level: 1 })).toBeVisible();
  await expect(page.getByText("Awaiting approval")).toBeVisible();
  // Nobody else gets in, and the approval arrives as a notification.
  const path = new URL(page.url()).pathname;
  const other = await as("alumni_demo");
  await other.goto(path);
  await expect(other.getByRole("heading", { name: "This speech isn't available" })).toBeVisible();
  await approve(await as("leader_demo"), "speech_log", TITLE);
  await page.goto("/hub/notifications");
  await page.getByRole("link", { name: "Your speech log was approved" }).click();
  await expect(page.getByRole("main").getByText("Approved", { exact: true })).toBeVisible();
  await other.reload();
  await expect(other.getByRole("heading", { name: "This speech isn't available" })).toBeVisible();
  // Changing it sends it back to approval; deleting it is at the bottom.
  await page.getByRole("link", { name: "Edit log" }).click();
  await title.fill("Two lamps for Lake Park");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Two lamps for Lake Park", level: 1 })).toBeVisible();
  await expect(page.getByText("Awaiting approval")).toBeVisible();
  await page.getByRole("button", { name: "Delete speech" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete speech" }).click();
  await expect(page.getByRole("heading", { name: "Every confident voice starts somewhere" })).toBeVisible();
});

walk("ask-feedback", async ({ as, step, shot, sql }) => {
  await noSpeeches(sql);
  const id = await approvedSpeech(sql, "member_demo");
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Speech Studio").click();
    await tab(page, "My speech log").click();
    await page.getByRole("link", { name: TITLE }).click();
    await expect(page.getByRole("heading", { name: "Choose your reviewers" })).toBeVisible();
    await expect(page.getByRole("main").getByText("Approved", { exact: true })).toBeVisible();
  });
  await page.waitForLoadState("networkidle");
  const person = page.getByRole("combobox", { name: "Choose who can read this log" });
  await step(2, async () => {
    await page.getByRole("searchbox", { name: "Find a reviewer" }).fill("Ava");
    await expect(person.getByRole("option")).toHaveCount(2);
    await person.selectOption({ label: "Ava T. (@alumni_demo)" });
  });
  const share = page.getByRole("button", { name: "Share this log & request feedback" });
  await page.getByRole("searchbox", { name: "Find a reviewer" }).fill("");
  await expect(person.getByRole("option", { name: "Ava T. (@alumni_demo)" })).toBeAttached();
  await person.selectOption({ label: "Ava T. (@alumni_demo)" });
  await page.getByRole("searchbox", { name: "Find a reviewer" }).blur();
  await shot(page, "invite", { focus: [page.getByRole("heading", { name: "Choose your reviewers" }), page.getByText("Choosing a reviewer shares this log's title"), page.locator("form").filter({ has: share })], height: 1100, marks: { 2: [person, "above"], 3: [share, "right"] } });
  await step(3, () => share.click());
  await expect(page.getByText("Invitation saved.")).toBeVisible();
  await expect(page.getByText("@alumni_demo · invited to this speech")).toBeVisible();
  // Nobody is chosen by accident for a second invitation.
  await expect(person).toHaveValue("");
  // The classmate answers, and a leader approves it. (What the classmate does is the next task.)
  await sql(
    `INSERT INTO speech_feedback (id, request_id, author_id, ratings, glow, grow, example, status)
     SELECT gen_random_uuid()::text, r.id, r.reviewer_id, '{"structure":3,"delivery-voice":3,"body-language":4,"content-evidence":3,"audience-connection":4,"language":3,"time-management":2}',
       'The locked gate was a strong opening. I could picture it right away.', 'Try a two-second pause before your last sentence, so your request has room to land.',
       'When you said "two lamps, one path", you looked at each side of the room.', 'pending'
     FROM speech_feedback_requests r WHERE r.log_id = $1`,
    [id],
  );
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ava T.'s feedback" })).toBeHidden();
  await approve(await as("leader_demo"), "speech_feedback", "The locked gate was a strong opening.");
  await step(4, async () => {
    await page.goto("/hub/notifications");
    await page.getByRole("link", { name: "Kind feedback is ready" }).click();
    await expect(page.getByRole("heading", { name: "Feedback for your next step" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ava T.'s feedback" })).toBeVisible();
    await expect(page.getByText("Try a two-second pause before your last sentence")).toBeVisible();
  });
  // The notes: the classmate sees the speech until the invitation is taken back; the feedback stays.
  const other = await as("alumni_demo");
  await other.goto(`/speech/log/${id}`);
  await expect(other.getByText(REFLECTION)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Revoke", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revoke invitation" }).click();
  await expect(page.getByRole("heading", { name: "No reviewers invited" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ava T.'s feedback" })).toBeVisible();
  await other.reload();
  await expect(other.getByRole("heading", { name: "This speech isn't available" })).toBeVisible();
});

walk("give-feedback", async ({ as, step, sql }) => {
  await noSpeeches(sql);
  const id = await approvedSpeech(sql, "alumni_demo");
  // The speaker invites member_demo, who gets a notification.
  const speaker = await as("alumni_demo");
  await speaker.goto(`/speech/log/${id}`);
  await speaker.waitForLoadState("networkidle");
  await speaker.getByRole("combobox", { name: "Choose who can read this log" }).selectOption({ label: "Maya R. (@member_demo)" });
  await speaker.getByRole("button", { name: "Share this log & request feedback" }).click();
  await expect(speaker.getByText("Invitation saved.")).toBeVisible();

  const page = await as("member_demo");
  await page.goto("/hub/notifications");
  await expect(page.getByRole("link", { name: "A speaker invited your feedback" })).toBeVisible();
  await step(1, async () => {
    await menu(page, "Speech Studio").click();
    await tab(page, "Feedback requests").click();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "Review this speech" }).click();
    await expect(page.getByText(REFLECTION)).toBeVisible();
  });
  await step(3, async () => {
    const levels = page.getByRole("group", { name: "Seven ways to grow" });
    const parts = levels.getByRole("combobox");
    await expect(parts).toHaveCount(7);
    for (const part of await parts.all()) await part.selectOption({ label: "3 · Strong" });
    await levels.getByText("Compare all levels").first().click();
    await expect(levels.getByRole("term").filter({ hasText: "1 · Getting started" }).first()).toBeVisible();
  });
  await step(4, async () => {
    await page.getByRole("textbox", { name: "Glow · a specific strength" }).fill("Your first sentence worked: I could see the locked gate and wanted to know what comes next.");
    await page.getByRole("textbox", { name: "Grow · one doable next step" }).fill("Say your request twice, once at the start and once at the end.");
    await page.getByRole("textbox", { name: "A moment you noticed" }).fill("You smiled before you said thank you, and the room relaxed.");
  });
  await step(5, () => page.getByRole("button", { name: "Send kind feedback" }).click());
  await expect(page.getByText("Thanks! Only you and moderators can see this until it is approved.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save my feedback changes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Maya R.'s feedback" })).toBeVisible();
  await expect(page.getByText("Awaiting approval")).toBeVisible();
  // The speaker reads it once it's approved, not before.
  const feedback = speaker.getByRole("heading", { name: "Maya R.'s feedback" });
  await speaker.reload();
  await expect(speaker.getByRole("heading", { name: "Feedback for your next step" })).toBeVisible();
  await expect(feedback).toBeHidden();
  await approve(await as("leader_demo"), "speech_feedback", "Your first sentence worked");
  await speaker.reload();
  await expect(feedback).toBeVisible();
  // The last note: change it, or delete it.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Save my feedback changes" })).toBeVisible();
  await page.getByRole("button", { name: "Delete my feedback" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete feedback" }).click();
  await expect(page.getByRole("button", { name: "Send kind feedback" })).toBeVisible();
});
