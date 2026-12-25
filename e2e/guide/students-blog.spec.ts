import { expect, walk, type Page, type Sql } from "./walk";

const CARS = "Eleven out of 214";
const DRAFT = "c0de0000-0000-4000-8000-000000000021";
const ROUGH = "c0de0000-0000-4000-8000-000000000022";
const LIVE = "c0de0000-0000-4000-8000-000000000023";
const REGRETTED = "c0de0000-0000-4000-8000-000000000024";

/** Takes away what these walks write, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM blog_posts WHERE id = ANY($1) OR title = $2`, [[DRAFT, ROUGH, LIVE, REGRETTED], CARS]);
  await sql(`DELETE FROM rate_limits`);
}

let start: Date;
walk.beforeEach(async ({ sql }) => {
  await clean(sql);
  [{ start }] = await sql<{ start: Date }>(`SELECT now() AS start`);
});
walk.afterEach(async ({ sql }) => {
  await clean(sql);
  await sql(`DELETE FROM notifications WHERE created_at >= $1`, [start]);
  await sql(`DELETE FROM user_badges WHERE badge_id = 'published-author' AND awarded_at >= $1`, [start]);
});

type Article = { id: string; title: string; excerpt: string; body: string; emoji: string; tone: string; tags: string[]; status: "draft" | "in_review" | "published"; slug?: string };

/** A post of member_demo, as if it had been written a few days ago. */
async function article(sql: Sql, { id, title, excerpt, body, emoji, tone, tags, status, slug }: Article) {
  await sql(
    `INSERT INTO blog_posts (id, author_id, title, excerpt, body, cover_emoji, tone, tags, status, slug, submitted_at, published_at, created_at, updated_at)
     SELECT $1, u.id, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $8 <> 'draft' THEN now() - interval '3 hours' END, CASE WHEN $8 = 'published' THEN now() - interval '9 days' END, now() - interval '12 days', now() - interval '3 hours'
     FROM "user" u WHERE u.username = 'member_demo'`,
    [id, title, excerpt, body, emoji, tone, tags, status, slug ?? null],
  );
}

async function openStudio(page: Page) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Blog Studio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Blog Studio", level: 1 })).toBeVisible();
}

/** The bell at the top, and the notification with these words. */
async function openNotification(page: Page, words: string) {
  await page.goto("/hub");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await page.getByRole("menuitem", { name: new RegExp(words) }).first().click();
}

walk("write-draft", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await step(1, async () => {
    await openStudio(page);
    await page.getByRole("link", { name: "New post" }).click();
  });
  const title = page.getByRole("textbox", { name: "Title" });
  const text = page.getByRole("textbox", { name: "Your post" });
  const beginning = "Every morning I stand at the crosswalk by our school and wait. One day I started to count. In ten minutes, 214 cars went by. Eleven of them stopped for us.";
  const story = `${beginning}\n\nI wrote the number on my hand so I wouldn't forget it.\n\nWhen I used to say “that corner feels dangerous”, people nodded. When I said “eleven out of 214”, our principal took out a pen.\n\nSo before you complain about something, count it.`;
  await step(2, async () => {
    await title.fill(CARS);
    await text.fill(beginning);
  });
  const cover = page.getByRole("radiogroup", { name: /^Cover emoji/ });
  await step(3, async () => {
    await cover.getByRole("radio", { name: "Cityscape" }).click();
    await page.getByRole("radiogroup", { name: /^Cover color/ }).getByRole("radio").nth(4).click();
    const topics = page.getByRole("group", { name: "Topics" });
    await topics.getByText("Civics", { exact: true }).click();
    await topics.getByText("Student voices", { exact: true }).click();
    await expect(page.getByRole("region", { name: "Card preview" }).getByRole("heading", { name: CARS })).toBeVisible();
  });
  const save = page.getByRole("button", { name: "Save draft" });
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.setViewportSize({ width: 1152, height: 794 });
  await page.mouse.move(0, 0);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, "draft", { focus: page.locator("#main-content"), pad: 0, marks: { 2: title, 3: cover, 4: save } });
  await text.fill(story);
  await step(4, () => save.click());
  await expect(page.getByText("All changes saved")).toBeVisible();
  // The notes: leaving with unsaved text asks first, and only the writer sees the draft.
  await text.fill(`${story}\n\nYou'll be surprised how often people take out a pen.`);
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("link", { name: "Blog Studio", exact: true }).first().click();
  await page.getByRole("alertdialog", { name: "Leave without saving?" }).getByRole("button", { name: "Leave without saving" }).click();
  await page.getByRole("list", { name: "Drafts" }).getByRole("link", { name: CARS }).click();
  await expect(text).toHaveValue(story);
  const leader = await as("leader_demo");
  await leader.goto(new URL(page.url()).pathname);
  await expect(leader.getByRole("heading", { name: CARS })).toHaveCount(0);
});

walk("submit", async ({ as, step, sql }) => {
  const title = "What I'd tell my younger self about group projects";
  await article(sql, {
    id: DRAFT,
    title,
    excerpt: "",
    body: "Someone always ends up doing everything. For two years that someone was me, and I was proud of it and angry about it at the same time.\n\nThen our history teacher made us write down who does what, with a date next to every name. It took five minutes. For the first time, all of us stood in front of the class and knew what we were talking about.\n\nSo write it down. It isn't unfriendly.",
    emoji: "handshake",
    tone: "leaf",
    tags: ["tips"],
    status: "draft",
  });
  const page = await as("member_demo");
  await step(1, async () => {
    await openStudio(page);
    await page.getByRole("list", { name: "Drafts" }).getByRole("link", { name: title }).click();
  });
  await step(2, () => page.getByRole("button", { name: "Submit for review" }).click());
  await step(3, async () => {
    const dialog = page.getByRole("alertdialog", { name: "Send it to the reviewers?" });
    await expect(dialog.getByRole("listitem")).toHaveCount(3);
    await dialog.getByRole("button", { name: "Send for review" }).click();
  });
  await expect(page.getByText("Waiting for review", { exact: true })).toBeVisible();
  const leader = await as("leader_demo");
  await leader.goto("/hub/notifications");
  await expect(leader.getByRole("link", { name: /A blog post is ready for review/ }).first()).toBeVisible();
  // The note: it can't be changed now, unless it's withdrawn.
  await expect(page.getByRole("textbox", { name: "Your post" })).toHaveCount(0);
  await page.getByRole("button", { name: "Withdraw to edit" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Withdraw to edit" }).click();
  const text = page.getByRole("textbox", { name: "Your post" });
  await expect(text).toBeVisible();
  // The other note: 200 characters are needed.
  await text.fill("Someone always ends up doing everything.");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Write a little more before you submit — at least 200 characters.")).toBeVisible();
});

walk("changes", async ({ as, step, shot, sql }) => {
  const title = "The question nobody asked";
  await article(sql, {
    id: ROUGH,
    title,
    excerpt: "Our class trip was planned for us. Then someone raised a hand.",
    body: "Our class trip was going to be the same as every year. The bus was booked, the forms were printed, and nobody was happy about it.\n\nThen a friend raised her hand and asked who decides where we go. It turned out that nobody really did. It was a habit.\n\nWe had one week to suggest something else. We suggested three places, and we wrote down what each of them costs.",
    emoji: "raising-hands",
    tone: "sun",
    tags: ["student-voices"],
    status: "in_review",
  });
  const leader = await as("leader_demo");
  await leader.goto(`/admin/blog/${ROUGH}`);
  await leader.getByRole("button", { name: "Request changes" }).click();
  const dialog = leader.getByRole("dialog", { name: "Ask for changes" });
  await dialog.getByRole("textbox", { name: "Your note to the writer" }).fill("I love the moment with the raised hand. I wanted to know how it ends! Which place did you choose, and what did the teachers say?");
  await dialog.getByRole("button", { name: "Send note" }).click();
  await expect(leader.getByText("Note sent — the writer can edit and submit again.")).toBeVisible();

  const page = await as("member_demo");
  await openStudio(page);
  await expect(page.getByRole("list", { name: "Drafts" }).getByRole("listitem").filter({ hasText: title }).getByText("Changes requested")).toBeVisible();
  await step(1, () => openNotification(page, "A reviewer suggested changes to your post"));
  const asked = page.getByText("A reviewer asked for changes");
  const note = page.getByRole("blockquote");
  await step(2, () => expect(note).toContainText("Which place did you choose"));
  const text = page.getByRole("textbox", { name: "Your post" });
  const save = page.getByRole("button", { name: "Save draft" });
  await step(3, async () => {
    await text.fill(`${await text.inputValue()}\n\nWe're going to the salmon hatchery in May. Our teacher said it was the first time a class had sent her a budget.`);
    await save.click();
    await expect(page.getByText("All changes saved")).toBeVisible();
  });
  const resubmit = page.getByRole("button", { name: "Resubmit for review" });
  await page.setViewportSize({ width: 1152, height: 786 });
  await page.mouse.move(0, 0);
  await asked.evaluate((element) => scrollBy(0, element.getBoundingClientRect().top - 100));
  await shot(page, "changes", { focus: [asked, page.getByRole("textbox", { name: "Title" }), resubmit], pad: 38, marks: { 2: note, 3: [save, "above"], 4: [resubmit, "above"] } });
  await step(4, async () => {
    await resubmit.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send for review" }).click();
  });
  await expect(page.getByText("In review", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Waiting for review", { exact: true })).toBeVisible();
});

walk("share-post", async ({ as, step, shot, sql }) => {
  const title = "How to thank a speaker so they come back";
  await article(sql, {
    id: LIVE,
    title,
    excerpt: "A card takes four minutes. Ours is still on her desk.",
    body: "After our last guest left, we did what everybody does. We clapped, and then we went home.\n\nThe next day three of us wrote a card. We didn't write that it was interesting. We wrote what we remembered: the story about the lost speech, and the joke about the microphone.\n\nTwo weeks later she wrote back and asked when she could come again.\n\nSo write down one thing you remember, and send it the same week.",
    emoji: "party-popper",
    tone: "coral",
    tags: ["club-news", "tips"],
    status: "in_review",
  });
  const leader = await as("leader_demo");
  await leader.goto(`/admin/blog/${LIVE}`);
  await leader.getByRole("complementary", { name: "Review" }).getByRole("button", { name: "Publish", exact: true }).click();
  await leader.getByRole("dialog", { name: "Publish this post?" }).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(leader.getByText("Published! It's live on the club blog.")).toBeVisible();

  const page = await as("member_demo");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await step(1, () => openNotification(page, "Your post is live on the club blog!"));
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/blog\/how-to-thank-a-speaker/);
  const share = page.getByRole("button", { name: "Share", includeHidden: true });
  await step(2, () => share.click());
  const copy = page.getByRole("menuitem", { name: "Copy link" });
  await expect(page.getByRole("menuitem", { name: "Email a link" })).toBeVisible();
  await shot(page, "share", { focus: [page.getByText("So write down one thing you remember"), share, page.getByRole("menu")], pad: 20, height: 1000, marks: { 2: [share, "above"], 3: copy } });
  await step(3, () => copy.click());
  await expect(page.getByText("Link copied.")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  // Anyone can open it, and sees the display name only.
  const visitor = await as(null);
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(visitor.getByRole("article").getByText("Maya R.")).toBeVisible();
  await expect(visitor.getByText("member_demo")).toHaveCount(0);
  // The notes: 50 XP and a badge, and the way back to it.
  expect(await sql(`SELECT amount FROM ledger WHERE ref_type = 'blog_post' AND ref_id = $1 AND currency = 'xp'`, [LIVE])).toEqual([{ amount: 50 }]);
  await sql(`DELETE FROM ledger WHERE ref_type = 'blog_post' AND ref_id = $1`, [LIVE]);
  await page.goto("/hub/achievements");
  await expect(page.getByText("Published Author").first()).toBeVisible();
  await openStudio(page);
  await page.getByRole("list", { name: "Published" }).getByRole("listitem").filter({ hasText: title }).getByRole("link", { name: "View live" }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
});

walk("take-down", async ({ as, step, sql }) => {
  const title = "My messy first draft, unedited";
  await article(sql, {
    id: REGRETTED,
    title,
    excerpt: "I published a first draft on purpose.",
    body: "This is the first version of my essay about our park. I didn't fix anything. The first paragraph says the same thing three times, and the last sentence doesn't end.\n\nI wanted to show that everyone starts like this. If you compare it with the version I turned in, you'll see how much a week can do.",
    emoji: "memo",
    tone: "grape",
    tags: ["writing"],
    status: "published",
    slug: "my-messy-first-draft-unedited",
  });
  const page = await as("member_demo");
  await step(1, async () => {
    await openStudio(page);
    await page.getByRole("list", { name: "Published" }).getByRole("link", { name: title }).click();
  });
  await step(2, async () => {
    await page.getByRole("button", { name: "Ask to take it down" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Ask to take it down" }).click();
  });
  await expect(page.getByText("You asked to take it down. A reviewer will unpublish it soon.")).toBeVisible();
  const leader = await as("leader_demo");
  await leader.goto("/hub/notifications");
  await leader.getByRole("link", { name: /An author asked to take down their post/ }).first().click();
  await leader.getByRole("button", { name: "Unpublish" }).click();
  await leader.getByRole("dialog").getByRole("button", { name: "Unpublish" }).click();
  await expect(leader.getByText("Taken down, as the writer asked. It's their private draft again.")).toBeVisible();
  const visitor = await as(null);
  await visitor.goto("/blog/my-messy-first-draft-unedited");
  await expect(visitor.getByRole("heading", { name: title })).toHaveCount(0);
  await openNotification(page, "Your post was taken down from the blog");
  await expect(page.getByRole("button", { name: "Submit for review", exact: true })).toBeVisible();
  await openStudio(page);
  await page.getByRole("list", { name: "Drafts" }).getByRole("link", { name: title }).click();
  await page.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete post" }).click();
  await expect(page).toHaveURL(/\/studio\/blog$/);
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
});
