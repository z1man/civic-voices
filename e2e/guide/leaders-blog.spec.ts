import { expect, walk, type Page, type Sql } from "./walk";

const NEW = "b10c0000-0000-4000-8000-000000000001";
const ROUGH = "b10c0000-0000-4000-8000-000000000002";
const REGRETTED = "b10c0000-0000-4000-8000-000000000003";
const TYPO = "b10c0000-0000-4000-8000-000000000004";

/** From My Hub to Blog review, the way people go. */
async function openReview(page: Page) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Blog review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Blog review", level: 1 })).toBeVisible();
}

type Article = { id: string; author?: string; title: string; excerpt: string; body: string; emoji: string; tone: string; tags: string[]; flags?: string[]; slug?: string; takedown?: boolean };

/** An article as its writer left it: waiting for review, or on the blog when it has a `slug`. */
async function article(sql: Sql, { id, author = "member_demo", title, excerpt, body, emoji, tone, tags, flags = [], slug, takedown = false }: Article) {
  await sql("DELETE FROM blog_posts WHERE id = $1", [id]);
  await sql(
    `INSERT INTO blog_posts (id, author_id, title, excerpt, body, cover_emoji, tone, tags, flags, slug, status, submitted_at, published_at, takedown_requested_at)
     SELECT $1, u.id, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, CASE WHEN $10::text IS NULL THEN 'in_review' ELSE 'published' END, now() - interval '3 hours',
       CASE WHEN $10::text IS NOT NULL THEN now() - interval '20 days' END, CASE WHEN $11 THEN now() - interval '2 hours' END
     FROM "user" u WHERE u.username = $2`,
    [id, author, title, excerpt, body, emoji, tone, tags, JSON.stringify(flags), slug ?? null, takedown],
  );
}

walk("publish", async ({ as, step, shot, sql }) => {
  const title = "What I learned at my first council meeting";
  await article(sql, {
    id: NEW,
    title,
    excerpt: "I went to complain about a crosswalk. I came home with a plan.",
    // The automatic check really takes "4 families drive" for an address.
    body: "Only 4 families drive to my school. Everyone else walks, and the light at our crosswalk is too short.\n\nI thought only adults could speak at a city council meeting. Then my neighbor told me that anyone can sign up, so I did.\n\n## Three minutes go by fast\n\nI had written two pages. After one minute I noticed I was still on the first paragraph. So I put the paper down and said the one thing that mattered: my grandmother can't cross that street before the light turns red.\n\n## Someone wrote it down\n\nA council member asked me which corner I meant. Someone from the city wrote it down. That was the moment I understood what my three minutes were for.\n\nIf you're thinking about going, bring one point and one story. That's enough.",
    emoji: "classical-building",
    tone: "sky",
    tags: ["civics", "student-voices"],
    flags: ["address"],
  });
  const page = await as("leader_demo");
  await step(1, () => openReview(page));
  await expect(page.getByRole("link", { name: /^In review/ })).toHaveAttribute("aria-current", "page");
  await step(2, async () => {
    const checks = page.getByRole("complementary", { name: "Before you publish" });
    await expect(checks.getByRole("listitem")).toHaveCount(5);
  });
  const post = page.getByRole("figure", { name: "How it reads on the blog" });
  await step(3, async () => {
    await page.getByRole("link", { name: title }).click();
    await expect(post.getByRole("heading", { name: "Someone wrote it down" })).toBeVisible();
  });
  const review = page.getByRole("complementary", { name: "Review" });
  const publish = review.getByRole("button", { name: "Publish", exact: true });
  await shot(page, "publish", { focus: page.locator("#main-content"), pad: 0, height: 886, marks: { 3: post.getByRole("heading", { name: title }), 4: publish } });
  // The note about the automatic check.
  await expect(review.getByRole("heading", { name: "Automatic check" })).toBeVisible();
  await step(4, async () => {
    await publish.click();
    const dialog = page.getByRole("dialog", { name: "Publish this post?" });
    await dialog.getByRole("checkbox", { name: /I read the flagged parts/ }).check();
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  });
  await expect(page.getByText("Published! It's live on the club blog.")).toBeVisible();
  const visitor = await as(null);
  for (const place of ["/blog", "/"]) {
    await visitor.goto(place);
    await expect(visitor.getByRole("link", { name: title }).first()).toBeVisible();
  }
  const writer = await as("member_demo");
  await writer.goto("/hub/notifications");
  await expect(writer.getByRole("link", { name: /Your post is live on the club blog!/ }).first()).toBeVisible();
  // The other notes: the shortcut on a phone, and no buttons for your own post.
  const phone = await as("leader_demo", { phone: true });
  await phone.goto(`/admin/blog/${NEW}`);
  await phone.getByRole("link", { name: "Go to the decision" }).click();
  await expect(phone.getByRole("heading", { name: "Decision" })).toBeInViewport();
  await page.goto("/admin/blog?status=published");
  await page.getByRole("link", { name: "Welcome to the Civic Voices blog" }).click();
  await expect(review.getByText(/^You wrote this post, so /)).toBeVisible();
  await expect(review.getByRole("button")).toHaveCount(0);
});

walk("changes", async ({ as, step, shot, sql }) => {
  const title = "How I stopped saying um";
  await article(sql, {
    id: ROUGH,
    title,
    excerpt: "",
    body: "I used to say um every few seconds. My brother counted them once and got to thirty-one in a two-minute speech.\n\nWhat helped me was silence. Every time I felt an um coming, I closed my mouth and breathed in. The pause feels endless to you, but nobody else notices it.\n\nIt also helps to know your first sentence by heart. If the start works, the rest gets easier.",
    emoji: "microphone",
    tone: "coral",
    tags: ["public-speaking"],
  });
  const page = await as("leader_demo");
  await page.goto("/admin/blog");
  await step(1, async () => {
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("button", { name: "Request changes" }).click();
  });
  const dialog = page.getByRole("dialog", { name: "Ask for changes" });
  const note = dialog.getByRole("textbox", { name: "Your note to the writer" });
  const send = dialog.getByRole("button", { name: "Send note" });
  await step(2, () => note.fill("The part about your brother counting is great. I laughed, and I believed you right away.\n\nTwo small things: say which speech it was, so we can picture it. And end with one thing the reader can try tomorrow."));
  await shot(page, "changes", { focus: dialog, pad: 12, marks: { 2: [note, "right"], 3: [send, "right"] } });
  await step(3, () => send.click());
  await expect(page.getByText("Note sent — the writer can edit and submit again.")).toBeVisible();

  const writer = await as("member_demo");
  await writer.goto("/hub/notifications");
  await writer.getByRole("link", { name: /A reviewer suggested changes to your post/ }).first().click();
  await expect(writer.getByText("The part about your brother counting is great.")).toBeVisible();
  await expect(writer.getByText(/— Leo K\./)).toBeVisible();
  await writer.getByRole("button", { name: "Resubmit for review" }).click();
  await writer.getByRole("alertdialog").getByRole("button", { name: "Send for review" }).click();
  await expect(writer.getByText("Waiting for review")).toBeVisible();
  await page.goto("/admin/blog");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

walk("take-down", async ({ as, step, shot, sql }) => {
  const title = "My first debate, and why I lost it";
  await article(sql, {
    id: REGRETTED,
    title,
    excerpt: "I had more facts than anyone. It didn't help.",
    body: "I came with eleven facts on eleven cards. The other team came with one question, and they asked it over and over.\n\nHalfway through I noticed that people were looking at them, not at me. I was reading. They were talking.\n\nNext time I'll bring three cards, and I'll look up. I'll also ask a question of my own, and then wait. The waiting was the hardest part to watch, because the whole room leaned forward.\n\nMy partner said we should film ourselves. We did, and I counted how often I looked at my notes. I'm not telling you the number.",
    emoji: "speech-balloon",
    tone: "grape",
    tags: ["public-speaking"],
    slug: "my-first-debate",
    takedown: true,
  });
  const page = await as("leader_demo");
  await openReview(page);
  // The note: a request is at the top of the page.
  await expect(page.getByText(/asked to take a published post down\./)).toBeVisible();
  const label = page.getByText("Writer asked to take it down");
  await step(1, async () => {
    await page.getByRole("link", { name: /^Published/ }).click();
    await expect(label).toBeVisible();
  });
  const review = page.getByRole("complementary", { name: "Review" });
  const unpublish = review.getByRole("button", { name: "Unpublish" });
  await step(2, async () => {
    await page.getByRole("link", { name: title }).click();
    await expect(unpublish).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, "take-down", { focus: page.locator("#main-content"), pad: 0, height: 868, marks: { 2: unpublish } });
    await unpublish.click();
  });
  await step(3, async () => {
    const dialog = page.getByRole("dialog", { name: "Unpublish this post?" });
    await dialog.getByRole("textbox", { name: /^Note to the writer/ }).fill("Done, it's offline. Thank you for telling us.");
    await dialog.getByRole("button", { name: "Unpublish" }).click();
  });
  await expect(page.getByText("Taken down, as the writer asked. It's their private draft again.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/blog$/);
  const visitor = await as(null);
  await visitor.goto("/blog/my-first-debate");
  await expect(visitor.getByRole("heading", { name: title })).toHaveCount(0);
  const writer = await as("member_demo");
  await writer.goto("/hub");
  await writer.getByRole("link", { name: "Blog Studio", exact: true }).first().click();
  await writer.getByRole("link", { name: title }).first().click();
  await expect(writer.getByText("Done, it's offline. Thank you for telling us.")).toBeVisible();
  await expect(writer.getByText("Changes requested")).toHaveCount(0);
  await expect(writer.getByRole("button", { name: "Submit for review", exact: true })).toBeVisible();
  // The note: something has to go, and nobody asked for it.
  await sql("UPDATE blog_posts SET status = 'published', review_note = NULL WHERE id = $1", [REGRETTED]);
  await openReview(page);
  await page.getByRole("link", { name: /^Published/ }).click();
  await page.getByRole("link", { name: title }).click();
  await unpublish.click();
  await page.getByRole("dialog").getByRole("textbox", { name: /^Note to the writer/ }).fill("Please take out the address, then send it again.");
  await page.getByRole("dialog").getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText("Unpublished — the post is back with its writer.")).toBeVisible();
  await writer.reload();
  await expect(writer.getByText("Changes requested").first()).toBeVisible();
  await expect(writer.getByText("Please take out the address, then send it again.")).toBeVisible();
});

walk("edit", async ({ as, step, sql }) => {
  const title = "Five questions for a guest speaker";
  await article(sql, {
    id: TYPO,
    title,
    excerpt: "Good questions make good guests.",
    body: "Ask how they started. Ask what went wrong. Ask what they'd tell somone your age.\n\nThen ask who else you should talk to, and what they'd like to ask you.\n\nWrite the answers down while you still remember how they sounded, and send a thank-you card the same week.",
    emoji: "raising-hands",
    tone: "leaf",
    tags: ["tips"],
    slug: "five-questions-for-a-guest-speaker",
  });
  const page = await as("leader_demo");
  await openReview(page);
  await step(1, async () => {
    await page.getByRole("link", { name: /^Published/ }).click();
    await page.getByRole("link", { name: title }).click();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "Edit post" }).click();
    const text = page.getByRole("textbox", { name: "Your post" });
    await text.fill((await text.inputValue()).replace("somone", "someone"));
  });
  await step(3, () => page.getByRole("button", { name: "Save changes" }).click());
  await expect(page.getByText("Changes are live on the blog.")).toBeVisible();
  const visitor = await as(null);
  await visitor.goto("/blog/five-questions-for-a-guest-speaker");
  await expect(visitor.getByText("Ask what they'd tell someone your age.")).toBeVisible();
  const writer = await as("member_demo");
  await writer.goto("/hub/notifications");
  await expect(writer.getByRole("link", { name: /An editor updated your published post/ }).first()).toBeVisible();
});
