import { expect, walk, type Page, type Sql } from "./walk";

const COURSE = "ad50c0a2-0000-4000-8000-000000000001";
const COURSE_SLUG = "ask-better-questions";
const EVENT = "ad50e0a2-0000-4000-8000-000000000001";
const EVENT_SLUG = "how-a-park-gets-built";
const NEWS = "Our speech evening is open to families";

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: string) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: item, exact: true }).click();
}

const LESSONS = [
  ["questions-that-open-doors", "Questions that open doors", "Tell open questions from closed ones.", "Ask a friend \"Was the game good?\" and you get one word. Ask \"What happened in the last five minutes?\" and you get a story.\n\n## Open or closed\n\nA closed question has a short answer. An open question starts with what, how, or why, and gives the other person room.\n\n## Try it\n\nWrite down three closed questions you asked today. Turn each one into an open question, and ask it tomorrow."],
  ["listen-then-ask-again", "Listen, then ask again", "Find your next question in the answer.", "The best second question is hidden in the first answer. Listen for a word that surprises you, and ask about it."],
];

/** A course for members that isn't on the website yet. */
async function membersCourse(sql: Sql) {
  await sql("DELETE FROM learn_courses WHERE slug = $1", [COURSE_SLUG]);
  await sql(
    `INSERT INTO learn_courses (id, slug, title, summary, description, level, pillar, emoji, tone, position, status, created_by)
     SELECT $1, $2, 'Ask Better Questions', 'Get people talking at an interview, a meeting, or the dinner table.', 'You''ll learn which questions open a conversation, and how to find your next question in the answer.', 'beginner', 'speak', 'speech-balloon', 'sky', 91, 'published', id FROM "user" WHERE username = 'leader_demo'`,
    [COURSE, COURSE_SLUG],
  );
  for (const [index, [slug, title, summary, body]] of LESSONS.entries()) {
    await sql(
      `INSERT INTO learn_lessons (id, course_id, slug, title, summary, body, minutes, position, status, checks)
       SELECT gen_random_uuid()::text, $1, $2, $3, $4, $5, 8, $6, 'published', checks FROM learn_lessons WHERE checks IS NOT NULL AND course_id <> $1 LIMIT 1`,
      [COURSE, slug, title, summary, body, index + 1],
    );
  }
}

walk("courses", async ({ as, step, shot, sql }) => {
  await membersCourse(sql);
  const visitor = await as(null);
  await visitor.goto("/courses");
  await expect(visitor.getByRole("heading", { name: "Public Speaking 101" }).first()).toBeVisible();
  await expect(visitor.getByText("Ask Better Questions")).toHaveCount(0);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Courses");
    await page.getByRole("link", { name: /Ask Better Questions/ }).click();
  });
  const show = page.getByRole("switch", { name: "Show on the public website" });
  await step(2, async () => {
    await page.getByRole("link", { name: "Preview course" }).first().click();
    await page.waitForURL(/\/learn\//); // the editor lists the lessons, too
    await page.getByRole("link", { name: /Questions that open doors/ }).first().click();
    await expect(page.getByRole("heading", { name: "Open or closed" })).toBeVisible();
  });
  await step(3, async () => {
    await page.goBack();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Publication" })).toBeVisible();
    await show.scrollIntoViewIfNeeded();
    await expect(show).not.toBeChecked();
  });
  await step(4, () => show.click());
  await expect(page.getByText("The course is now on the public website.").first()).toBeVisible();
  await expect(page.getByText("Public", { exact: true })).toBeVisible();
  // In a narrower window, both boxes are as wide as the page.
  await page.setViewportSize({ width: 768, height: 800 });
  await shot(page, "courses", { focus: [page.getByRole("heading", { name: "Publication" }), show, page.getByText("When this is on, everyone on the internet", { exact: false })], pad: 32, height: 1000, marks: { 4: [show, "left"] } });
  await page.setViewportSize({ width: 1280, height: 800 });
  await visitor.reload();
  await visitor.getByRole("link", { name: /Ask Better Questions/ }).first().click();
  await expect(visitor.getByText("Listen, then ask again")).toBeVisible();
  await expect(visitor.getByRole("link", { name: /Listen, then ask again/ })).toHaveCount(0);
  await visitor.getByRole("link", { name: /first lesson/i }).first().click();
  await expect(visitor.getByRole("heading", { name: "Open or closed" })).toBeVisible();
  // Leaders can't change it now, but they can take it down.
  const leader = await as("leader_demo");
  await leader.goto(`/admin/courses/${COURSE}`);
  await expect(leader.getByRole("button", { name: "Save course details" })).toBeDisabled();
  await expect(leader.getByRole("button", { name: "Move course to draft" })).toBeEnabled();
  // Off again: members still have it.
  await show.click();
  await expect(page.getByText("The course is no longer on the public website. Members still see it.").first()).toBeVisible();
  await visitor.goto("/courses");
  await expect(visitor.getByText("Ask Better Questions")).toHaveCount(0);
  const maya = await as("member_demo");
  await maya.goto(`/learn/${COURSE_SLUG}`);
  await expect(maya.getByRole("heading", { name: "Ask Better Questions", level: 1 })).toBeVisible();
  await sql("DELETE FROM learn_courses WHERE slug = $1", [COURSE_SLUG]);
});

async function removeNews(sql: Sql) {
  await sql(`DELETE FROM notifications WHERE title LIKE $1 OR href LIKE '/announcements/our-speech-evening%'`, [`%${NEWS}%`]);
  await sql("DELETE FROM announcements_posts WHERE title = $1", [NEWS]);
}

walk("news", async ({ as, step, sql }) => {
  await removeNews(sql);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Announcements");
    await page.getByRole("link", { name: "New announcement" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill(NEWS);
    await page.getByRole("textbox", { name: "Announcement" }).fill("On the last Tuesday of the month, six students give a three-minute speech in the school library. Families are welcome. We start at 5:30 PM, and there will be tea.");
  });
  await step(3, () => page.getByRole("radiogroup", { name: "Who can see it" }).getByRole("radio", { name: "Public" }).check());
  await step(4, () => page.getByRole("button", { name: "Publish now" }).click());
  await step(5, async () => {
    const dialog = page.getByRole("alertdialog", { name: "Publish this announcement?" });
    await expect(dialog.getByText("Anyone can read, copy, and share public news, even after you take it down.")).toBeVisible();
    await dialog.getByRole("button", { name: "Publish now" }).click();
  });
  const visitor = await as(null);
  await expect(async () => {
    await visitor.goto("/news");
    await expect(visitor.getByRole("link", { name: NEWS }).first()).toBeVisible({ timeout: 2000 });
  }).toPass();
  await visitor.getByRole("link", { name: NEWS }).first().click();
  await expect(visitor.getByRole("heading", { name: NEWS })).toBeVisible();
  await expect(visitor.locator("#main-content")).toContainText("Civic Voices");
  await expect(visitor.locator("#main-content")).not.toContainText("Club Advisor");
  await visitor.goto("/");
  await expect(visitor.getByText(NEWS).first()).toBeAttached();
  const maya = await as("member_demo");
  await maya.goto("/hub/notifications");
  await expect(maya.getByText(NEWS).first()).toBeVisible();
  // The notes: taking it down, and a draft of a leader.
  await expect(page.getByRole("heading", { name: NEWS, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Take it down" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Take it down" }).click();
  await expect(async () => {
    await visitor.goto("/news");
    await expect(visitor.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(visitor.getByText(NEWS)).toHaveCount(0, { timeout: 1000 });
  }).toPass();
  await removeNews(sql);
  await sql(`INSERT INTO announcements_posts (id, slug, title, body, author_id) SELECT gen_random_uuid()::text, 'our-speech-evening-draft', $1, 'Six students give a speech, and families are welcome.', id FROM "user" WHERE username = 'leader_demo'`, [NEWS]);
  await openInConsole(page, "Announcements");
  await page.getByRole("link", { name: /^Drafts/ }).click();
  await page.getByRole("link", { name: NEWS }).click();
  await page.getByRole("link", { name: "Edit draft" }).click();
  await page.getByRole("radiogroup", { name: "Who can see it" }).getByRole("radio", { name: "Public" }).check();
  await expect(page.getByRole("button", { name: "Publish now" })).toBeEnabled();
  // Leaders can't choose it.
  const leader = await as("leader_demo");
  await leader.goto("/admin/announcements/new");
  await expect(leader.getByRole("radiogroup", { name: "Who can see it" }).getByRole("radio", { name: "Public" })).toBeDisabled();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await removeNews(sql);
});

async function membersEvent(sql: Sql) {
  await sql("DELETE FROM events_events WHERE slug = $1", [EVENT_SLUG]);
  await sql(
    `INSERT INTO events_events (id, slug, title, summary, description, kind, emoji, tone, status, starts_at, ends_at, location, published_at, created_by)
     SELECT $1, $2, 'How a Park Gets Built', 'A city planner shows how an empty lot becomes a park, and answers your questions.', 'Bring one question about your neighborhood. We''ll collect them on the board and start with the ones most people want to ask.',
       'talk', 'seedling', 'leaf', 'published', date_trunc('day', now()) + interval '25 days', date_trunc('day', now()) + interval '25 days 90 minutes', 'School library', now(), id FROM "user" WHERE username = 'leader_demo'`,
    [EVENT, EVENT_SLUG],
  );
}

walk("event", async ({ as, step, shot, sql }) => {
  await membersEvent(sql);
  const page = await as("admin");
  await step(1, async () => {
    await openInConsole(page, "Events");
    await page.getByRole("link", { name: /How a Park Gets Built/ }).click();
  });
  const audience = page.getByRole("region", { name: "Who can see it" });
  const open = audience.getByRole("radio", { name: /^Public/ });
  await step(2, async () => {
    await audience.scrollIntoViewIfNeeded();
    await open.check();
  });
  const place = audience.getByRole("checkbox", { name: "Show the place on the public page" });
  await expect(audience.getByText("Otherwise visitors read “Location shared with members”.")).toBeVisible();
  await step(3, () => place.check());
  const save = page.getByRole("button", { name: "Save changes" });
  await shot(page, "event", { focus: audience, pad: 16, marks: { 2: [open, "left"], 3: [place, "left"] } });
  await step(4, () => save.click());
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  const [visit] = await Promise.all([page.waitForEvent("popup", { timeout: 4000 }).catch(() => page), page.getByRole("link", { name: "Public page" }).click()]);
  await expect(visit).toHaveURL(new RegExp(`/events/${EVENT_SLUG}$`));
  const visitor = await as(null);
  await visitor.goto("/events");
  await visitor.getByRole("link", { name: /How a Park Gets Built/ }).first().click();
  await expect(visitor.getByText("School library").first()).toBeVisible();
  await expect(visitor.getByRole("button", { name: /sign up/i })).toHaveCount(0);
  // The same with a draft: it's in another list, and has other buttons.
  await sql("UPDATE events_events SET status = 'draft', published_at = NULL, audience = 'members' WHERE slug = $1", [EVENT_SLUG]);
  await visitor.goto(`/events/${EVENT_SLUG}`);
  await expect(visitor.getByRole("heading", { name: "How a Park Gets Built" })).toHaveCount(0);
  await openInConsole(page, "Events");
  await expect(page.getByRole("link", { name: "New event" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /How a Park Gets Built/ })).toHaveCount(0);
  await page.getByRole("link", { name: /^Drafts/ }).click();
  await page.getByRole("link", { name: /How a Park Gets Built/ }).click();
  await expect(page.getByRole("link", { name: "Public page" })).toHaveCount(0);
  await open.check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved. Only organizers can see it.")).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Publish event" }).click();
  await expect(page.getByRole("link", { name: "Public page" })).toBeVisible();
  await visitor.goto("/events");
  await expect(visitor.getByRole("link", { name: /How a Park Gets Built/ }).first()).toBeVisible();
  await sql("DELETE FROM notifications WHERE href LIKE $1", [`%${EVENT_SLUG}%`]);
  await sql("DELETE FROM events_events WHERE slug = $1", [EVENT_SLUG]);
});

walk("banner", async ({ as, step, shot, sql }) => {
  await sql(`UPDATE site_settings SET value = 'null', updated_by = NULL WHERE key = 'announcement'`);
  const page = await as("admin");
  const banner = page.getByRole("region", { name: "Site banner" });
  await step(1, async () => {
    await openInConsole(page, "Settings");
    await expect(banner).toBeVisible();
  });
  const message = banner.getByRole("textbox", { name: "Message" });
  await step(2, () => message.fill("No meeting this Tuesday, because the school is closed. We'll see you next week."));
  const style = banner.getByRole("group", { name: "Style" });
  await expect(style.getByRole("radio", { name: /^News/ })).toBeChecked();
  await expect(style.getByRole("radio", { name: /^Celebration/ })).toBeVisible();
  const important = style.getByRole("radio", { name: /^Important/ });
  await step(3, () => important.check());
  const show = banner.getByRole("button", { name: "Show banner" });
  await shot(page, "banner", { focus: banner, pad: 16, height: 900, marks: { 2: message, 3: important, 4: show } });
  await step(4, async () => {
    await expect(banner.getByText("Preview", { exact: false }).first()).toBeVisible();
    await show.click();
  });
  await expect(banner.getByText("The banner is up. Members see it at the top of every page.")).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/learn");
  await expect(maya.getByRole("region", { name: "Important" })).toContainText("No meeting this Tuesday");
  await page.goto("/hub");
  await expect(page.getByRole("region", { name: "Important" })).toContainText("No meeting this Tuesday");
  const visitor = await as(null);
  await visitor.goto("/");
  await expect(visitor.getByText("No meeting this Tuesday")).toHaveCount(0);
  await openInConsole(page, "Settings");
  await message.fill("No meeting this Tuesday. We'll see you on January 12.");
  await banner.getByRole("button", { name: "Update banner" }).click();
  await expect(banner.getByText("Live now")).toBeVisible();
  await maya.reload();
  await expect(maya.getByRole("region", { name: "Important" })).toContainText("We'll see you on January 12.");
  await banner.getByRole("button", { name: "Take it down" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Take it down" }).click();
  await expect(page.getByText("The banner is down.").first()).toBeVisible();
  await maya.reload();
  await expect(maya.getByRole("region", { name: "Important" })).toHaveCount(0);
  await openInConsole(page, "Announcements");
  await page.getByRole("link", { name: "Spring meetings start January 5" }).click();
  await expect(page.getByRole("button", { name: "Show as site banner" })).toBeVisible();
  await sql(`UPDATE site_settings SET updated_by = NULL WHERE key = 'announcement'`);
});
