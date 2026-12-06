import { randomInt } from "node:crypto";
import { expect, test, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { z } from "zod";

/*
 * M3 community journeys: meetings, forum, Q&A, blog, volunteer hours and the hub widgets, as member_demo,
 * leader_demo, alumni_demo, the advisor (admin) and a signed-out visitor.
 *
 * Runs only against a local site and a local civic_dev / civic_ci database. Traces are off because it types
 * passwords. Works with pre-moderation on or off: whatever waits for approval is approved by leader_demo.
 * It removes what it creates (the special meeting with its RSVPs and check-ins, the discussion and reply, the
 * question and answer, the blog post). Left behind on purpose: one approved 0.25-hour volunteer log for
 * member_demo per run (members can only delete entries that are still waiting for review), plus the XP, coins,
 * badges, notifications and audit entries earned along the way. Rate limits live in the database: between
 * local reruns, clear the `meetings:`, `forum:`, `qa:`, `blog:` and `volunteer:` rows of `rate_limits`.
 */
test.use({ trace: "off" });

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const CLUB_TIME_ZONE = "America/Los_Angeles";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const CHECK_IN_CODE = /^[2-9A-HJKMNP-Z]{6}$/;
const PREFIX = "Browser check";
/** Consonants only, so the run id never reads as a word to the profanity filter (and stays searchable). */
const RUN_LETTERS = "bdghjmnpqrvwxz";

function newRunId(): string {
  let value = Date.now() * 100 + randomInt(100);
  let id = "";
  do {
    id = RUN_LETTERS[value % RUN_LETTERS.length] + id;
    value = Math.floor(value / RUN_LETTERS.length);
  } while (value > 0);
  return id;
}

/** Today's club day (YYYY-MM-DD) and the minutes since midnight, in club time. */
function clubNow(): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: `${part("year")}-${part("month")}-${part("day")}`, minutes: Number(part("hour")) * 60 + Number(part("minute")) };
}

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lastSegment = (page: Page) => new URL(page.url()).pathname.split("/").at(-1);

async function signIn(page: Page, username: string, password: string | undefined) {
  if (!password) throw new Error(`A password for ${username} is required for M3 browser checks.`);
  await page.goto("/login?next=%2Fhub", { waitUntil: "load" });
  await page.getByLabel("Username", { exact: true }).fill(username);
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(passwordInput).toBeVisible();
  await passwordInput.fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/hub$/);
}

/** Keyboard selection (also proves the visually hidden radios and checkboxes are reachable). */
async function choose(input: Locator) {
  await input.focus();
  await input.press("Space");
  await expect(input).toBeChecked();
}

/** Keyboard activation for buttons in sticky bottom bars, which share their corner with toasts. */
async function activate(button: Locator) {
  await button.focus();
  await button.press("Enter");
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function captureLayouts(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: info.outputPath(`${name}-desktop.png`), fullPage: true, animations: "disabled", caret: "initial" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath(`${name}-mobile-dark.png`), fullPage: true, animations: "disabled", caret: "initial" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
}

/** A page other members can't open: the not-found heading, and the private text isn't in the HTML. */
async function expectUnavailable(page: Page, path: string, heading: string, privateText: string) {
  const response = await page.goto(path, { waitUntil: "load" });
  if (!response) throw new Error(`${path} did not return a response.`);
  // A streamed Next.js not-found response can keep HTTP 200.
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  expect(await response.text()).not.toContain(privateText);
}

/**
 * A deleted item is gone for its author too. (Only the heading is checked: the author's own notifications,
 * e.g. "New reply to …", may still quote the title.)
 */
async function expectDeleted(page: Page, path: string, heading: string) {
  await page.goto(path, { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
}

/** Confirms an alert dialog (ConfirmDialog / ConfirmAction) and waits for it to close. */
async function confirm(page: Page, title: string, button: string) {
  const dialog = page.getByRole("alertdialog", { name: title });
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** Opens a "More actions" menu inside `scope` and picks an item. */
async function menuAction(page: Page, scope: Locator, menu: string, item: string) {
  await scope.getByRole("button", { name: menu, exact: true }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

/** Closes check-in if it is open, then deletes the special meeting (its RSVPs and check-ins go with it). */
async function removeMeeting(admin: Page, date: string) {
  await admin.goto(`/admin/meetings/${date}`, { waitUntil: "load" });
  const remove = admin.getByRole("button", { name: "Delete special meeting", exact: true });
  await expect(remove).toBeVisible();
  const close = admin.getByRole("button", { name: "Close check-in", exact: true });
  if (await close.count()) {
    await close.click();
    await confirm(admin, "Close check-in now?", "Close check-in");
    await expect(admin.getByText("Check-in is closed", { exact: true })).toBeVisible();
  }
  await remove.click();
  await confirm(admin, "Delete this special meeting?", "Delete meeting");
  await expect(admin).toHaveURL(/\/admin\/meetings(?:\?deleted=1)?$/);
}

async function deleteForumReply(page: Page, threadId: string, replyId: string) {
  await page.goto(`/forum/t/${threadId}`, { waitUntil: "load" });
  const reply = page.locator(`#post-${replyId}`);
  await menuAction(page, reply, "More actions for this reply", "Delete reply");
  await confirm(page, "Delete your reply?", "Delete reply");
  await expect(reply).toHaveCount(0);
}

async function deleteForumThread(page: Page, threadId: string) {
  await page.goto(`/forum/t/${threadId}`, { waitUntil: "load" });
  await menuAction(page, page.locator("main article").first(), "More actions for this discussion", "Delete discussion");
  await confirm(page, "Delete this discussion?", "Delete discussion");
  await expect(page).toHaveURL(/\/forum\/c\/speech-practice$/);
}

async function deleteAnswer(page: Page, questionId: string, answerId: string) {
  await page.goto(`/qa/${questionId}`, { waitUntil: "load" });
  const answer = page.locator(`#answer-${answerId}`);
  await answer.getByRole("button", { name: "Delete", exact: true }).click();
  await confirm(page, "Delete your answer?", "Delete answer");
  await expect(answer).toHaveCount(0);
}

async function deleteQuestion(page: Page, questionId: string) {
  await page.goto(`/qa/${questionId}`, { waitUntil: "load" });
  // The question's own Delete sits in the page header, before any answer's.
  await page.getByRole("button", { name: "Delete", exact: true }).first().click();
  await confirm(page, "Delete your question?", "Delete question");
  await expect(page).toHaveURL(/\/qa$/);
}

async function unpublishPost(admin: Page, postId: string) {
  await admin.goto(`/admin/blog/${postId}`, { waitUntil: "load" });
  await admin.getByRole("button", { name: "Unpublish", exact: true }).click();
  const dialog = admin.getByRole("dialog", { name: "Unpublish this post?" });
  await dialog.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(admin.getByText("Sent back to the writer with a note.", { exact: true })).toBeVisible();
}

async function deletePost(page: Page, postId: string) {
  await page.goto(`/studio/blog/${postId}`, { waitUntil: "load" });
  await page.getByRole("button", { name: "Delete post", exact: true }).click();
  await confirm(page, "Delete this post?", "Delete post");
  await expect(page).toHaveURL(/\/studio\/blog$/);
}

async function deletePendingLog(page: Page, logId: string) {
  await page.goto("/volunteer/hours", { waitUntil: "load" });
  const entry = page.locator(`#log-${logId}`);
  await entry.getByRole("button", { name: /^Delete/ }).click();
  await confirm(page, "Delete this entry?", "Delete entry");
  await expect(entry).toHaveCount(0);
}

test.describe("M3 community journeys", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  let contexts: BrowserContext[] = [];
  let member: Page;
  let leader: Page;
  let alumni: Page;
  let admin: Page;
  let origin = "http://localhost:3000";
  let meetingDate: string | undefined;
  let threadId: string | undefined;
  let replyId: string | undefined;
  let questionId: string | undefined;
  let answerId: string | undefined;
  let postId: string | undefined;
  let postLive = false;
  let logId: string | undefined;

  const run = newRunId();
  const meetingTitle = `${PREFIX} ${run}: M3 rehearsal`;
  const threadTitle = `${PREFIX} ${run}: warm-ups before a speech`;
  const threadBody = "What warm-up helps you feel calm before a speech? I hum quietly, then take three slow breaths before I start.";
  const replyBody = "I stretch my shoulders and practice my first sentence out loud. It makes the opening feel familiar.";
  const questionTitle = `How can I pause well in a speech? (${PREFIX.toLowerCase()} ${run})`;
  const questionBody = "I rush when I get nervous. What helps you slow down and pause between your main points?";
  const answerBody = "Mark a pause in your notes after each main point, then breathe in for two counts before you go on.";
  const postTitle = `${PREFIX} ${run}: what a short speech taught me`;
  const postSummary = "A short reflection on practicing a speech with the club.";
  const postBody = [
    "Last week I gave a two-minute speech at our club meeting. I was nervous, so I practiced my opening line out loud three times and planned a pause after each main point.",
    "The pauses helped me slow down, and classmates said my ideas were easy to follow. Next time I want to add one short story to make the ending memorable.",
  ].join("\n\n");
  const reviewNote = "Lovely opening! Please add one sentence about what you would try next time.";
  const activity = `${PREFIX} ${run}: helped tidy a garden bed`;
  const reflection = "It felt good to see the garden look neat again.";

  test.beforeAll(async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const target = new URL(baseURL ?? origin);
    if (!LOCAL_HOSTS.includes(target.hostname)) throw new Error("M3 browser journeys only run against a local development/CI site.");
    const database = z.url().safeParse(process.env.DATABASE_URL);
    if (!database.success) throw new Error("A local DATABASE_URL is required for M3 browser checks.");
    const databaseUrl = new URL(database.data);
    if (!LOCAL_HOSTS.includes(databaseUrl.hostname) || !["/civic_dev", "/civic_ci"].includes(databaseUrl.pathname)) {
      throw new Error("M3 browser journeys require the local development or CI database.");
    }
    origin = target.origin;
    contexts = await Promise.all([1, 2, 3, 4].map(() =>
      browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" })));
    [member, leader, alumni, admin] = await Promise.all(contexts.map((context) => context.newPage()));
    await signIn(member, "member_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(leader, "leader_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(alumni, "alumni_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(admin, process.env.SEED_ADMIN_USERNAME ?? "admin", process.env.SEED_ADMIN_PASSWORD);
  });

  test.afterAll(async () => {
    test.setTimeout(180_000);
    const cleanups = [
      async () => {
        if (meetingDate) await removeMeeting(admin, meetingDate);
        meetingDate = undefined;
      },
      async () => {
        if (threadId && replyId) await deleteForumReply(alumni, threadId, replyId);
        replyId = undefined;
      },
      async () => {
        if (threadId) await deleteForumThread(member, threadId);
        threadId = undefined;
      },
      async () => {
        if (questionId && answerId) await deleteAnswer(alumni, questionId, answerId);
        answerId = undefined;
      },
      async () => {
        if (questionId) await deleteQuestion(member, questionId);
        questionId = undefined;
      },
      async () => {
        if (postId && postLive) await unpublishPost(admin, postId);
        postLive = false;
      },
      async () => {
        if (postId) await deletePost(member, postId);
        postId = undefined;
      },
      async () => {
        if (logId) await deletePendingLog(member, logId);
        logId = undefined;
      },
    ];
    const errors: unknown[] = [];
    try {
      for (const cleanup of cleanups) {
        try {
          await cleanup();
        } catch (error) {
          errors.push(error);
        }
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
    if (errors.length) throw new AggregateError(errors, "M3 browser fixture cleanup failed.");
  });

  test("meetings: staff run check-in for a special meeting and attendance stays private", async ({}, info) => {
    const now = clubNow();
    test.skip(now.minutes > 23 * 60 + 30, "Too close to midnight (club time) to hold a meeting today.");
    const date = now.day;
    const start = Math.max(0, Math.floor((now.minutes - 30) / 5) * 5);
    const end = Math.min(23 * 60 + 55, start + 180);
    const adminPath = `/admin/meetings/${date}`;

    // A meeting left behind by an interrupted run is removed first; any other meeting today means the day is taken.
    await admin.goto(adminPath, { waitUntil: "load" });
    const checkIn = admin.locator("#check-in");
    await expect(admin.getByRole("heading", { name: "No meeting that day", level: 1 }).or(checkIn)).toBeVisible();
    if (await checkIn.count()) {
      test.skip(!(await admin.getByText(new RegExp(`^${PREFIX} `)).count()), "Another meeting is already scheduled for today.");
      await removeMeeting(admin, date);
    }

    await admin.goto("/admin/meetings", { waitUntil: "load" });
    await admin.getByRole("button", { name: "Add a special meeting", exact: true }).click();
    const form = admin.getByRole("dialog", { name: "Add a special meeting" });
    await form.getByLabel("Title", { exact: true }).fill(meetingTitle);
    await form.getByLabel("Date", { exact: true }).fill(date);
    await form.getByLabel("Starts", { exact: true }).fill(clock(start));
    await form.getByLabel("Ends", { exact: true }).fill(clock(end));
    await form.getByLabel("Location", { exact: true }).fill("Library study room");
    await form.getByRole("checkbox", { name: "Send members an in-app notification about it" }).uncheck();
    await form.getByRole("button", { name: "Add meeting", exact: true }).click();
    await expect(admin).toHaveURL(new RegExp(`${adminPath}$`));
    meetingDate = date;
    await expect(admin.getByText(new RegExp(`^${escapeRegExp(meetingTitle)} · `))).toBeVisible();

    await choose(checkIn.getByRole("radiogroup", { name: "Keep it open for" }).getByRole("radio", { name: "15 min", exact: true }));
    await checkIn.getByRole("button", { name: "Open check-in", exact: true }).click();
    const codeText = checkIn.getByText(CHECK_IN_CODE);
    await expect(codeText).toBeVisible();
    const code = (await codeText.innerText()).trim();
    expect(code).toMatch(CHECK_IN_CODE);

    await member.goto(`/meetings/${date}`, { waitUntil: "load" });
    const going = member.getByRole("group", { name: "Will you be there?" }).getByRole("button", { name: "Going", exact: true });
    await expect(going).toHaveAttribute("aria-pressed", "false");
    await going.click();
    await expect(going).toHaveAttribute("aria-pressed", "true");
    // The buttons update optimistically; wait for the server before navigating away (that would cancel the save).
    await expect(going).not.toHaveAttribute("aria-busy", "true");
    await expect(member.getByText(/^You're going!/)).toBeVisible();

    await member.goto("/meetings/check-in", { waitUntil: "load" });
    await expect(member.getByText(meetingTitle, { exact: true })).toBeVisible();
    const codeInput = member.getByLabel("Check-in code", { exact: true });
    const submit = member.getByRole("button", { name: "Check in", exact: true });
    await codeInput.fill(code === "ZZZZZZ" ? "YYYYYY" : "ZZZZZZ");
    await submit.click();
    await expect(member.getByText("That code doesn't match an open check-in. Check the code on the screen and try again.", { exact: true })).toBeVisible();
    await codeInput.fill(code);
    await submit.click();
    await expect(member.getByRole("heading", { name: "You're checked in!", exact: true })).toBeVisible();
    await expect(member.getByText(new RegExp(`^${escapeRegExp(meetingTitle)} · `))).toBeVisible();

    await member.goto("/hub", { waitUntil: "load" });
    await expect(member.getByText("You're checked in — thanks for coming!", { exact: true })).toBeVisible();
    await expect(member.getByRole("region", { name: "Your attendance", exact: true })).toBeVisible();

    await admin.reload({ waitUntil: "load" });
    const present = admin.locator("#attendance").getByRole("listitem").filter({ hasText: "@member_demo" });
    await expect(present.getByText(/^Checked in with the code · /)).toBeVisible();
    await expect(present.getByRole("button", { name: /^Mark absent: / })).toBeVisible();

    const csv = await admin.request.get(`${adminPath}/attendance.csv`);
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const rows = await csv.text();
    expect(rows).toContain("Display name,Username,Role,RSVP,Attended,Method");
    expect(rows).toMatch(/,member_demo,[^,\n]+,Going,Yes,Code,/);
    expect(rows).not.toContain("@");
    expect((await alumni.request.get(`${adminPath}/attendance.csv`)).status()).toBe(403);

    await alumni.goto("/admin/meetings", { waitUntil: "load" });
    await expect(alumni).toHaveURL(/\/hub(?:\?denied=1)?$/);
    await expect(alumni.getByText("You don't have access to that page", { exact: true })).toBeVisible();
    await expect(alumni.getByText("It's only for club leaders or the advisor — here's your hub instead.", { exact: true })).toBeVisible();

    await member.goto("/meetings", { waitUntil: "load" });
    await expect(member.getByText(meetingTitle).first()).toBeVisible();
    await captureLayouts(member, info, "meetings");
    await captureLayouts(admin, info, "meeting-admin");

    await admin.getByRole("button", { name: "Close check-in", exact: true }).click();
    await confirm(admin, "Close check-in now?", "Close check-in");
    await expect(checkIn.getByText("Check-in is closed", { exact: true })).toBeVisible();
    await admin.getByRole("button", { name: "Delete special meeting", exact: true }).click();
    await confirm(admin, "Delete this special meeting?", "Delete meeting");
    await expect(admin).toHaveURL(/\/admin\/meetings(?:\?deleted=1)?$/);
    meetingDate = undefined;
    await member.goto(`/meetings/${date}`, { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: "No meeting that day", level: 1 })).toBeVisible();
  });

  test("forum: a moderated discussion gets a reply, a reaction, a pin and a lock", async ({}, info) => {
    await member.goto("/forum/new?category=speech-practice", { waitUntil: "load" });
    await expect(member.getByRole("radio", { name: /^Speech Practice/ })).toBeChecked();
    await member.getByRole("textbox", { name: "Title", exact: true }).fill(threadTitle);
    await member.getByRole("textbox", { name: "Your post", exact: true }).fill(threadBody);
    await member.getByRole("button", { name: "Post discussion", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/forum/t/${UUID}$`));
    threadId = lastSegment(member);
    const threadPath = `/forum/t/${threadId}`;
    await expect(member.getByRole("heading", { name: threadTitle, level: 1 })).toBeVisible();

    const awaiting = member.getByText("Awaiting approval", { exact: true });
    const reactions = member.getByRole("group", { name: "React to this discussion" });
    await expect(awaiting.or(reactions)).toBeVisible();
    if (await awaiting.count()) {
      await expectUnavailable(alumni, threadPath, "This discussion isn't available", threadTitle);
      await leader.goto(threadPath, { waitUntil: "load" });
      await menuAction(leader, leader.locator("main article").first(), "More actions for this discussion", "Approve");
      await expect(leader.getByText("Awaiting approval", { exact: true })).toHaveCount(0);
    }

    await alumni.goto(threadPath, { waitUntil: "load" });
    await expect(alumni.getByRole("heading", { name: threadTitle, level: 1 })).toBeVisible();
    await alumni.getByRole("textbox", { name: "Your reply", exact: true }).fill(replyBody);
    await alumni.getByRole("button", { name: "Post reply", exact: true }).click();
    await expect(alumni).toHaveURL(new RegExp(`\\?post=${UUID}#post-${UUID}$`));
    replyId = new URL(alumni.url()).searchParams.get("post") ?? undefined;
    const reply = alumni.locator(`#post-${replyId}`);
    await expect(reply).toContainText(replyBody);
    if (await reply.getByText("Awaiting approval", { exact: true }).count()) {
      await leader.goto(threadPath, { waitUntil: "load" });
      const pending = leader.locator(`#post-${replyId}`);
      await menuAction(leader, pending, "More actions for this reply", "Approve");
      await expect(pending.getByText("Awaiting approval", { exact: true })).toHaveCount(0);
    }

    await member.goto(threadPath, { waitUntil: "load" });
    await expect(member.getByText(replyBody, { exact: true })).toBeVisible();
    const thumbsUp = reactions.getByRole("button", { name: /^Thumbs up, \d+ reactions?$/ });
    await expect(thumbsUp).toHaveAttribute("aria-pressed", "false");
    await thumbsUp.click();
    await expect(thumbsUp).toHaveAttribute("aria-pressed", "true");
    // Optimistic until the server answers; the live region speaks only after the save (a reload would cancel it).
    await expect(reactions.getByRole("status")).toHaveText("You reacted with Thumbs up. 1 reaction.");
    await expect(thumbsUp).toHaveAccessibleName("Thumbs up, 1 reaction");
    await member.reload({ waitUntil: "load" });
    await expect(thumbsUp).toHaveAttribute("aria-pressed", "true");

    await leader.goto(threadPath, { waitUntil: "load" });
    const opening = leader.locator("main article").first();
    await menuAction(leader, opening, "More actions for this discussion", "Pin to top");
    await expect(opening.getByText("Pinned", { exact: true })).toBeVisible();
    await menuAction(leader, opening, "More actions for this discussion", "Lock replies");
    await expect(opening.getByText("Locked", { exact: true })).toBeVisible();

    await member.reload({ waitUntil: "load" });
    await expect(member.getByText("This discussion is locked, so it can't take new replies.", { exact: true })).toBeVisible();
    await expect(member.getByRole("textbox", { name: "Your reply" })).toHaveCount(0);
    await expect(member.locator("main article").first().getByText("Pinned", { exact: true })).toBeVisible();
    await captureLayouts(member, info, "forum-thread");

    await member.goto(`/forum/search?q=${encodeURIComponent(run)}`, { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: /^Results for/ })).toBeVisible();
    await expect(member.getByRole("list", { name: `Search results for ${run}` }).getByRole("link", { name: threadTitle, exact: true })).toBeVisible();

    await member.goto("/forum", { waitUntil: "load" });
    await expect(member.getByRole("link", { name: threadTitle, exact: true }).first()).toBeVisible();
    await captureLayouts(member, info, "forum");

    await deleteForumReply(alumni, threadId!, replyId!);
    replyId = undefined;
    await deleteForumThread(member, threadId!);
    threadId = undefined;
    await expectDeleted(member, threadPath, "This discussion isn't available");
  });

  test("Q&A: an answer is marked helpful and accepted by the asker", async ({}, info) => {
    await member.goto("/qa/ask", { waitUntil: "load" });
    const form = member.locator("main form").filter({ has: member.getByRole("button", { name: "Post question" }) });
    await form.getByRole("textbox", { name: "Your question", exact: true }).fill(questionTitle);
    await form.getByRole("textbox", { name: "Details (optional)", exact: true }).fill(questionBody);
    await choose(form.getByRole("checkbox", { name: "Speaking", exact: true }));
    await form.getByRole("button", { name: "Post question", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/qa/${UUID}$`));
    questionId = lastSegment(member);
    const questionPath = `/qa/${questionId}`;
    await expect(member.getByRole("heading", { name: questionTitle, level: 1 })).toBeVisible();

    const waiting = member.getByText("Answers open once a moderator approves this question.", { exact: true });
    const open = member.getByRole("heading", { name: "Add an answer", exact: true });
    await expect(waiting.or(open)).toBeVisible();
    if (await waiting.count()) {
      await expect(member.getByText("Awaiting approval", { exact: true }).first()).toBeVisible();
      await expectUnavailable(alumni, questionPath, "This question isn't available", questionTitle);
      await leader.goto(questionPath, { waitUntil: "load" });
      const details = leader.getByRole("article", { name: "Question details" });
      await details.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(details.getByRole("button", { name: "Hide", exact: true })).toBeVisible();
    }

    // The newest unanswered question from a classmate tops alumni_demo's hub widget.
    await alumni.goto("/hub", { waitUntil: "load" });
    const help = alumni.getByRole("region", { name: "Questions you could help with", exact: true });
    await help.getByRole("link", { name: new RegExp(escapeRegExp(questionTitle)) }).click();
    await expect(alumni).toHaveURL(new RegExp(`${questionPath}#answer-form$`));
    await alumni.getByRole("textbox", { name: "Your answer", exact: true }).fill(answerBody);
    await alumni.getByRole("button", { name: "Post answer", exact: true }).click();
    const posted = alumni.locator("article[id^='answer-']").filter({ hasText: answerBody });
    await expect(posted).toBeVisible();
    answerId = (await posted.getAttribute("id"))?.replace(/^answer-/, "");
    if (await posted.getByText("Awaiting approval", { exact: true }).count()) {
      await leader.goto(questionPath, { waitUntil: "load" });
      const pending = leader.locator(`#answer-${answerId}`);
      await pending.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(pending.getByRole("button", { name: "Hide", exact: true })).toBeVisible();
    }

    await member.goto(questionPath, { waitUntil: "load" });
    const answer = member.locator(`#answer-${answerId}`);
    await expect(answer).toContainText(answerBody);
    const helpful = answer.getByRole("button", { name: "Helpful", exact: true });
    await expect(helpful).toHaveAttribute("aria-pressed", "false");
    await helpful.click();
    await expect(helpful).toHaveAttribute("aria-pressed", "true");
    await answer.getByRole("button", { name: "Accept answer", exact: true }).click();
    await expect(answer.getByText("Accepted answer", { exact: true })).toBeVisible();
    await member.reload({ waitUntil: "load" });
    await expect(helpful).toHaveAttribute("aria-pressed", "true");
    await expect(answer.getByRole("button", { name: "Unaccept", exact: true })).toBeVisible();
    await expect(member.getByText("· one accepted", { exact: true })).toBeVisible();
    await captureLayouts(member, info, "qa-question");

    await member.goto("/qa", { waitUntil: "load" });
    await expect(member.getByRole("link", { name: questionTitle, exact: true })).toBeVisible();
    await member.getByRole("navigation", { name: "Show questions" }).getByRole("link", { name: /^Answered/ }).click();
    await expect(member).toHaveURL(/\/qa\?filter=answered$/);
    await expect(member.getByRole("link", { name: questionTitle, exact: true })).toBeVisible();

    await deleteAnswer(alumni, questionId!, answerId!);
    answerId = undefined;
    await deleteQuestion(member, questionId!);
    questionId = undefined;
    await expectDeleted(member, questionPath, "This question isn't available");
  });

  // Regression: the count chips' `.sr-only` labels once escaped the unpositioned `overflow-x-auto` nav (438px at 390px).
  test("Q&A: the question list fits a phone screen", async ({}, info) => {
    await member.goto("/qa", { waitUntil: "load" });
    await expect(member.getByRole("navigation", { name: "Show questions" })).toBeVisible();
    await captureLayouts(member, info, "qa");
  });

  test("blog: a post is reviewed, published under the display name only, then taken down", async ({ browser }, info) => {
    await member.goto("/hub/settings", { waitUntil: "load" });
    const writer = (await member.getByLabel("Display name", { exact: true }).inputValue()).trim();
    expect(writer).not.toBe("");

    await member.goto("/studio/blog", { waitUntil: "load" });
    await member.getByRole("link", { name: "New post", exact: true }).first().click();
    await expect(member).toHaveURL(/\/studio\/blog\/new$/);
    await member.getByRole("textbox", { name: "Title", exact: true }).fill(postTitle);
    await member.getByRole("textbox", { name: "Summary (optional)", exact: true }).fill(postSummary);
    await member.getByRole("textbox", { name: "Your post", exact: true }).fill(postBody);
    await activate(member.getByRole("button", { name: "Save draft", exact: true }));
    await expect(member).toHaveURL(new RegExp(`/studio/blog/${UUID}(?:\\?saved=1)?$`));
    postId = lastSegment(member);
    await expect(member.getByText("All changes saved", { exact: true })).toBeVisible();
    await activate(member.getByRole("button", { name: "Submit for review", exact: true }));
    await confirm(member, "Send it to the reviewers?", "Send for review");
    await expect(member.getByText("Waiting for review", { exact: true })).toBeVisible();
    await member.goto("/studio/blog", { waitUntil: "load" });
    await expect(member.getByRole("list", { name: "Waiting for review" }).getByText(postTitle, { exact: true })).toBeVisible();
    await captureLayouts(member, info, "blog-studio");

    await leader.goto("/admin/blog", { waitUntil: "load" });
    await leader.getByRole("link", { name: postTitle, exact: true }).click();
    await expect(leader).toHaveURL(new RegExp(`/admin/blog/${postId}$`));
    await leader.getByRole("button", { name: "Request changes", exact: true }).click();
    const changes = leader.getByRole("dialog", { name: "Ask for changes" });
    await changes.getByLabel("Your note to the writer", { exact: true }).fill(reviewNote);
    await changes.getByRole("button", { name: "Send note", exact: true }).click();
    await expect(changes).toBeHidden();
    await expect(leader.getByText("Sent back to the writer with a note.", { exact: true })).toBeVisible();

    await member.goto(`/studio/blog/${postId}`, { waitUntil: "load" });
    await expect(member.getByText("A reviewer asked for changes", { exact: true })).toBeVisible();
    await expect(member.getByText(reviewNote)).toBeVisible();
    await activate(member.getByRole("button", { name: "Resubmit for review", exact: true }));
    await confirm(member, "Send it to the reviewers?", "Send for review");
    await expect(member.getByText("Waiting for review", { exact: true })).toBeVisible();

    await admin.goto(`/admin/blog/${postId}`, { waitUntil: "load" });
    await admin.getByRole("button", { name: "Publish", exact: true }).click();
    const publish = admin.getByRole("dialog", { name: "Publish this post?" });
    await publish.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(publish).toBeHidden();
    postLive = true;
    const live = admin.getByRole("link", { name: /^View on the blog/ });
    await expect(live).toBeVisible();
    const slug = (await live.getAttribute("href"))?.replace(/^\/blog\//, "");
    if (!slug) throw new Error("The published post has no public link.");

    const visitorContext = await browser.newContext({
      baseURL: origin,
      viewport: { width: 1280, height: 900 },
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    try {
      const visitor = await visitorContext.newPage();
      const list = await visitor.goto("/blog", { waitUntil: "load" });
      await expect(visitor.getByRole("link", { name: postTitle, exact: true }).first()).toBeVisible();
      expect(await list?.text()).not.toContain("member_demo");
      await captureLayouts(visitor, info, "blog-public");

      const article = await visitor.goto(`/blog/${slug}`, { waitUntil: "load" });
      expect(article?.status()).toBe(200);
      await expect(visitor.getByRole("heading", { name: postTitle, level: 1 })).toBeVisible();
      await expect(visitor.getByText(`By ${writer}`, { exact: true })).toBeVisible();
      await expect(visitor.locator("body")).not.toContainText("member_demo");
      expect(await article?.text()).not.toContain("member_demo");

      const feed = await visitor.request.get("/blog/feed.xml");
      expect(feed.status()).toBe(200);
      expect(feed.headers()["content-type"]).toContain("application/rss+xml");
      const xml = await feed.text();
      expect(xml).toContain(postTitle);
      expect(xml).toContain(writer);
      expect(xml).not.toContain("member_demo");

      await unpublishPost(admin, postId!);
      postLive = false;
      expect((await visitor.request.get(`/blog/${slug}`)).status()).toBe(404);
      expect(await (await visitor.request.get("/blog/feed.xml")).text()).not.toContain(postTitle);
    } finally {
      await visitorContext.close();
    }

    await deletePost(member, postId!);
    postId = undefined;
    await expect(member.getByText(postTitle)).toHaveCount(0);
  });

  test("volunteer: a member logs hours from a listing and the advisor approves them", async ({}, info) => {
    await member.goto("/volunteer", { waitUntil: "load" });
    await member.getByRole("navigation", { name: "Filter by category" }).getByRole("link", { name: /^Environment/ }).click();
    await expect(member).toHaveURL(/\/volunteer\?category=environment$/);
    await member.getByRole("navigation", { name: "Filter by your age" }).getByRole("link", { name: "14", exact: true }).click();
    await expect(member).toHaveURL(/\/volunteer\?category=environment&age=14$/);
    await expect(member.getByText(/ open at age 14 in Environment/)).toBeVisible();
    await captureLayouts(member, info, "volunteer");

    const listing = member.locator("#opportunities article").first().getByRole("heading").getByRole("link");
    const listingTitle = (await listing.innerText()).trim();
    await listing.click();
    await expect(member).toHaveURL(/\/volunteer\/[a-z0-9-]+$/);
    const listingId = lastSegment(member)!;
    await expect(member.getByRole("heading", { name: listingTitle, level: 1 })).toBeVisible();
    await member.getByRole("link", { name: "Log hours here", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/volunteer/hours\\?opportunity=${escapeRegExp(listingId)}#log-hours$`));

    const form = member.locator("#log-hours");
    await expect(form.getByLabel("Where did you serve?", { exact: true })).toHaveValue(listingId);
    await form.getByLabel("What did you do?", { exact: true }).fill(activity);
    await form.getByLabel("Date", { exact: true }).fill(clubNow().day);
    await form.getByLabel("Hours", { exact: true }).fill("0.25");
    await form.getByLabel("Reflection (optional)", { exact: true }).fill(reflection);
    await form.getByRole("button", { name: "Log hours", exact: true }).click();
    await expect(form.getByText("Logged 0.25 hours! The club advisor will review your entry soon.", { exact: true })).toBeVisible();
    const entry = member.locator("#entries li").filter({ hasText: activity });
    await expect(entry.getByText("Waiting for review", { exact: true })).toBeVisible();
    logId = (await entry.getAttribute("id"))?.replace(/^log-/, "");

    // The queue is oldest first, so the newest entry is on its last page.
    await admin.goto("/admin/volunteer?page=999999", { waitUntil: "load" });
    const review = admin.getByRole("article").filter({ hasText: activity });
    await review.getByRole("button", { name: "Approve", exact: true }).click();
    const approve = admin.getByRole("dialog", { name: "Approve these hours?" });
    await expect(approve).toContainText(/They earn \d+ XP/);
    await approve.getByRole("button", { name: "Approve hours", exact: true }).click();
    await expect(approve).toBeHidden();
    await expect(admin.getByText(/^Approved 0\.25 hours \(\+\d+ XP\)\. The member was notified\.$/)).toBeVisible();
    // Approved hours stay on the member's record: members can only delete entries still waiting for review.
    const approvedId = logId;
    logId = undefined;

    await member.goto(`/volunteer/hours?log=${approvedId}`, { waitUntil: "load" });
    await expect(member.getByText(/^Approved: 0\.25 hours with .+!$/)).toBeVisible();
    const approved = member.locator(`#log-${approvedId}`);
    await expect(approved.getByText("Approved", { exact: true })).toBeVisible();
    await expect(approved.getByText(/^\+\d+ XP/)).toBeVisible();
    await expect(approved.getByRole("button", { name: /^Delete/ })).toHaveCount(0);
    // The notification link above scrolls to and focuses the entry; capture the page as it first opens.
    await member.goto("/volunteer/hours", { waitUntil: "load" });
    await expect(approved.getByText("Approved", { exact: true })).toBeVisible();
    await captureLayouts(member, info, "volunteer-hours");

    await member.goto("/volunteer/summary", { waitUntil: "load" });
    await expect(member.getByText("Total approved service", { exact: true })).toBeVisible();
    await expect(member.getByText(activity, { exact: true })).toBeVisible();

    await leader.goto("/admin/volunteer", { waitUntil: "load" });
    await expect(leader.getByRole("heading", { name: "This page is for the club advisor", exact: true })).toBeVisible();
    await expect(leader.getByText(activity)).toHaveCount(0);
  });

  test("hub: the member dashboard shows the community widgets on desktop and phone", async ({}, info) => {
    const errors: string[] = [];
    const onError = (error: Error) => errors.push(error.message);
    member.on("pageerror", onError);
    try {
      await member.goto("/hub", { waitUntil: "load" });
      for (const name of ["Next club meeting", "Recent discussions", "Your service hours"]) {
        await expect(member.getByRole("region", { name, exact: true })).toBeVisible();
      }
      await expect(member.getByRole("heading", { name: "Hmm, that didn't work" })).toHaveCount(0);
      await expect(member.getByRole("region", { name: "Recent discussions", exact: true }).getByRole("link").first()).toBeVisible();
      await expect(member.getByRole("region", { name: "Your service hours", exact: true }).getByText(/approved hours?$/)).toBeVisible();
      await expect(
        member.getByRole("region", { name: "Your drafts", exact: true }).or(member.getByRole("region", { name: "Fresh from the blog", exact: true })),
      ).toBeVisible();
      await captureLayouts(member, info, "hub");
    } finally {
      member.off("pageerror", onError);
    }
    expect(errors).toEqual([]);
  });
});
