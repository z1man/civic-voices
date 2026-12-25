import { expect, walk, type Page, type Sql } from "./walk";

const SHARED = "11b4a000-0000-4000-8000-000000000001";
const MISFIT = "11b4a000-0000-4000-8000-000000000002";
const WORKS = "11b4a000-0000-4000-8000-000000000003";
const MOVED = "11b4a000-0000-4000-8000-000000000004";
const GONE = "11b4a000-0000-4000-8000-000000000005";
const FAVORITE = "11b4a000-0000-4000-8000-000000000006";

/** From My Hub to Resources in the admin console, the way people go. */
async function openLibrary(page: Page) {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Resources", exact: true }).click();
  await expect(page.getByRole("link", { name: "Add a club pick" })).toBeVisible();
}

/** Replaces the address the way people do it: copied somewhere else, then pasted. */
async function pasteLink(page: Page, address: string) {
  const link = page.getByRole("textbox", { name: "Link" });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate((text) => navigator.clipboard.writeText(text), address);
  await link.press("ControlOrMeta+a");
  await link.press("ControlOrMeta+v");
  await expect(page.getByText("not in the library yet")).toBeVisible();
}

type Resource = { id: string; title: string; description: string; url: string; kind: string; topic: string; member?: string; status?: "pending" | "published"; checked?: string };

/** A link in the library: shared by a member, or a club pick of the advisor that was last checked `checked` ago. */
async function resource(sql: Sql, { id, title, description, url, kind, topic, member, status = "published", checked }: Resource) {
  const key = url.replace(/^https:\/\/(www\.)?/, "");
  await sql("DELETE FROM resources_items WHERE id = $1 OR url_key = $2", [id, key]);
  await sql(
    `INSERT INTO resources_items (id, author_id, created_by, kind, topic, title, description, url, url_key, status, source, verified_at, published_at, reviewed_at)
     SELECT $1, CASE WHEN $8::text IS NULL THEN NULL ELSE u.id END, CASE WHEN $8::text IS NULL THEN u.id END, $2, $3, $4, $5, $6, $7, $9, CASE WHEN $8::text IS NULL THEN 'staff' ELSE 'member' END,
       to_char(now() - $10::interval, 'YYYY-MM'), CASE WHEN $9 = 'published' THEN now() - interval '1 year' END, CASE WHEN $9 = 'published' THEN now() - interval '1 year' END
     FROM "user" u WHERE u.username = coalesce($8, 'admin')`,
    [id, kind, topic, title, description, url, key, member ?? null, status, checked ?? null],
  );
}

walk("approve", async ({ as, step, shot, sql }) => {
  await resource(sql, {
    id: SHARED,
    member: "alumni_demo",
    status: "pending",
    kind: "guide",
    topic: "service",
    title: "How to start a volunteer project",
    description: "Short steps for planning a project with friends, from the first idea to thanking everyone. The checklist helped me with our book drive.",
    url: "https://www.ready.gov/volunteer",
  });
  await resource(sql, {
    id: MISFIT,
    member: "member_demo",
    status: "pending",
    kind: "website",
    topic: "writing",
    title: "Essay helper with a free trial",
    description: "It writes the first draft for you. You need an account and a credit card after a week.",
    url: "https://essays.example.org/start",
  });
  await sql(`DELETE FROM notifications WHERE type = 'resource_submitted' AND href LIKE '/resources/11b4a000%'`);
  await sql(
    `INSERT INTO notifications (id, user_id, type, title, body, href, emoji) SELECT gen_random_uuid()::text, id, 'resource_submitted', 'A resource is waiting for approval', 'How to start a volunteer project · ready.gov', $1, 'books' FROM "user" WHERE username = 'leader_demo'`,
    [`/resources/${SHARED}`],
  );
  const page = await as("leader_demo");
  await page.goto("/hub/notifications");
  await step(1, () => page.getByRole("listitem").filter({ hasText: "How to start a volunteer project" }).getByRole("link", { name: "A resource is waiting for approval" }).click());
  const status = page.getByRole("region", { name: "Awaiting approval" });
  const open = page.getByRole("link", { name: /^Open guide/ });
  const approve = status.getByRole("button", { name: "Approve", exact: true });
  await step(2, async () => {
    await expect(status.getByText("Is it free, safe for ages 11 to 17, and what the description says?")).toBeVisible();
    await expect(open).toHaveAttribute("href", "https://www.ready.gov/volunteer");
  });
  await shot(page, "approve", { focus: page.locator("#main-content"), pad: 0, marks: { 2: open, 3: approve, 4: [status.getByRole("button", { name: "Don't approve" }), "right"] } });
  await step(3, () => approve.click());
  await expect(page.getByText("It's in the library now.")).toBeVisible();
  // The other way to get there.
  await openLibrary(page);
  await page.getByRole("link", { name: /^Waiting/ }).click();
  await page.getByRole("link", { name: "Review Essay helper with a free trial" }).click();
  await step(4, async () => {
    await page.getByRole("button", { name: "Don't approve" }).click();
    const dialog = page.getByRole("dialog", { name: "Don't approve this resource?" });
    await dialog.getByRole("textbox", { name: /^Note/ }).fill("Costs money after a week, and it writes the essay for you.");
    await dialog.getByRole("button", { name: "Don't approve" }).click();
  });
  await expect(page.getByText("Not approved. It stays out of the library.")).toBeVisible();

  const ava = await as("alumni_demo");
  await ava.goto("/hub/notifications");
  await expect(ava.getByRole("link", { name: /Your resource is in the library/ }).first()).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub/notifications");
  await maya.getByRole("link", { name: /Not approved: Essay helper with a free trial/ }).first().click();
  await expect(maya.getByText("You can edit it and send it for review again", { exact: false })).toBeVisible();
  await expect(maya.getByText("Costs money after a week")).toHaveCount(0);
});

walk("add", async ({ as, step, sql }) => {
  await sql("DELETE FROM resources_items WHERE title IN ('The three branches of government', 'Interview questions for a community story')");
  await sql("DELETE FROM resources_items WHERE url_key LIKE 'usa.gov/branches-of-government%'");
  const page = await as("leader_demo");
  await step(1, async () => {
    await openLibrary(page);
    await page.getByRole("link", { name: "Add a club pick" }).click();
  });
  await step(2, async () => {
    await page.getByText("A link", { exact: true }).click();
    await pasteLink(page, "https://www.usa.gov/branches-of-government");
  });
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill("The three branches of government");
    await page.getByRole("radiogroup", { name: "Type" }).getByText("Article").click();
    await page.getByRole("radiogroup", { name: "Topic" }).getByText("Civics").click();
    await page.getByRole("textbox", { name: "Why is it useful?" }).fill("The official one-page overview of who does what in the federal government. Good to read before a debate about a law.");
  });
  // The note about your own name.
  await expect(page.getByRole("link", { name: "Share it as a member" })).toHaveAttribute("href", "/resources/new");
  await step(4, () => page.getByRole("button", { name: "Send for approval" }).click());
  await expect(page.getByText("Saved. Another leader or the advisor will approve it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);

  // A guide written here, and what the advisor sees.
  const advisor = await as("admin");
  await advisor.goto("/admin/resources?view=pending");
  await advisor.getByRole("link", { name: "Review The three branches of government" }).click();
  await advisor.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(advisor.getByText("It's in the library now.")).toBeVisible();
  await expect(advisor.getByText("Picked by the club")).toBeVisible();
  await expect(advisor.getByText("Leo K.")).toHaveCount(0);
  await advisor.goto("/admin/resources/new");
  await advisor.getByText("Something you wrote").click();
  await advisor.getByRole("textbox", { name: "Title" }).fill("Interview questions for a community story");
  await advisor.getByRole("radiogroup", { name: "Type" }).getByText("Template").click();
  await expect(advisor.getByRole("textbox", { name: "Your template" })).toBeVisible();
  await advisor.getByRole("radiogroup", { name: "Type" }).getByText("Guide").click();
  await advisor.getByRole("button", { name: "Start from a simple layout" }).click();
  await expect(advisor.getByRole("textbox", { name: "Your guide" })).toHaveValue(/# Steps/);
  await advisor.getByRole("radiogroup", { name: "Topic" }).getByText("Writing").click();
  await advisor.getByRole("textbox", { name: "Why is it useful?" }).fill("Ten questions that get people talking, and how to follow up when the answer is short.");
  await advisor.getByRole("button", { name: "Add to the library" }).click();
  await expect(advisor.getByText("Added to the library.")).toBeVisible();
});

walk("favorites", async ({ as, step, sql }) => {
  await resource(sql, {
    id: FAVORITE,
    kind: "website",
    topic: "civics",
    title: "Your guide to local elections",
    description: "Who is on the ballot, when to vote, and how a result is counted, in plain words.",
    url: "https://elections.example.org/guide",
    checked: "0 months",
  });
  const page = await as("leader_demo");
  await step(1, () => openLibrary(page));
  await step(2, async () => {
    await page.getByRole("searchbox", { name: "Search titles, descriptions, and links" }).fill("local elections");
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText("1 resource with these filters")).toBeVisible();
  });
  const star = page.getByRole("button", { name: "Staff pick Your guide to local elections" });
  await step(3, () => star.click());
  await expect(page.getByText("It's a staff pick now.")).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/resources");
  const picks = maya.getByRole("region", { name: "Staff picks" });
  await expect(picks.getByRole("link", { name: "Your guide to local elections", exact: true })).toBeVisible();
  await expect(picks.getByRole("link", { name: "All staff picks" })).toBeVisible();
  await star.click();
  await expect(page.getByText("Removed from the staff picks.")).toBeVisible();
  await sql("DELETE FROM resources_items WHERE id = $1", [FAVORITE]);
});

walk("collection", async ({ as, step, shot, sql }) => {
  await sql("DELETE FROM resources_collections WHERE title = 'Get ready for your first debate'");
  const page = await as("leader_demo");
  await openLibrary(page);
  await step(1, async () => {
    await page.getByRole("link", { name: "Collections", exact: true }).click();
    await page.getByRole("link", { name: "New collection" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Title" }).fill("Get ready for your first debate");
    await page.getByRole("textbox", { name: "What it helps with" }).fill("From picking a side to answering the other one. Read them in order, one a day.");
    await page.getByRole("group", { name: "Picture" }).getByRole("radio", { name: "Megaphone" }).press("Space");
    await page.getByRole("group", { name: "Color" }).getByRole("radio").nth(5).press("Space");
    await page.getByRole("button", { name: "Create collection" }).click();
  });
  await expect(page.getByText("Collection created as a draft. Add resources, then publish it.")).toBeVisible();
  const order = page.getByRole("region", { name: "Reading order" });
  const candidates = page.getByRole("region", { name: "Add resources" });
  const publish = page.getByRole("button", { name: "Publish" });
  await step(3, async () => {
    for (const [word, title] of [["argument", "Argument: what it is and how to build one"], ["debating", "Debating: claims, refutations, and rebuttals"], ["anxiety", "Dealing with speech anxiety"]]) {
      await candidates.getByRole("searchbox").fill(word);
      await candidates.getByRole("button", { name: "Search" }).click();
      const add = candidates.getByRole("button", { name: `Add ${title}` });
      await expect(add).toBeVisible();
      if (word === "anxiety") {
        await shot(page, "collection", {
          focus: [page.getByRole("navigation", { name: "breadcrumb" }), order, candidates],
          marks: { 3: [add, "above"], 4: order.getByRole("button", { name: /^Move “Debating.* up$/ }), 5: [publish, "above"] },
        });
      }
      await add.click();
      await expect(order.getByRole("link", { name: title })).toBeVisible();
    }
  });
  const up = order.getByRole("button", { name: "Move “Dealing with speech anxiety” up" });
  await step(4, async () => {
    await up.click();
    await expect(order.getByRole("listitem").nth(1)).toContainText("Dealing with speech anxiety");
  });
  await step(5, () => publish.click());
  await expect(page.getByText("Published. Members can open it now.")).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/resources");
  const shelf = maya.getByRole("region", { name: "Collections" }).getByRole("listitem");
  await expect(shelf.last()).toContainText("Get ready for your first debate");
  // The arrows on the page of all collections move it forward.
  const overview = await as("leader_demo");
  await overview.goto("/admin/resources/collections");
  await overview.getByRole("button", { name: "Move “Get ready for your first debate” up" }).click();
  await expect(async () => {
    await maya.reload();
    await expect(shelf.last()).not.toContainText("Get ready for your first debate", { timeout: 1000 });
  }).toPass();
  await maya.getByRole("region", { name: "Collections" }).getByRole("link", { name: /Get ready for your first debate/ }).click();
  await expect(maya.getByRole("heading", { name: "Get ready for your first debate" })).toBeVisible();
  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText("Back to a draft. Members can't see it.")).toBeVisible();
  await sql("DELETE FROM resources_collections WHERE title = 'Get ready for your first debate'");
});

walk("links", async ({ as, step, shot, sql }) => {
  const links: Resource[] = [
    { id: WORKS, kind: "video", topic: "speaking", title: "Five openings that wake people up", description: "Short clips of five ways to begin a talk, each with a tip you can copy.", url: "https://talks.example.org/openings" },
    { id: MOVED, kind: "tool", topic: "civics", title: "How your city council works", description: "A short game: you are the council, and you have one evening for five decisions.", url: "https://city.example.org/council/find" },
    { id: GONE, kind: "article", topic: "media", title: "The photo that fooled everyone", description: "How one picture traveled around the world, and what gave it away.", url: "https://news.example.org/photo" },
  ];
  for (const link of links) await resource(sql, { ...link, checked: "8 months" });
  const page = await as("leader_demo");
  await openLibrary(page);
  await step(1, () => page.getByRole("link", { name: /^Links to check/ }).click());
  const row = (title: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });
  const website = row(links[0].title).getByRole("link", { name: /on talks\.example\.org/ });
  await step(2, async () => {
    await expect(website).toHaveAttribute("href", links[0].url);
    await expect(website).toHaveAttribute("target", "_blank");
  });
  const checked = page.getByRole("button", { name: `Mark as checked ${links[0].title}` });
  const edit = page.getByRole("link", { name: `Edit ${links[1].title}` });
  const archive = page.getByRole("button", { name: `Archive ${links[2].title}` });
  await shot(page, "links", { focus: links.map((link) => row(link.title)), pad: 16, height: 1000, marks: { 2: [website.getByText("talks.example.org"), "right"], 3: checked, 4: [edit, "above"], 5: [archive, "right"] } });
  await step(3, () => checked.click());
  await expect(page.getByText("Marked as checked this month.")).toBeVisible();
  await expect(row(links[0].title)).toHaveCount(0);
  await step(4, async () => {
    await edit.click();
    await pasteLink(page, "https://city.example.org/council/members");
    await page.getByRole("button", { name: "Save changes" }).click();
  });
  await expect(page.getByText("Saved. Another leader or the advisor will approve it.")).toBeVisible();
  await page.goto("/admin/resources?view=check");
  await step(5, async () => {
    await archive.click();
    await page.getByRole("alertdialog", { name: "Archive this resource?" }).getByRole("button", { name: "Archive" }).click();
  });
  await expect(page.getByText("Archived. Members can't see it anymore.")).toBeVisible();
  await page.getByRole("link", { name: /^Archived/ }).click();
  await page.getByRole("button", { name: `Restore ${links[2].title}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("It's in the library now.")).toBeVisible();
  // Members tell the advisor about a broken link, with the feedback form.
  const maya = await as("member_demo");
  await maya.goto(`/resources/${GONE}`);
  await expect(maya.getByRole("link", { name: "Tell us about a broken link" })).toHaveAttribute("href", /^\/feedback\/new\?/);
  await sql("DELETE FROM resources_items WHERE id = ANY($1)", [links.map((link) => link.id)]);
});
