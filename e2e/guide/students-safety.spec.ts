import { expect, walk, type Page, type Sql } from "./walk";

const WELCOME = "5f0f3c2e-8a51-4d3b-9b8e-2c7d1a6e4f10";
const PRACTICE = "Who wants to practice speeches with me?";
const TOPIC = "How do I find a topic for my first speech?";
const UNKIND = "Speaking without notes? You'd forget everything after the first sentence. Better let someone else do it.";
const CHANGED = "Good luck with your first speech without notes!";
const HELLO = "Hi, I'm Maya. I'd like to speak without shaking.";

/** Takes away what these walks write, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM reports WHERE target_id = $2 OR target_id IN (SELECT id FROM forum_posts WHERE body = ANY($1))`, [[UNKIND, CHANGED], WELCOME]);
  await sql(`DELETE FROM forum_posts WHERE body = ANY($1)`, [[UNKIND, CHANGED, HELLO]]);
  await sql(`UPDATE forum_threads SET reply_count = (SELECT count(*) FROM forum_posts WHERE thread_id = $1 AND status = 'published') WHERE id = $1`, [WELCOME]);
  await sql(`DELETE FROM forum_threads WHERE title = $1`, [PRACTICE]);
  await sql(`DELETE FROM qa_questions WHERE title = $1`, [TOPIC]);
  await sql(`DELETE FROM rate_limits WHERE key ~ '^(forum|qa|report)'`);
}

let start: Date;
walk.beforeEach(async ({ sql }) => {
  await clean(sql);
  [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
});
walk.afterEach(async ({ sql }) => {
  await clean(sql);
  await sql(`DELETE FROM notifications WHERE created_at >= $1`, [start]);
  await sql(`DELETE FROM audit_log WHERE created_at >= $1`, [start]);
  // An approved question earns XP and a badge.
  await sql(`DELETE FROM user_badges WHERE awarded_at >= $1`, [start]);
  await sql(`DELETE FROM ledger WHERE created_at >= $1`, [start]);
  await sql(`UPDATE user_stats s SET (xp, coins) = (SELECT coalesce(sum(amount) FILTER (WHERE currency = 'xp'), 0), coalesce(sum(amount) FILTER (WHERE currency = 'coins'), 0) FROM ledger WHERE user_id = s.user_id)`);
});

const openNotification = async (page: Page, title: RegExp) => {
  await page.goto("/hub");
  await page.getByRole("banner").getByRole("button", { name: /^Notifications, [1-9]/ }).click();
  await page.getByRole("menu").getByRole("menuitem", { name: title }).click();
};

walk("private", async ({ as, step }) => {
  const page = await as("member_demo");
  await page.goto("/forum/new");
  await page.getByRole("radio", { name: /^Speech Practice/ }).click();
  await page.getByRole("textbox", { name: "Title" }).fill(PRACTICE);
  const post = page.getByRole("textbox", { name: "Your post" });
  await post.fill("I'm Maya Rivera, and I look for people to practice with. Ben is home alone on Fridays, so we can go there. Text me at 425-555-0142.");
  await step(1, async () => {
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByRole("tabpanel", { name: "Preview" })).toContainText("Maya Rivera");
    await page.getByRole("tab", { name: "Write" }).click();
  });
  await step(2, () => post.fill("I look for people to practice with. Ben is home alone on Fridays, so we can go there. Text me at 425-555-0142."));
  await step(3, () => post.fill("I look for people to practice with. Text me at 425-555-0142."));
  await page.getByRole("button", { name: "Post discussion" }).click();
  // The note: the site notices a phone number that is still there.
  await expect(page.getByRole("article").first()).toContainText("Our safety filter noticed:Phone number");
  await step(4, async () => {
    await page.getByRole("button", { name: "More actions for this discussion" }).click();
    await page.getByRole("menuitem", { name: "Edit discussion" }).click();
    await post.fill("I look for people to practice with. Tell me at the next meeting.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Tell me at the next meeting.")).toBeVisible();
  });
  await expect(page.getByText("Our safety filter noticed:")).toHaveCount(0);
  // The rest of what the steps say: the preview in Q&A, and the same menu on a reply.
  await page.goto("/qa/ask");
  await expect(page.getByRole("tab", { name: "Preview" })).toBeVisible();
  await page.goto(`/forum/t/${WELCOME}`);
  await page.getByRole("button", { name: "More actions for this reply" }).click();
  await expect(page.getByRole("menuitem", { name: "Edit reply" })).toBeVisible();
});

walk("visible", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("banner").getByRole("button", { name: /^Account menu/ }).click();
    await page.getByRole("menuitem", { name: "My profile" }).click();
  });
  const main = page.locator("#main-content");
  const about = main.getByText("@member_demo").locator("..");
  const badges = main.getByRole("region", { name: "Badges" });
  await step(2, async () => {
    await expect(main.getByRole("heading", { name: "Maya R.", level: 1 })).toBeVisible();
    for (const fact of ["Member", "Grade 8", /^Joined /]) await expect(about.getByText(fact, { exact: true })).toBeVisible();
    await expect(badges.getByText("Welcome Aboard")).toBeVisible();
  });
  const progress = main.getByRole("region", { name: "Progress" });
  await step(3, () => expect(progress.getByText("Only you and Ms. Liu can see this")).toBeVisible());
  await expect(progress.getByText("Recent XP (only for you)")).toBeVisible();
  const edit = main.getByRole("link", { name: "Edit profile" });
  const seen = main.getByText("This is how members see your profile:").locator("xpath=../..");
  await shot(page, "profile", { focus: [seen, main.getByRole("heading", { level: 1 }), progress], pad: 32, height: 1100, marks: { 2: seen, 3: progress.getByText("Only you and Ms. Liu can see this"), 4: [edit, "above"] } });
  await step(4, async () => {
    await edit.click();
    await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  });
  // What the advisor sees: the totals. The list of what she did last would give away her quiz scores.
  const advisor = await as("admin");
  await advisor.goto("/u/member_demo");
  const totals = advisor.getByRole("region", { name: "Progress" });
  await expect(totals.getByRole("progressbar")).toBeVisible();
  await expect(totals.getByText("Recent XP")).toHaveCount(0);
  // What the others see: the top part without Progress. People without an account see nothing.
  const other = await as("alumni_demo");
  await other.goto("/u/member_demo");
  await expect(other.getByRole("region", { name: "Badges" })).toBeVisible();
  await expect(other.getByRole("region", { name: "Progress" })).toHaveCount(0);
  const visitor = await as(null);
  await visitor.goto("/u/member_demo");
  await expect(visitor.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  // The note about scores says what the privacy notice says.
  await visitor.goto("/privacy");
  const rules = visitor.getByRole("table", { name: "Who can see each kind of information" });
  await expect(rules.getByRole("row", { name: /^Quiz scores and course progress/ })).toContainText("Only you. Ms. Liu sees totals, such as how many lessons you finished");
  await expect(rules.getByRole("row", { name: /^Class assignments, scores, feedback/ })).toContainText("You, the teachers of that class, and Ms. Liu");
});

walk("approval", async ({ as, step, sql }) => {
  await sql(
    `INSERT INTO qa_questions (id, author_id, title, body, tags, status, created_at, updated_at) SELECT gen_random_uuid()::text, u.id, $1, 'I have three minutes. I like the library and our park, but I''m not sure what people want to hear about.', ARRAY['speaking'], 'pending', now() - interval '10 minutes', now() - interval '10 minutes' FROM "user" u WHERE u.username = 'member_demo'`,
    [TOPIC],
  );
  await sql(
    `INSERT INTO forum_threads (id, category_id, author_id, title, body, status, created_at) SELECT gen_random_uuid()::text, c.id, u.id, $1, 'I look for two or three people. We could meet at lunch.', 'pending', now() - interval '20 minutes' FROM forum_categories c, "user" u WHERE c.slug = 'speech-practice' AND u.username = 'member_demo'`,
    [PRACTICE],
  );
  await sql(`INSERT INTO forum_posts (id, thread_id, author_id, body, status) SELECT gen_random_uuid()::text, $1, id, $2, 'pending' FROM "user" WHERE username = 'member_demo'`, [WELCOME, HELLO]);
  const page = await as("member_demo");
  await page.goto("/hub");
  const menu = page.getByRole("navigation", { name: "Members area" });
  const waiting = page.getByText("Awaiting approval").first();
  await step(1, async () => {
    await page.goto(`/forum/t/${WELCOME}`);
    await expect(page.getByRole("article", { name: "Reply from Maya R." }).filter({ hasText: HELLO }).getByText("Awaiting approval")).toBeVisible();
    await menu.getByRole("link", { name: "Forum", exact: true }).click();
    await page.getByRole("link", { name: /^Speech Practice/ }).first().click();
    await page.getByRole("link", { name: "Started by me" }).click();
    await expect(page.getByRole("link", { name: PRACTICE })).toBeVisible();
    await menu.getByRole("link", { name: "Q&A", exact: true }).click();
    await page.getByRole("navigation", { name: "Show questions" }).getByRole("link", { name: /^Mine/ }).click();
    await page.getByRole("link", { name: TOPIC }).click();
  });
  await step(2, async () => {
    await expect(waiting).toBeVisible();
    await expect(page.getByText(/Until then only you and the moderators can see it/)).toBeVisible();
  });
  const leader = await as("leader_demo");
  const item = leader.getByRole("listitem").filter({ hasText: TOPIC });
  await leader.goto("/admin/moderation");
  await item.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(item).toHaveCount(0);
  await step(3, async () => {
    await openNotification(page, /^Your post is live/);
    await expect(page.getByRole("heading", { name: TOPIC, level: 1 })).toBeVisible();
    await expect(waiting).toHaveCount(0);
  });
  await sql(`UPDATE qa_questions SET status = 'pending' WHERE title = $1`, [TOPIC]);
  await leader.goto("/admin/moderation");
  await item.getByRole("button", { name: "Don't approve" }).click();
  await leader.getByRole("dialog").getByRole("button", { name: "Don't approve" }).click();
  await expect(leader.getByText("Not approved — the author was gently told.").first()).toBeVisible();
  await step(4, async () => {
    await openNotification(page, /^Not approved: How do I find a topic/);
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByRole("textbox", { name: /^Details/ }).fill("I have three minutes. I like the library and our park. How do I choose?");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(waiting).toBeVisible();
  });
  // The note: hidden by a moderator, and read again after a change.
  await expect(page).not.toHaveURL(/\/edit$/);
  await sql(`UPDATE qa_questions SET status = 'hidden' WHERE title = $1`, [TOPIC]);
  await page.reload();
  await expect(page.getByText("Hidden", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: /^Details/ }).fill("I have three minutes, and two ideas. How do I choose?");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(waiting).toBeVisible();
});

walk("report", async ({ as, step, shot, sql }) => {
  await sql(
    `INSERT INTO forum_posts (id, thread_id, author_id, body, status, published_at, created_at, updated_at) SELECT gen_random_uuid()::text, $1, u.id, $2, 'published', now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour' FROM "user" u WHERE u.username = 'alumni_demo'`,
    [WELCOME, UNKIND],
  );
  const page = await as("member_demo", { phone: true });
  await page.goto(`/forum/t/${WELCOME}`);
  await expect(page.getByRole("article").first().getByRole("button", { name: "Report", exact: true })).toBeVisible();
  await step(1, () => page.getByRole("article", { name: "Reply from Ava T." }).getByRole("button", { name: "Report this reply" }).click());
  const dialog = page.getByRole("dialog", { name: "Report this reply" });
  const reasons = dialog.getByRole("group", { name: "What's wrong?" });
  await step(2, async () => {
    for (const reason of ["Unsafe or worrying", "Shares personal information", "Spam or off-topic", "Something else"]) await expect(reasons.getByRole("radio", { name: reason })).toBeVisible();
    await reasons.getByRole("radio", { name: "Unkind or bullying" }).click();
  });
  const details = dialog.getByRole("textbox", { name: "Details" });
  await step(3, () => details.fill("It makes fun of someone who wants to try something new."));
  const send = dialog.getByRole("button", { name: "Send report" });
  await details.blur();
  await page.mouse.move(0, 0);
  await shot(page, "report", { focus: dialog, pad: 12, height: 860, marks: { 2: reasons, 3: details, 4: [send, "above"] } });
  await step(4, () => send.click());
  await expect(page.getByText("Thanks for speaking up. A moderator will take a look.").first()).toBeVisible();
  // A second report, about a post of the student leader.
  await page.getByRole("article").first().getByRole("button", { name: "Report", exact: true }).click();
  const second = page.getByRole("dialog", { name: "Report this discussion" });
  await second.getByRole("radio", { name: "Something else" }).click();
  await second.getByRole("textbox", { name: "Details" }).fill("The second link doesn't work anymore.");
  await second.getByRole("button", { name: "Send report" }).click();
  await expect(second).toBeHidden();
  // The notes: only the advisor sees who sent it, the words are kept, and the writer hears nothing.
  await sql(`UPDATE forum_posts SET body = $2 WHERE body = $1`, [UNKIND, CHANGED]);
  const leader = await as("leader_demo");
  await leader.goto("/admin/reports");
  const seen = leader.locator("#main-content");
  await expect(seen.getByText("It makes fun of someone who wants to try something new.")).toBeVisible();
  await expect(seen).toContainText(UNKIND);
  await expect(seen).not.toContainText("member_demo");
  await expect(seen).not.toContainText("The second link doesn't work anymore.");
  const advisor = await as("admin");
  await advisor.goto("/admin/reports");
  const all = advisor.locator("#main-content");
  await expect(all).toContainText("The second link doesn't work anymore.");
  await expect(all).toContainText("member_demo");
  expect(await sql(`SELECT n.title FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = 'alumni_demo' AND n.created_at >= $1`, [start])).toEqual([]);
});
