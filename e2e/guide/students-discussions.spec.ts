import { expect, walk, type Page, type Sql } from "./walk";

const CALM = "c0de0000-0000-4000-8000-000000000001";
const DRIVE = "c0de0000-0000-4000-8000-000000000002";
const DEBATE = "c0de0000-0000-4000-8000-000000000003";
const COUNCIL = "c0de0000-0000-4000-8000-000000000011";
const UM = "c0de0000-0000-4000-8000-000000000012";
const CROSSWALK = "Could we get a safer crosswalk by the school?";
const ENDING = "How do I end a speech without saying “that's it”?";

/** Takes away what these walks write, before and after each one. */
async function clean(sql: Sql) {
  await sql(`DELETE FROM forum_threads WHERE id = ANY($1) OR title = $2`, [[CALM, DRIVE, DEBATE], CROSSWALK]);
  await sql(`DELETE FROM qa_questions WHERE id = ANY($1) OR title = $2`, [[COUNCIL, UM], ENDING]);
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
});

type Post = { by: string; body: string; ago: string };

/** A discussion others can already read, with its replies. */
async function discussion(sql: Sql, id: string, category: string, title: string, post: Post, replies: Post[] = []) {
  await sql(
    `INSERT INTO forum_threads (id, category_id, author_id, title, body, status, reply_count, published_at, last_activity_at, created_at, updated_at)
     SELECT $1, c.id, u.id, $4, $5, 'published', $7, now() - $6::interval, now(), now() - $6::interval, now() - $6::interval FROM forum_categories c, "user" u WHERE c.slug = $2 AND u.username = $3`,
    [id, category, post.by, title, post.body, post.ago, replies.length],
  );
  for (const { by, body, ago } of replies) {
    await sql(
      `INSERT INTO forum_posts (id, thread_id, author_id, body, status, published_at, created_at, updated_at)
       SELECT gen_random_uuid()::text, $1, u.id, $3, 'published', now() - $4::interval, now() - $4::interval, now() - $4::interval FROM "user" u WHERE u.username = $2`,
      [id, by, body, ago],
    );
  }
}

/** A question others can already read, with its answers. */
async function question(sql: Sql, id: string, topic: string, title: string, post: Post, answers: Post[] = []) {
  await sql(
    `INSERT INTO qa_questions (id, author_id, title, body, tags, status, answer_count, first_published_at, last_activity_at, created_at, updated_at)
     SELECT $1, u.id, $4, $5, ARRAY[$3], 'published', $7, now() - $6::interval, now(), now() - $6::interval, now() - $6::interval FROM "user" u WHERE u.username = $2`,
    [id, post.by, topic, title, post.body, post.ago, answers.length],
  );
  for (const { by, body, ago } of answers) {
    await sql(
      `INSERT INTO qa_answers (id, question_id, author_id, body, status, first_published_at, created_at, updated_at)
       SELECT gen_random_uuid()::text, $1, u.id, $3, 'published', now() - $4::interval, now() - $4::interval, now() - $4::interval FROM "user" u WHERE u.username = $2`,
      [id, by, body, ago],
    );
  }
}

/** A student leader approves the post with these words. */
async function approve(leader: Page, words: string) {
  await leader.goto("/admin/moderation");
  const post = leader.getByRole("listitem").filter({ hasText: words }).filter({ has: leader.getByRole("button", { name: "Approve", exact: true }) });
  await post.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(post).toHaveCount(0);
}

/** A narrower window for a picture, so that its words are still readable on a phone. */
const narrow = (page: Page) => page.setViewportSize({ width: 768, height: 800 });

walk("start-discussion", async ({ as, step, shot }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Forum", exact: true }).click();
    await page.getByRole("link", { name: "Start a discussion" }).click();
  });
  const title = page.getByRole("textbox", { name: "Title" });
  const text = page.getByRole("textbox", { name: "Your post" });
  const send = page.getByRole("button", { name: "Post discussion" });
  await step(2, async () => {
    const categories = page.getByRole("radiogroup", { name: "Category" });
    await expect(categories.getByRole("radio", { name: /^Speech Practice/ })).toBeVisible();
    await categories.getByRole("radio", { name: /^Civic Ideas/ }).click();
  });
  await step(3, () => title.fill(CROSSWALK));
  await step(4, async () => {
    await text.fill("Every morning I watch cars turn right while people are still walking. The drivers aren't careless. They can't see us behind the parked vans.\n\nWho would help me write to the city? I think three clear sentences and a small map would do.");
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByRole("tabpanel", { name: "Preview" }).getByText("Who would help me write to the city?")).toBeVisible();
    await page.getByRole("tab", { name: "Write" }).click();
    await page.getByRole("tab", { name: "Write" }).blur();
  });
  await shot(page, "start", { focus: [page.locator("label", { hasText: "Title" }), title, send], pad: 22, height: 1500, marks: { 3: [title, "above"], 4: [text, "above"], 5: [send, "above"] } });
  // The second note: the page asks before the text is lost.
  await page.getByRole("link", { name: "Q&A", exact: true }).click();
  await page.getByRole("alertdialog", { name: "Leave without saving?" }).getByRole("button", { name: "Keep editing" }).click();
  await expect(text).toHaveValue(/Every morning I watch cars turn right/);
  await step(5, () => send.click());
  await expect(page.getByRole("heading", { name: CROSSWALK, level: 1 })).toBeVisible();
  await expect(page.getByText("Awaiting approval")).toBeVisible();
  // The notes: a classmate can't open it yet, and finds it with the search once it's approved.
  const ava = await as("alumni_demo");
  await ava.goto(new URL(page.url()).pathname);
  await expect(ava.getByRole("heading", { name: "This discussion isn't available" })).toBeVisible();
  await approve(await as("leader_demo"), CROSSWALK);
  await ava.goto("/forum");
  await expect(ava.getByRole("heading", { name: "Find a discussion" })).toBeVisible();
  await ava.getByRole("searchbox", { name: "Search discussions and replies" }).fill("crosswalk");
  await ava.getByRole("search", { name: "Search the forum" }).getByRole("button", { name: "Search" }).click();
  await expect(ava.getByRole("link", { name: CROSSWALK })).toBeVisible();
});

walk("reply", async ({ as, step, shot, sql }) => {
  await discussion(sql, CALM, "speech-practice", "What do you do in the last five minutes before a speech?", { by: "alumni_demo", ago: "3 hours", body: "My first longer talk is next month, and my hands get cold when I think about it. What helps you right before you start?" }, [
    { by: "leader_demo", ago: "2 hours", body: "I say my first sentence out loud, twice, where nobody can hear me. Once that one is out, the rest follows." },
  ]);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Forum", exact: true }).click();
    await page.getByRole("region", { name: "Latest discussions" }).getByRole("link", { name: /last five minutes before a speech/ }).click();
  });
  await expect(page.getByRole("group", { name: "React to this discussion" }).getByRole("button")).toHaveCount(4);
  const theirs = page.getByRole("article", { name: "Reply from Leo K." });
  const reactions = theirs.getByRole("group", { name: "React to Leo K.'s reply" });
  const like = reactions.getByRole("button", { name: /^Thumbs up/ });
  const text = page.getByRole("textbox", { name: "Your reply" });
  const send = page.getByRole("button", { name: "Post reply" });
  await step(2, async () => {
    await expect(reactions.getByRole("button")).toHaveCount(4);
    for (const said of ["You reacted with Thumbs up", "You removed Thumbs up", "You reacted with Thumbs up"]) {
      await like.click();
      await expect(reactions.getByRole("status")).toContainText(said);
    }
    await expect(like).toHaveAccessibleName("Thumbs up, 1 reaction");
  });
  await step(3, () => text.fill("I write my first sentence on a card and hold it in my hand. I've never needed it, but it helps to know it's there."));
  await text.blur();
  await narrow(page);
  await shot(page, "reply", { focus: [theirs, page.locator("form", { has: text })], pad: 14, height: 1300, marks: { 2: like, 3: text, 4: send } });
  await step(4, () => send.click());
  const mine = page.getByRole("article", { name: "Reply from Maya R." });
  await expect(mine.getByText("Awaiting approval")).toBeVisible();
  // It's the last one, and the person who asked hears about it once it's approved.
  await expect(page.getByRole("list", { name: "Replies" }).getByRole("listitem").last()).toContainText("on a card");
  const leader = await as("leader_demo");
  await approve(leader, "on a card");
  const ava = await as("alumni_demo");
  await ava.goto("/hub/notifications");
  await ava.getByRole("link", { name: /New reply to “What do you do/ }).click();
  await expect(ava.getByText("on a card and hold it")).toBeVisible();
  // The note about locked discussions.
  await sql(`UPDATE forum_threads SET locked = true WHERE id = $1`, [CALM]);
  await page.reload();
  await expect(page.locator("#main-content").getByText("This discussion is locked, so it can't take new replies.")).toBeVisible();
  await expect(text).toHaveCount(0);
});

walk("ask-question", async ({ as, step, sql }) => {
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Q&A", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search questions" }).fill("nervous");
    await page.getByRole("search", { name: "Search questions" }).getByRole("button", { name: "Search" }).click();
    await expect(page.getByRole("link", { name: /How do I keep my voice steady/ })).toBeVisible();
  });
  await step(2, () => page.getByRole("link", { name: "Ask a question" }).click());
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Your question" }).fill(ENDING);
    await page.getByRole("textbox", { name: "Details" }).fill("My last sentence always trails off, and then I say “that's it” and sit down. I tried repeating my main point, but it sounds like I'm starting over.");
  });
  await step(4, async () => {
    await expect(page.getByRole("group", { name: /^Topics/ })).toBeVisible();
    await page.getByText("Speaking", { exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Speaking" })).toBeChecked();
  });
  await step(5, () => page.getByRole("switch", { name: "Ask the advisor" }).click());
  await step(6, () => page.getByRole("button", { name: "Post question" }).click());
  await expect(page.getByRole("heading", { name: ENDING, level: 1 })).toBeVisible();
  await expect(page.getByText("Awaiting approval").first()).toBeVisible();
  // The advisor hears about it, others can read it once it's approved, and an answer is a notification.
  const advisor = await as("admin");
  await advisor.goto("/hub/notifications");
  await expect(advisor.getByRole("link", { name: /A member asked the advisor/ })).toBeVisible();
  await approve(await as("leader_demo"), ENDING);
  await sql(`UPDATE site_settings SET value = 'false' WHERE key = 'premoderation'`);
  try {
    const ava = await as("alumni_demo");
    await ava.goto(new URL(page.url()).pathname);
    await ava.getByRole("textbox", { name: "Your answer" }).fill("Learn your last sentence by heart. Say it, look up, and count to two before you sit down.");
    await ava.getByRole("button", { name: "Post answer" }).click();
    await expect(ava.getByRole("article", { name: "Answer by Ava T." })).toBeVisible();
  } finally {
    await sql(`UPDATE site_settings SET value = 'true' WHERE key = 'premoderation'`);
  }
  await page.goto("/hub/notifications");
  await expect(page.getByRole("link", { name: /Your question has a new answer/ })).toBeVisible();
});

walk("answer", async ({ as, step, shot, sql }) => {
  await question(sql, COUNCIL, "civics", "How can I find out what the city council will vote on?", { by: "alumni_demo", ago: "5 hours", body: "I'd like to go to a meeting, but I don't want to sit there without a clue." });
  await question(sql, UM, "speaking", "How do I stop saying “um” so often?", { by: "member_demo", ago: "1 day", body: "I counted eleven in my last speech." }, [
    { by: "leader_demo", ago: "5 hours", body: "Record yourself once and listen to it. I didn't notice mine until I heard them." },
    { by: "alumni_demo", ago: "3 hours", body: "Pause instead. It feels long to you, but nobody else notices. I practiced with a friend who tapped the table at every “um”, and after a week it was almost gone." },
  ]);
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Q&A", exact: true }).click();
    await page.getByRole("link", { name: /^Unanswered/ }).click();
    await page.getByRole("link", { name: /what the city council will vote on/ }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Your answer" }).fill("The city puts the agenda of every meeting on its website a few days before. Look for the items with a public hearing first, because that's where people can speak.");
    await page.getByRole("button", { name: "Post answer" }).click();
  });
  await expect(page.getByRole("article", { name: "Answer by Maya R." }).getByText("Awaiting approval")).toBeVisible();
  await page.goto("/qa?filter=mine");
  await page.getByRole("link", { name: /stop saying “um”/ }).click();
  const answer = page.getByRole("article", { name: /^Answer by Ava T\./ });
  const helpful = answer.getByRole("button", { name: "Helpful" });
  const accept = answer.getByRole("button", { name: "Accept answer" });
  await shot(page, "answer", { focus: [page.getByRole("article", { name: /^Answer by Leo K\./ }), answer], pad: 14, height: 1100, marks: { 3: [helpful, "above"], 4: [accept, "above"] } });
  await step(3, () => helpful.click());
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await step(4, () => accept.click());
  await expect(answer.getByText("Accepted answer")).toBeVisible();
  // It moves above the older one.
  await expect(page.getByRole("article", { name: /^Answer by/ }).first()).toContainText("Pause instead.");
  // The notes: taking both back, and no Helpful button for your own answer.
  await answer.getByRole("button", { name: "Unaccept" }).click();
  await expect(accept).toBeVisible();
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  const ava = await as("alumni_demo");
  await ava.goto(`/qa/${UM}`);
  await expect(answerOf(ava, "Ava T.")).toBeVisible();
  await expect(answerOf(ava, "Ava T.").getByRole("button", { name: "Helpful" })).toHaveCount(0);
  await ava.goto("/hub/notifications");
  await expect(ava.getByRole("link", { name: /Your answer was accepted/ })).toBeVisible();
});

const answerOf = (page: Page, name: string) => page.getByRole("article", { name: new RegExp(`^Answer by ${name}`) });

walk("edit-delete", async ({ as, step, shot, sql }) => {
  await discussion(sql, DRIVE, "volunteering-projects", "Ideas for our spring food drive", { by: "member_demo", ago: "2 days", body: "Last year we collected cans for two weeks. This time I'd like to ask the food bank first what runs out. I think it's rice and oil." }, [
    { by: "leader_demo", ago: "1 day", body: "Good plan. Let's ask them for a list, and put it on the poster." },
    { by: "member_demo", ago: "3 hours", body: "I can write the email this weekend." },
  ]);
  await question(sql, UM, "speaking", "How do I stop saying “um” so often?", { by: "member_demo", ago: "1 day", body: "I counted eleven in my last speech." });
  const page = await as("member_demo");
  await page.goto("/hub");
  await step(1, async () => {
    await page.getByRole("link", { name: "Forum", exact: true }).click();
    await page.getByRole("region", { name: "Categories" }).getByRole("link", { name: "Volunteering & Projects" }).click();
    await page.getByRole("link", { name: "Started by me" }).click();
    await page.getByRole("link", { name: "Ideas for our spring food drive" }).click();
  });
  const dots = page.getByRole("button", { name: "More actions for this discussion", includeHidden: true });
  await narrow(page);
  await step(2, () => dots.click());
  const edit = page.getByRole("menuitem", { name: "Edit discussion" });
  const remove = page.getByRole("menuitem", { name: "Delete discussion" });
  await shot(page, "edit", { focus: [page.getByRole("article", { includeHidden: true }).first(), page.getByRole("article", { name: "Reply from Leo K.", includeHidden: true })], pad: 10, marks: { 2: [dots, "above"], 3: edit, 4: remove } });
  await step(3, async () => {
    await edit.click();
    await page.getByRole("textbox", { name: "Your post" }).fill("Last year we collected cans for two weeks. This time I'd like to ask the food bank first what runs out.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Edited")).toBeVisible();
    await expect(page.getByText("Awaiting approval")).toBeVisible();
    // The same for a reply, and in Q&A.
    await approve(await as("leader_demo"), "Ideas for our spring food drive");
    await page.reload();
    await page.getByRole("article", { name: "Reply from Maya R." }).getByRole("button", { name: "More actions for this reply" }).click();
    await page.getByRole("menuitem", { name: "Edit reply" }).click();
    await page.getByRole("textbox", { name: "Edit your reply" }).fill("I can write the email on Saturday.");
    await page.getByRole("button", { name: "Save reply" }).click();
    await expect(page.getByText("I can write the email on Saturday.")).toBeVisible();
    await page.goto("/qa");
    await page.getByRole("link", { name: /^Mine/ }).click();
    await page.getByRole("link", { name: /stop saying “um”/ }).click();
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByRole("textbox", { name: "Details" }).fill("I counted eleven in my last speech. It's worst when I look at my notes.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("It's worst when I look at my notes.")).toBeVisible();
  });
  await step(4, async () => {
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete question" }).click();
    await expect(page).toHaveURL(/\/qa$/);
    await page.goto(`/forum/t/${DRIVE}`);
    await page.getByRole("article", { name: "Reply from Maya R." }).getByRole("button", { name: "More actions for this reply" }).click();
    await page.getByRole("menuitem", { name: "Delete reply" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete reply" }).click();
    await expect(page.getByText("I can write the email on Saturday.")).toHaveCount(0);
    await dots.click();
    await remove.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete discussion" }).click();
  });
  // Leo's reply stays, under a note.
  await expect(page.getByRole("heading", { name: "Removed by the author" })).toBeVisible();
  await expect(page.getByText("Let's ask them for a list")).toBeVisible();
});

walk("approval", async ({ as, step, shot, sql }) => {
  await sql(
    `INSERT INTO forum_threads (id, category_id, author_id, title, body, status, flags, created_at) SELECT $1, c.id, u.id, 'Who wants to practice debate at lunch?', 'Text me at 425-555-0142 if you''d like to join. I''m looking for two or three people for a short practice on Thursdays.', 'pending', '["phone"]', now() - interval '20 minutes' FROM forum_categories c, "user" u WHERE c.slug = 'speech-practice' AND u.username = 'member_demo'`,
    [DEBATE],
  );
  const page = await as("member_demo");
  const post = page.getByRole("article").first();
  const waiting = post.getByText("Awaiting approval");
  const noticed = post.getByText("Our safety filter noticed:");
  await step(1, async () => {
    await page.goto(`/forum/t/${DEBATE}`);
    await expect(waiting).toBeVisible();
    await expect(post.getByText("Only you and the moderators can see this discussion until it's approved.")).toBeVisible();
  });
  await narrow(page);
  await shot(page, "approval", { focus: post, pad: 14, marks: { 1: waiting, 2: noticed.locator("..") } });
  await step(2, async () => {
    await expect(noticed).toContainText("Phone number");
    await page.getByRole("button", { name: "More actions for this discussion" }).click();
    await page.getByRole("menuitem", { name: "Edit discussion" }).click();
    await page.getByRole("textbox", { name: "Your post" }).fill("Tell me at the next meeting if you'd like to join. I'm looking for two or three people for a short practice on Thursdays.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(noticed).toHaveCount(0);
  });
  const leader = await as("leader_demo");
  await approve(leader, "Who wants to practice debate at lunch?");
  await step(3, async () => {
    await page.goto("/hub/notifications");
    await page.getByRole("link", { name: /Your post is live/ }).click();
    await expect(page.getByRole("heading", { name: "Who wants to practice debate at lunch?" })).toBeVisible();
    await expect(waiting).toHaveCount(0);
  });
  await sql(`UPDATE forum_threads SET status = 'pending' WHERE id = $1`, [DEBATE]);
  await leader.goto("/admin/moderation");
  await leader.getByRole("listitem").filter({ hasText: "Who wants to practice debate at lunch?" }).getByRole("button", { name: "Don't approve" }).click();
  await leader.getByRole("dialog").getByRole("button", { name: "Don't approve" }).click();
  await expect(leader.getByText("Not approved — the author was gently told.")).toBeVisible();
  await step(4, async () => {
    await page.goto("/hub/notifications");
    await page.getByRole("link", { name: /Not approved: Who wants to practice debate/ }).click();
    await page.getByRole("button", { name: "More actions for this discussion" }).click();
    await page.getByRole("menuitem", { name: "Edit discussion" }).click();
    await page.getByRole("textbox", { name: "Your post" }).fill("Tell me at the next meeting if you'd like to join. I'm looking for two or three people for a short practice in the school library on Thursdays.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(waiting).toBeVisible();
  });
  // The note: a moderator hides it later. A change brings it back to the moderators.
  await approve(leader, "Who wants to practice debate at lunch?");
  await leader.goto(`/forum/t/${DEBATE}`);
  await leader.getByRole("button", { name: "More actions for this discussion" }).click();
  await leader.getByRole("menuitem", { name: "Hide from members" }).click();
  await leader.getByRole("alertdialog").getByRole("button", { name: "Hide discussion" }).click();
  await expect(leader.getByRole("article").first().getByText("Hidden", { exact: true })).toBeVisible();
  await page.goto(`/forum/t/${DEBATE}`);
  await expect(post.getByText("Hidden", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "More actions for this discussion" }).click();
  await page.getByRole("menuitem", { name: "Edit discussion" }).click();
  await page.getByRole("textbox", { name: "Your post" }).fill("Tell me at the next meeting if you'd like to join us in the school library.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(waiting).toBeVisible();
});
