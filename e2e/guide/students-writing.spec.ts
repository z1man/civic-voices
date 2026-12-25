import { expect, walk, type Page, type Sql } from "./walk";

const menu = (page: Page, name: string) => page.getByRole("navigation", { name: "Members area" }).getByRole("link", { name, exact: true });
/** The tabs of the Writing Lab: "My desk", "Prompts", "Give feedback". */
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Writing Lab" }).getByRole("link", { name, exact: true });

const TITLE = "Leave the Park Lights On";
const TEXT = [
  "Our park closes at dusk, and that is exactly when families have time to go.",
  "Picture a father who finishes work at six. In winter it is already dark, the gate is locked, and his daughter's new bike stays in the garage. Two lamps on the main path would change that.",
  "So here is my ask: write to the parks department this week and tell them which evening you would use the park.",
].join("\n\n");
/** The same piece, a few paragraphs longer. */
const LONG_TEXT = TEXT.replace(
  "\n\nSo here is my ask",
  [
    "",
    "First, light keeps people safe. Right now the shortcut behind the swings is so dark that my friends and I walk the long way around. With a lamp at each end, you could see who is coming and where you put your feet.",
    "Second, light makes room for more people. The soccer team needs the field at five. Grandparents like the quiet hour after dinner. If the park stays open until eight, nobody has to go home early.",
    "Some neighbors worry about the cost, and about light in their windows. That's fair. But new lamps point down, use little power, and can switch off at eight.",
    "So here is my ask",
  ].join("\n\n"),
);
const QUESTION = "Is my request clear? And does the second paragraph make you care?";
const GLOW = "The strongest part was the father and the bike in paragraph 2. I could see the locked gate.";
const GROW = "One thing to try: say in the first paragraph that you want two lamps, so readers know where you're going.";
const WONDERED = "What do you want readers to write in their message to the parks department?";

/** Only the pieces of the demo content are left. */
async function onlyDemoPieces(sql: Sql) {
  await sql(`DELETE FROM writing_drafts WHERE id NOT LIKE 'b3a1f0de-%'`);
  await sql(`DELETE FROM blog_posts WHERE source = 'writing_lab'`);
  await sql(`DELETE FROM notifications WHERE type IN ('writing_feedback', 'moderation')`);
  await sql(`DELETE FROM rate_limits WHERE key LIKE 'writing:%' OR key LIKE 'admin:moderate:%'`);
}

/** A piece of this person. `shared`: its version 1 is approved and with readers. Returns its id. */
async function piece(sql: Sql, username: string, { shared = false, text = TEXT } = {}) {
  await onlyDemoPieces(sql);
  const [draft] = await sql<{ id: string }>(
    `INSERT INTO writing_drafts (id, author_id, title, genre, body, word_count, word_target, stage, shared_version, share_status, shared_at, rewarded_at)
     SELECT gen_random_uuid()::text, id, $2, 'persuasive', $3, $4, 250, $5, $6, $7, $8, now() FROM "user" WHERE username = $1 RETURNING id`,
    [username, TITLE, text, text.split(/\s+/).length, ...(shared ? ["sharing", 1, "published", new Date()] : ["drafting", null, null, null])],
  );
  if (shared) {
    await sql(
      `INSERT INTO writing_versions (id, draft_id, number, title, genre, body, word_count, note, focus, shared_at)
       VALUES (gen_random_uuid()::text, $1, 1, $2, 'persuasive', $3, $4, 'Shared for feedback', $5, now())`,
      [draft.id, TITLE, text, text.split(/\s+/).length, QUESTION],
    );
  }
  return draft.id;
}

/** "Saved" at the bottom, as people see it (screen readers hear a copy of it). */
const saved = (page: Page) => page.getByText(/^Saved/).filter({ has: page.locator("time") });

/** Opens the piece on "My desk", starting from the menu. */
async function openPiece(page: Page) {
  await page.goto("/hub");
  await menu(page, "Writing Lab").click();
  await expect(tab(page, "My desk")).toHaveAttribute("aria-current", "page");
  await page.getByRole("region", { name: "Your drafts" }).getByRole("link", { name: TITLE }).click();
  await expect(saved(page)).toBeVisible();
}

/** A student leader approves what is waiting. With pre-moderation on, that comes before anyone else can read it. */
async function approve(leader: Page, type: "writing_share" | "writing_review", text: string) {
  await leader.goto(`/admin/moderation?type=${type}`);
  await leader.waitForLoadState("networkidle");
  await leader.getByRole("listitem").filter({ hasText: text }).getByRole("button", { name: "Approve", exact: true }).click();
  await expect(leader.getByText("Approved. The author was told.")).toBeVisible();
}

const textBox = (page: Page) => page.getByRole("textbox", { name: "Your draft" });

walk("start-piece", async ({ as, step, shot, sql }) => {
  await onlyDemoPieces(sql);
  const page = await as("member_demo");
  await page.goto("/hub");
  const start = page.getByRole("button", { name: "Start writing" });
  await step(1, () => menu(page, "Writing Lab").click());
  await step(2, async () => {
    await page.getByRole("link", { name: "New draft" }).click();
    await page.waitForLoadState("networkidle");
    await page.getByRole("radiogroup", { name: "What are you writing?" }).getByRole("radio", { name: /^Story/ }).click();
  });
  // Without a title and with the suggested goal, that is all.
  await start.click();
  await expect(textBox(page)).toBeVisible();
  await menu(page, "Writing Lab").click();
  await step(3, async () => {
    await tab(page, "Prompts").click();
    await page.getByRole("link", { name: "Write about this : Library Hours: Longer or Just Right?" }).click();
  });
  await expect(page.getByRole("region", { name: "The prompt" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await step(4, async () => {
    await page.getByRole("textbox", { name: /^Title/ }).fill("Two More Hours on Saturday");
    await page.getByRole("spinbutton", { name: /^Word goal/ }).fill("200");
    await start.click();
  });
  await expect(saved(page)).toBeVisible();
  const letter =
    "Dear members of the library board,\n\nOn Saturdays our library closes at five. That is when my soccer game ends, and when many parents come home from work.\n\nTwo more hours would change who can use it. Students could finish a project together. Families could pick up books on the way to dinner.\n\nPlease try it for three months and count who comes.";
  await step(5, async () => {
    await textBox(page).fill(letter);
    await expect(page.getByRole("region", { name: "Word goal" }).getByText(`${letter.split(/\s+/).length} of 200 words`)).toBeVisible();
    await expect(saved(page)).toBeVisible();
  });
  await textBox(page).blur();
  await page.mouse.move(0, 0);
  await expect(page.getByText("Saving…")).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "editor", { marks: { 1: [menu(page, "Writing Lab"), "inside"], 5: [saved(page), "right"] } });
  // The notes: losing the connection, and the word goal.
  await page.context().setOffline(true);
  await textBox(page).press("Control+End");
  await textBox(page).pressSequentially(" We will help.");
  await expect(page.getByText("Couldn't save, retrying…")).toBeVisible();
  await expect(textBox(page)).toHaveValue(/We will help\.$/);
  await page.context().setOffline(false);
  await expect(saved(page)).toBeVisible();
  await page.getByRole("button", { name: "Change goal" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Kind of writing" })).toBeVisible();
  await page.keyboard.press("Escape");
  // The result, on another device, with the newest words.
  const phone = await as("member_demo", { phone: true });
  await phone.goto("/writing");
  await phone.getByRole("region", { name: "Your drafts" }).getByRole("link", { name: "Two More Hours on Saturday" }).click();
  await expect(textBox(phone)).toHaveValue(/We will help\.$/);
  // Leaders can't open it.
  const leader = await as("leader_demo");
  await leader.goto(new URL(page.url()).pathname);
  await expect(leader.getByRole("heading", { name: "This draft isn't available" })).toBeVisible();
});

walk("versions", async ({ as, step, shot, sql }) => {
  const id = await piece(sql, "member_demo");
  const page = await as("member_demo");
  await step(1, async () => {
    // On "My desk".
    await openPiece(page);
    await page.getByRole("button", { name: "Save a version" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "What's in this version?" }).fill("First full draft");
    await page.getByRole("button", { name: "Save version", exact: true }).click();
  });
  await expect(page.getByText("Saved as version 1.")).toBeVisible();
  const changed = TEXT.replace("Our park closes at dusk, and that is exactly when families have time to go.", "Our park needs two lamps. It closes at dusk, and that is when families have time to go.").replace(", and his daughter's new bike stays in the garage", "");
  await textBox(page).fill(changed);
  await expect(saved(page)).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Version 1 and your text now" });
  await step(3, async () => {
    await page.getByRole("tab", { name: /^Versions/ }).click();
    await page.getByRole("button", { name: "Compare version 1" }).click();
    await expect(dialog.getByRole("insertion").filter({ hasText: "needs two lamps." })).toBeVisible();
    await expect(dialog.getByRole("deletion").filter({ hasText: "and his daughter's new bike stays in the garage" })).toBeVisible();
  });
  const restore = dialog.getByRole("button", { name: "Restore version 1" });
  await expect(dialog.getByRole("button", { name: "Close" }).first()).toBeVisible();
  await dialog.getByRole("region", { name: "Changes" }).blur();
  await page.mouse.move(0, 0);
  await shot(page, "compare", { focus: dialog, marks: { 4: [restore, "above"] } });
  await step(4, () => restore.click());
  await expect(textBox(page)).toHaveValue(TEXT);
  await expect(page.getByText("Before going back to version 1")).toBeVisible();
  await expect(page.getByText("The latest 20 are kept.")).toBeVisible();
  const phone = await as("member_demo", { phone: true });
  await phone.goto(`/writing/${id}`);
  await phone.waitForLoadState("networkidle");
  await phone.getByRole("button", { name: /^Versions/ }).click();
  await expect(phone.getByRole("dialog").getByRole("button", { name: "Compare version 1" })).toBeVisible();
});

walk("ask-feedback", async ({ as, step, shot, sql }) => {
  const id = await piece(sql, "member_demo");
  const page = await as("member_demo");
  await step(1, async () => {
    // On "My desk".
    await openPiece(page);
    await page.getByRole("button", { name: "Ask for feedback" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Ask for feedback?" });
  const question = dialog.getByRole("textbox", { name: "What should readers look for?" });
  const share = dialog.getByRole("button", { name: "Share this version" });
  await step(2, () => question.fill(QUESTION));
  await question.blur();
  await shot(page, "ask", { focus: dialog, height: 900, marks: { 2: question, 3: [share, "above"] } });
  await step(3, () => share.click());
  await expect(page.getByText("Version 1 is waiting for approval")).toBeVisible();
  // Nobody can read it before a leader approves it; then every member can, but no guest.
  const member = await as("alumni_demo");
  const link = member.getByRole("link", { name: TITLE });
  await member.goto("/writing/review");
  await expect(member.getByRole("link", { name: "How to Run a Five-Minute Icebreaker" })).toBeVisible();
  await expect(link).toBeHidden();
  await approve(await as("leader_demo"), "writing_share", TITLE);
  await page.goto("/hub/notifications");
  await expect(page.getByRole("link", { name: "Your draft is with readers" })).toBeVisible();
  await member.reload();
  await link.click();
  await expect(member.getByText("Our park closes at dusk")).toBeVisible();
  const guest = await as("guest_demo");
  await guest.goto("/writing/review");
  await expect(guest.getByRole("heading", { name: "Shared drafts are for club members" })).toBeVisible();
  // The notes: changes stay private until they are shared, too.
  await page.goto(`/writing/${id}`);
  await expect(saved(page)).toBeVisible();
  await textBox(page).fill(TEXT.replace("Our park closes at dusk", "Our park locks its gate at dusk"));
  await expect(page.getByRole("button", { name: "Share my latest text" })).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await member.reload();
  await expect(member.getByText("Our park closes at dusk")).toBeVisible();
  await page.getByRole("button", { name: "Take it back", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Take it back", exact: true }).click();
  await expect(page.getByText("Only you can read this. It saves by itself.")).toBeVisible();
  await member.goto("/writing/review");
  await expect(member.getByRole("link", { name: "How to Run a Five-Minute Icebreaker" })).toBeVisible();
  await expect(link).toBeHidden();
});

walk("use-feedback", async ({ as, step, shot, sql }) => {
  const id = await piece(sql, "member_demo", { shared: true });
  await sql(
    `INSERT INTO writing_reviews (id, draft_id, version, reviewer_id, glow, grow, question, status)
     SELECT gen_random_uuid()::text, $1, 1, id, $2, $3, $4, 'pending' FROM "user" WHERE username = 'alumni_demo'`,
    [id, GLOW, GROW, WONDERED],
  );
  await approve(await as("leader_demo"), "writing_review", GLOW);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Writing Lab").click();
    await expect(page.getByRole("region", { name: "Feedback you received" }).getByRole("link", { name: TITLE })).toBeVisible();
    await page.goto("/hub/notifications");
    await page.getByRole("link", { name: "You have new feedback on your writing" }).click();
  });
  await expect(saved(page)).toBeVisible();
  const received = page.getByRole("article", { name: "Feedback from Ava T." });
  await step(2, async () => {
    for (const [label, text] of [["Glow", GLOW], ["Grow", GROW], ["One question", WONDERED]]) {
      await expect(received.getByRole("term").filter({ hasText: label })).toBeVisible();
      await expect(received.getByText(text)).toBeVisible();
    }
  });
  await step(3, () => textBox(page).fill(TEXT.replace("Our park closes at dusk", "Our park needs two lamps. It closes at dusk")));
  await expect(saved(page)).toBeVisible();
  const share = page.getByRole("button", { name: "Share my latest text" });
  const finish = page.getByRole("button", { name: "Finish", exact: true });
  await textBox(page).blur();
  await page.mouse.move(0, 0);
  await shot(page, "feedback", { focus: page.locator("#main-content"), pad: 0, height: 1120, marks: { 2: received, 4: [share, "above"], 5: [finish, "above"] } });
  // The second note: what is different from the version the reader saw.
  await received.getByRole("button", { name: "What changed since version 1" }).click();
  await expect(page.getByRole("dialog").getByRole("insertion").filter({ hasText: "needs two lamps." })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
  await step(4, async () => {
    await share.click();
    await page.getByRole("dialog").getByRole("button", { name: "Share this version" }).click();
  });
  await expect(page.getByText("Version 2 is waiting for approval")).toBeVisible();
  // The new text is approved, too. Then members can read it, until the piece is finished.
  const member = await as("alumni_demo");
  const closed = member.getByRole("heading", { name: "This draft isn't shared right now" });
  await member.goto(`/writing/review/${id}`);
  await expect(closed).toBeVisible();
  await approve(await as("leader_demo"), "writing_share", TITLE);
  await member.reload();
  await expect(member.getByText("Our park needs two lamps.")).toBeVisible();
  const phone = await as("member_demo", { phone: true });
  await phone.goto(`/writing/${id}`);
  await phone.waitForLoadState("networkidle");
  await phone.getByRole("button", { name: /^Feedback/ }).last().click();
  await expect(phone.getByRole("dialog").getByText(GLOW)).toBeVisible();
  await step(5, async () => {
    await finish.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Finish it" }).click();
  });
  await expect(page.getByRole("heading", { name: /^Finished on / })).toBeVisible();
  await expect(received).toBeVisible();
  // The result: on "My desk" under "Finished", and closed for readers. "Reopen" opens it for the writer again.
  await menu(page, "Writing Lab").click();
  await page.getByRole("navigation", { name: "Which drafts" }).getByRole("link", { name: /^Finished/ }).click();
  await page.getByRole("list", { name: "Finished" }).getByRole("link", { name: TITLE }).click();
  await member.reload();
  await expect(closed).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(textBox(page)).toBeEditable();
});

walk("give-feedback", async ({ as, step, shot, sql }) => {
  await piece(sql, "alumni_demo", { shared: true, text: LONG_TEXT });
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await menu(page, "Writing Lab").click();
    await tab(page, "Give feedback").click();
  });
  await step(2, async () => {
    const card = page.getByRole("article").filter({ has: page.getByRole("link", { name: TITLE }) });
    await expect(card.getByText("No feedback yet")).toBeVisible();
    await card.getByRole("link", { name: TITLE }).click();
  });
  const text = page.getByRole("article", { name: TITLE });
  const asks = page.getByRole("region", { name: "Ava T. asks" });
  await step(3, async () => {
    await expect(asks.getByText(QUESTION)).toBeVisible();
    await expect(text.getByText("Picture a father")).toBeVisible();
    // The numbers are drawn next to each paragraph.
    expect(await text.getByText("Picture a father").evaluate((paragraph) => getComputedStyle(paragraph, "::before").content)).toContain("counter(paragraph)");
  });
  await page.waitForLoadState("networkidle");
  const glow = page.getByRole("textbox", { name: "Glow" });
  const send = page.getByRole("button", { name: "Send my feedback" });
  await step(4, async () => {
    await page.getByRole("button", { name: "The strongest part was…" }).click();
    await expect(glow).toHaveValue("The strongest part was ");
    await glow.pressSequentially(GLOW.replace("The strongest part was ", ""));
    await page.getByRole("textbox", { name: "Grow" }).fill(GROW);
    await page.getByRole("textbox", { name: "One question" }).fill(WONDERED);
  });
  await page.getByRole("textbox", { name: "One question" }).blur();
  await shot(page, "review", { focus: [asks, text, page.getByRole("region", { name: "Your turn" })], pad: 18, height: 1500, marks: { 3: [text, "right"], 4: glow, 5: [send, "right"] } });
  await step(5, () => send.click());
  const mine = page.getByRole("region", { name: "Your feedback" });
  await expect(mine.getByText("Awaiting approval")).toBeVisible();
  // The writer reads it once it's approved, not before.
  const writer = await as("alumni_demo");
  await openPiece(writer);
  await writer.getByRole("tab", { name: /^Feedback/ }).click();
  await expect(writer.getByText("No feedback yet")).toBeVisible();
  await approve(await as("leader_demo"), "writing_review", GLOW);
  await writer.reload();
  await writer.getByRole("tab", { name: /^Feedback/ }).click();
  await expect(writer.getByRole("article", { name: "Feedback from Maya R." }).getByText(GLOW)).toBeVisible();
  // The last note.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(mine.getByRole("button", { name: "Change my feedback" })).toBeVisible();
  await mine.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete it" }).click();
  await expect(send).toBeVisible();
});

walk("to-blog", async ({ as, step, sql }) => {
  const id = await piece(sql, "member_demo");
  const page = await as("member_demo");
  await step(1, async () => {
    // On "My desk". There, "Finished" has the pieces that are done.
    await openPiece(page);
  });
  await step(2, async () => {
    await page.getByRole("button", { name: "Finish", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Finish it" }).click();
  });
  await step(3, async () => {
    await page.getByRole("button", { name: "Send to Blog Studio" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send the copy" }).click();
  });
  await step(4, async () => {
    await expect(page.getByRole("heading", { name: TITLE, level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Blog Studio" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your post" })).toHaveValue(TEXT);
  });
  await expect(page.getByText("Only you can see it.").first()).toBeVisible();
  const copy = new URL(page.url()).pathname;
  const leader = await as("leader_demo");
  await leader.goto(copy);
  await expect(leader.getByRole("heading", { name: "This post isn't available" })).toBeVisible();
  // The notes: where the copy is, and a change here doesn't reach it.
  await page.getByRole("link", { name: "Blog Studio", exact: true }).first().click();
  await expect(page.getByRole("region", { name: "Drafts" }).getByRole("link", { name: new RegExp(TITLE) }).first()).toHaveAttribute("href", copy);
  await page.goto(`/writing/${id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Reopen" }).click();
  await textBox(page).fill(TEXT.replace("Two lamps", "Three lamps"));
  await expect(saved(page)).toBeVisible();
  await page.goto(copy);
  await expect(page.getByRole("textbox", { name: "Your post" })).toHaveValue(TEXT);
  await onlyDemoPieces(sql);
});
