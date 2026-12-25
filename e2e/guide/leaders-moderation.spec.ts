import { expect, walk, type Page, type Sql } from "./walk";

const DISCUSSION = "a11ce000-0000-4000-8000-000000000001";
const PHONE = "a11ce000-0000-4000-8000-000000000002";
const REPORTED = ["a11ce000-0000-4000-8000-000000000011", "a11ce000-0000-4000-8000-000000000012", "a11ce000-0000-4000-8000-000000000013"];
const REPLIES = ["a11ce000-0000-4000-8000-000000000014", "a11ce000-0000-4000-8000-000000000015"];
const UNKIND = "a11ce000-0000-4000-8000-000000000021";
const HEATED = "a11ce000-0000-4000-8000-000000000022";
const QUESTION = "a11ce000-0000-4000-8000-000000000031";

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: string) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: item, exact: true }).click();
  await expect(page.getByRole("heading", { name: item, level: 1 })).toBeVisible();
}

type Post = { id: string; author: string; title: string; body: string; status?: "pending" | "published"; flags?: string[]; age: string };

/** A discussion in the forum, as if the member had posted it `age` ago. */
async function discussion(sql: Sql, { id, author, title, body, status = "published", flags = [], age }: Post) {
  await sql("DELETE FROM reports WHERE target_id = $1", [id]);
  await sql("DELETE FROM forum_threads WHERE id = $1", [id]);
  await sql(
    `INSERT INTO forum_threads (id, category_id, author_id, title, body, status, flags, published_at, created_at, updated_at, last_activity_at)
     SELECT $1, c.id, u.id, $3, $4, $5, $6::jsonb, CASE WHEN $5 = 'published' THEN now() - $7::interval END, now() - $7::interval, now() - $7::interval, now() - $7::interval
     FROM forum_categories c, "user" u WHERE c.slug = 'civic-ideas' AND u.username = $2`,
    [id, author, title, body, status, JSON.stringify(flags), age],
  );
}

async function reply(sql: Sql, id: string, thread: string, author: string, body: string) {
  await sql("DELETE FROM reports WHERE target_id = $1", [id]);
  await sql("DELETE FROM forum_posts WHERE id = $1", [id]);
  await sql(
    `INSERT INTO forum_posts (id, thread_id, author_id, body, status, published_at, created_at, updated_at)
     SELECT $1, $2, u.id, $4, 'published', now() - interval '3 hours', now() - interval '3 hours', now() - interval '3 hours' FROM "user" u WHERE u.username = $3`,
    [id, thread, author, body],
  );
}

walk("approve", async ({ as, step, shot, sql }) => {
  await discussion(sql, {
    id: DISCUSSION,
    author: "member_demo",
    status: "pending",
    age: "9 days",
    title: "Should the library stay open later before exams?",
    body: "The library closes at five, and that is when many of us could finally start studying. My apartment is loud in the evening, and I know I'm not the only one.\n\nI asked the librarian what it would take. She said two things: enough students who really come, and one adult who stays until seven.\n\nSo here is my question for you. Would you use it, and on which days? If twenty of us say yes, I'd like to write a short letter to the principal and bring your answers along. I'd also love help with the opening line, because that's always where I get stuck.",
  });
  await discussion(sql, {
    id: PHONE,
    author: "alumni_demo",
    status: "pending",
    age: "8 days",
    flags: ["phone"],
    title: "Rides to the park cleanup",
    body: "We have two free seats for the park cleanup on Saturday. Text me at 425-555-0142 and I'll save you one!",
  });
  const page = await as("leader_demo");
  await step(1, () => openInConsole(page, "Moderation"));
  const waiting = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Approve" }) });
  const first = waiting.filter({ hasText: "Should the library stay open later" }).first();
  const second = waiting.filter({ hasText: "Rides to the park cleanup" }).first();
  await expect(waiting.first()).toContainText("Should the library stay open later");
  const unfold = first.getByText("Read all of it before you decide");
  const approve = first.getByRole("button", { name: "Approve", exact: true });
  const turnDown = second.getByRole("button", { name: "Don't approve" });
  const label = second.getByRole("listitem").filter({ hasText: "Phone number" });
  await shot(page, "decide", { focus: [first, second], pad: 11, height: 1000, marks: { 2: unfold, 3: label, 4: approve, 5: [turnDown, "right"] } });
  await step(2, async () => {
    await unfold.click();
    await expect(first.getByRole("paragraph").filter({ hasText: "that's always where I get stuck" })).toBeVisible();
  });
  await step(3, () => expect(label).toBeVisible());
  await expect(first.getByRole("link", { name: /View in context/ })).toHaveAttribute("href", `/forum/t/${DISCUSSION}`);
  await step(4, () => approve.click());
  await expect(page.getByText("Approved. The author was told.")).toBeVisible();
  await expect(first).toBeHidden();
  await step(5, async () => {
    await turnDown.click();
    const dialog = page.getByRole("dialog", { name: "Don't approve this post?" });
    await dialog.getByRole("textbox", { name: /^Note/ }).fill("Has a phone number in it. The rest is great: ask her to post it again without the number.");
    await dialog.getByRole("button", { name: "Don't approve" }).click();
  });
  await expect(page.getByText("Not approved — the author was gently told.")).toBeVisible();

  // What the authors see: a notification each, and never the note.
  const maya = await as("member_demo");
  await maya.goto("/hub/notifications");
  await maya.getByRole("link", { name: /Your post is live/ }).first().click();
  await expect(maya.getByRole("heading", { name: "Should the library stay open later before exams?" })).toBeVisible();
  const ava = await as("alumni_demo");
  await ava.goto("/hub/notifications");
  await ava.getByRole("link", { name: /Not approved: Rides to the park cleanup/ }).first().click();
  await expect(ava.getByText("Not approved", { exact: true }).first()).toBeVisible();
  await expect(ava.getByText("ask her to post it again")).toHaveCount(0);
  // She changes it, and it waits again.
  await ava.getByRole("button", { name: "More actions for this discussion" }).click();
  await ava.getByRole("menuitem", { name: "Edit discussion" }).click();
  await ava.getByRole("textbox", { name: "Your post" }).fill("We have two free seats for the park cleanup on Saturday. Tell me after the meeting if you'd like one!");
  await ava.getByRole("button", { name: /Save/ }).click();
  await expect(ava.getByText("Only you and the moderators can see this discussion until it's approved.")).toBeVisible();
  await page.goto("/admin/moderation");
  await expect(second).toBeVisible();
});

walk("report", async ({ as, step, shot, sql }) => {
  await discussion(sql, {
    id: HEATED,
    author: "member_demo",
    age: "5 days",
    title: "What should our next debate be about?",
    body: "We need a topic for the debate in two weeks. It should be something people at school really disagree about. What would you pick?",
  });
  const words = [
    "Nobody wants to hear another speech about bus stops. Pick something that isn't boring for once.",
    "Let's debate homework. It helps me, so I'd argue for keeping it.",
    "You always pick the easy side, and then you talk over everyone.",
  ];
  const reasons = [["unkind", "This makes fun of someone's topic."], ["other", "That can't be serious."], ["unkind", "It sounds mean."]];
  for (const [index, id] of REPORTED.entries()) {
    await reply(sql, id, HEATED, "alumni_demo", words[index]);
    await sql(
      `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, snapshot, created_at)
       SELECT gen_random_uuid()::text, r.id, 'forum_post', $1, $2, $3, jsonb_build_object('title', $4::text, 'text', $5::text, 'authorId', a.id, 'authorName', a.name), now() - ($6 || ' minutes')::interval
       FROM "user" r, "user" a WHERE r.username = 'member_demo' AND a.username = 'alumni_demo'`,
      [id, ...reasons[index], "Reply in “What should our next debate be about?”", words[index], index + 1],
    );
  }
  const page = await as("leader_demo");
  await step(1, () => openInConsole(page, "Reports"));
  const report = (index: number) => page.getByRole("article").filter({ hasText: words[index] });
  const context = report(0).getByRole("link", { name: /View in context/ });
  const hideIt = report(0).getByRole("button", { name: "Hide content" });
  await step(2, async () => {
    await expect(report(0).getByRole("heading", { name: "Unkind or bullying" })).toBeVisible();
    await expect(report(0).getByText("Reported content")).toBeVisible();
    await expect(context).toHaveAttribute("href", new RegExp(`^/forum/t/${HEATED}`));
    // Leaders never learn who reported.
    await expect(report(0).getByText(/by a member$/)).toBeVisible();
  });
  const resolve = report(0).getByRole("button", { name: "Mark resolved" });
  const dismiss = report(0).getByRole("button", { name: "Dismiss" });
  await shot(page, "report", { focus: report(0), pad: 14, marks: { 2: [context, "right"], 3: hideIt, 4: [resolve, "above"], 5: [dismiss, "right"] } });
  await step(3, async () => {
    await hideIt.click();
    await page.getByRole("dialog").getByRole("button", { name: "Hide & resolve" }).click();
  });
  await expect(page.getByText("Content hidden and the report closed.")).toBeVisible();
  await step(4, async () => {
    await report(2).getByRole("button", { name: "Mark resolved" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: /^Note/ }).fill("Talked with both of them after the meeting. They sorted it out.");
    await dialog.getByRole("button", { name: "Mark resolved" }).click();
  });
  await expect(page.getByText("Report marked as resolved.")).toBeVisible();
  await step(5, async () => {
    await report(1).getByRole("button", { name: "Dismiss" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Dismiss report" }).click();
  });
  await expect(page.getByText("Report dismissed — the content stays up.")).toBeVisible();
  await page.getByRole("link", { name: "Resolved", exact: true }).click();
  await expect(report(2).getByText(/^Resolved by Leo K\./)).toBeVisible();
  await expect(report(2).getByText("Talked with both of them after the meeting.")).toBeVisible();
  await page.getByRole("link", { name: "Dismissed", exact: true }).click();
  await expect(report(1)).toBeVisible();
});

walk("hide", async ({ as, step, shot, sql }) => {
  await discussion(sql, {
    id: UNKIND,
    author: "member_demo",
    age: "5 hours",
    title: "Which speech did you like best?",
    body: "I'm collecting favorites from last Tuesday for our recap. Which speech stayed with you, and why?",
  });
  await reply(sql, REPLIES[0], UNKIND, "alumni_demo", "Not the one about recycling. I nearly fell asleep, and so did everyone else.");
  await reply(sql, REPLIES[1], UNKIND, "leader_demo", "The one about the bus stop. I could picture the rain, and I wanted to fix it right away.");
  const page = await as("leader_demo");
  await page.goto(`/forum/t/${UNKIND}`);
  // An open menu hides the rest of the page from screen readers, and so from these queries.
  const post = page.getByRole("article", { name: "Reply from Ava T.", includeHidden: true });
  const dots = post.getByRole("button", { name: "More actions for this reply", includeHidden: true });
  await step(1, () => dots.click());
  const hideIt = page.getByRole("menuitem", { name: "Hide from members" });
  await expect(page.getByRole("menu").getByText("Moderation")).toBeVisible();
  await shot(page, "hide", { focus: [post, page.getByRole("article", { name: "Reply from Leo K.", includeHidden: true })], pad: 14, height: 1000, marks: { 1: [dots, "right"], 2: hideIt } });
  await step(2, () => hideIt.click());
  await step(3, async () => {
    const dialog = page.getByRole("alertdialog", { name: "Hide this reply from members?" });
    await dialog.getByRole("textbox", { name: /^Note for moderators/ }).fill("Unkind about a classmate's speech.");
    await dialog.getByRole("button", { name: "Hide reply" }).click();
  });
  await expect(post.getByText("Hidden", { exact: true })).toBeVisible();
  // A classmate doesn't see it anymore; its author does.
  const maya = await as("member_demo");
  await maya.goto(`/forum/t/${UNKIND}`);
  await expect(maya.getByRole("heading", { name: "Which speech did you like best?" })).toBeVisible();
  await expect(maya.getByText("I nearly fell asleep")).toHaveCount(0);
  const ava = await as("alumni_demo");
  await ava.goto(`/forum/t/${UNKIND}`);
  await expect(ava.getByText("I nearly fell asleep")).toBeVisible();

  // The notes: restoring, the same for a whole discussion, and closing it for replies.
  await dots.click();
  await page.getByRole("menuitem", { name: "Restore for members" }).click();
  await expect(post.getByText("Hidden", { exact: true })).toHaveCount(0);
  const menu = page.getByRole("button", { name: "More actions for this discussion" });
  await menu.click();
  await page.getByRole("menuitem", { name: "Lock replies" }).click();
  await expect(page.getByText("This discussion is locked", { exact: false })).toBeVisible();
  await menu.click();
  await page.getByRole("menuitem", { name: "Hide from members" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Hide discussion" }).click();
  await expect(page.getByRole("article").first().getByText("Hidden", { exact: true })).toBeVisible();

  await sql("DELETE FROM qa_questions WHERE id = $1", [QUESTION]);
  await sql(
    `INSERT INTO qa_questions (id, author_id, title, body, tags, status, first_published_at) SELECT $1, u.id, 'How long should a speech for the city council be?', 'I want to speak about the crosswalk near our school.', ARRAY['civics'], 'published', now() FROM "user" u WHERE u.username = 'member_demo'`,
    [QUESTION],
  );
  await page.goto(`/qa/${QUESTION}`);
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Hide question" }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByRole("button", { name: "Hide", exact: true })).toBeVisible();
});
