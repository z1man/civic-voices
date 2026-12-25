import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { z } from "zod";

test.use({ trace: "off" });

const roomSchema = z.object({
  id: z.string(),
  state: z.enum(["lobby", "question", "reveal", "finished", "cancelled"]),
  role: z.enum(["host", "player", "projector"]),
  pin: z.string().nullable().optional(),
  questionIndex: z.number(),
  participantCount: z.number(),
  question: z.object({ id: z.string(), prompt: z.string() }).passthrough().nullable(),
  reveal: z.object({
    answer: z.union([z.string(), z.boolean(), z.array(z.string())]),
    explanation: z.string(),
  }).nullable(),
  own: z.object({
    answeredCount: z.number(),
    correctCount: z.number(),
    score: z.number(),
    currentAnswer: z.object({
      correct: z.boolean().nullable(),
      points: z.number().nullable(),
    }).passthrough().nullable(),
    reward: z.object({ xp: z.number(), coins: z.number(), badgeAwarded: z.boolean() }).nullable(),
  }).optional(),
}).passthrough();

async function signIn(page: Page, username: string) {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password) throw new Error("SEED_DEMO_PASSWORD is required for M2 browser checks.");
  await page.goto("/login?next=%2Fhub", { waitUntil: "load" });
  await page.getByLabel("Username", { exact: true }).fill(username);
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(passwordInput).toBeVisible();
  await passwordInput.fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/hub$/);
}

async function room(page: Page, id: string) {
  const response = await page.request.get(`/api/live/${id}`);
  expect(response.status()).toBe(200);
  const data: unknown = await response.json();
  return roomSchema.parse(data);
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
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

async function expectPrivatePageUnavailable(page: Page, path: string, heading: string, privateText: string) {
  const response = await page.goto(path, { waitUntil: "load" });
  if (!response) throw new Error("The private page did not return a response.");
  // A streamed Next.js not-found response can retain HTTP 200.
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
  expect(await response.text()).not.toContain(privateText);
}

const prompts = [
  "Which message is easiest to follow?",
  "What can support a clear point?",
  "Reading a speech as fast as possible always helps.",
  "What do we call a brief introduction to an idea?",
];

async function fillQuestion(article: Locator, index: number) {
  const types = ["single", "multi", "truefalse", "short"];
  await article.getByLabel("Question type", { exact: true }).selectOption(types[index]);
  await article.getByLabel("Question", { exact: true }).fill(prompts[index]);
  await article.getByLabel("Explain the answer", { exact: true }).fill("A clear point and thoughtful support help the audience follow your idea.");
  if (index === 0 || index === 1) {
    await article.getByLabel("Choice 1 text", { exact: true }).fill(index === 0 ? "A clear point" : "A reason");
    await article.getByLabel("Choice 2 text", { exact: true }).fill(index === 0 ? "Unrelated details" : "An example");
    if (index === 1) await article.getByRole("checkbox", { name: "Choice 2 is a correct answer", exact: true }).check();
  } else if (index === 2) {
    await article.getByLabel("Correct answer", { exact: true }).selectOption("false");
  } else {
    await article.getByLabel("Expected answer", { exact: true }).fill("elevator pitch");
    await article.getByLabel("Other accepted answers", { exact: true }).fill("elevator speech");
  }
}

async function chooseAnswer(page: Page, index: number, live = false) {
  await expect(page.getByText(prompts[index], { exact: true }).first()).toBeVisible();
  if (index === 0) {
    const choice = page.getByRole("radio", { name: /A clear point/ });
    await choice.focus();
    await choice.press("Space");
    await expect(choice).toBeChecked();
  } else if (index === 1) {
    await page.getByRole("checkbox", { name: /A reason/ }).check();
    await page.getByRole("checkbox", { name: /An example/ }).check();
  } else if (index === 2) {
    await page.getByRole("radio", { name: live ? /False/ : "False", exact: !live }).click();
  } else {
    await page.getByLabel(live ? "Your short answer" : "Your answer", { exact: true }).fill("Elevator speech");
  }
  await page.getByRole("button", { name: live ? "Lock in answer" : "Check my answer", exact: true }).click();
}

test.describe("M2 learning journeys", () => {
  test.describe.configure({ mode: "serial" });
  let contexts: BrowserContext[] = [];
  let member: Page;
  let leader: Page;
  let outsider: Page;
  let courseId: string | undefined;
  let quizId: string | undefined;
  let speechId: string | undefined;
  let liveId: string | undefined;
  const slug = `browser-check-${randomUUID().slice(0, 8)}`;
  const quizTitle = "Browser check: clear thinking";
  const speechTitle = "Browser check: a clear opening";
  const courseSlug = `${slug}-course`;
  const courseTitle = "Browser check: one clear idea";

  test.beforeAll(async ({ browser, baseURL }) => {
    const target = new URL(baseURL ?? "http://localhost:3000");
    if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) {
      throw new Error("M2 browser journeys only run against a local development/CI site.");
    }
    const database = z.url().safeParse(process.env.DATABASE_URL);
    if (!database.success) throw new Error("A local DATABASE_URL is required for M2 browser checks.");
    const databaseUrl = new URL(database.data);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname)
      || !["/civic_dev", "/civic_ci"].includes(databaseUrl.pathname)) {
      throw new Error("M2 browser journeys require the local development or CI database.");
    }
    contexts = await Promise.all(["member_demo", "leader_demo", "alumni_demo"].map(() =>
      browser.newContext({ baseURL: target.origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" })));
    [member, leader, outsider] = await Promise.all(contexts.map((context) => context.newPage()));
    await signIn(member, "member_demo");
    await signIn(leader, "leader_demo");
    await signIn(outsider, "alumni_demo");
  });

  test.afterAll(async () => {
    const cleanups = [async () => {
      if (liveId && leader) {
        const current = await room(leader, liveId);
        if (current.state !== "finished" && current.state !== "cancelled") {
          await leader.goto(`/live/${liveId}`);
          await leader.getByRole("button", { name: "Close room", exact: true }).click();
          await leader.getByRole("button", { name: "Close room", exact: true }).last().click();
          await expect.poll(async () => (await room(leader, current.id)).state).toBe("cancelled");
        }
      }
    }, async () => {
      if (speechId && member) {
        await member.goto(`/speech/log/${speechId}`);
        await member.getByRole("button", { name: "Delete speech", exact: true }).click();
        await expect(member.getByRole("heading", { name: "Delete this speech?", exact: true })).toBeVisible();
        await member.getByRole("button", { name: "Delete speech", exact: true }).last().click();
        await expect(member).toHaveURL(/\/speech\/log$/);
      }
    }, async () => {
      if (courseId && leader) {
        await leader.goto(`/admin/courses/${courseId}`);
        const publish = leader.getByRole("button", { name: "Publish course", exact: true });
        const unpublish = leader.getByRole("button", { name: "Move course to draft", exact: true });
        await expect(publish.or(unpublish)).toBeVisible();
        if (await unpublish.count()) {
          await unpublish.click();
          await expect(publish).toBeVisible();
        }
      }
    }, async () => {
      if (quizId && leader) {
        await leader.goto(`/admin/quizzes/${quizId}`);
        await leader.getByRole("checkbox", { name: /Make this quiz available/ }).uncheck();
        await leader.getByRole("button", { name: "Save quiz", exact: true }).click();
        await expect(leader.getByText("Draft saved.", { exact: true })).toBeVisible();
      }
    }];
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
    if (errors.length) throw new AggregateError(errors, "M2 browser fixture cleanup failed.");
  });

  test("staff publish a course and lesson completion remains saved on revisit", async ({}, info) => {
    await leader.goto("/admin/courses/new", { waitUntil: "load" });
    await leader.getByLabel("Course title", { exact: true }).fill(courseTitle);
    await leader.getByLabel("Course address", { exact: true }).fill(courseSlug);
    await leader.getByLabel("Short summary", { exact: true }).fill("Practice a clear point, a useful example, and a thoughtful close.");
    await leader.locator('textarea[name="description"]').fill("Build a short message around one idea. Practice using a clear opening and a simple example.");
    await leader.getByRole("button", { name: "Create course draft", exact: true }).click();
    const editorLink = leader.getByRole("link", { name: "Open your course editor", exact: true });
    await expect(editorLink).toBeVisible();
    courseId = (await editorLink.getAttribute("href"))?.split("/").at(-1);
    if (!courseId) throw new Error("The new course editor link has no course ID.");
    await editorLink.click();
    await leader.getByRole("link", { name: "Add lesson", exact: true }).click();
    await leader.getByLabel("Lesson title", { exact: true }).fill("One idea at a time");
    await leader.getByLabel("Lesson address", { exact: true }).fill("one-idea");
    await leader.getByLabel("One-sentence summary", { exact: true }).fill("Make a short message easier to follow.");
    await leader.locator('textarea[name="body"]').fill("## One idea at a time\n\nBegin with a clear question. Share one main idea, support it with a simple example, and finish with a useful takeaway.\n\n## Try it\n\nExplain a favorite hobby in three sentences.");
    const checks = [
      ["What should guide a short message?", "One main idea", "Many unrelated ideas", "A long list of details"],
      ["What is a useful way to begin?", "A clear question", "An unrelated list", "A rushed explanation"],
      ["What can make an idea clearer?", "A simple example", "An unexplained word", "A sudden change of subject"],
    ];
    for (const [index, [prompt, ...choices]] of checks.entries()) {
      await leader.getByLabel(`Question ${index + 1}`, { exact: true }).fill(prompt);
      for (const [choiceIndex, choice] of choices.entries()) {
        await leader.getByLabel(`Question ${index + 1}, choice ${choiceIndex + 1}`, { exact: true }).fill(choice);
      }
      await leader.getByRole("radio", { name: `Question ${index + 1}: choice 1 is correct`, exact: true }).check();
      await leader.getByLabel(`Explanation ${index + 1}`, { exact: true }).fill("A clear point, a thoughtful opening, and a useful example help listeners follow a message.");
    }
    await leader.getByRole("button", { name: "Create lesson draft", exact: true }).click();
    await leader.getByRole("link", { name: "Review & publish your lesson", exact: true }).click();
    await leader.getByRole("button", { name: "Publish lesson", exact: true }).click();
    await expect(leader.getByRole("button", { name: "Move lesson to draft", exact: true })).toBeVisible();
    await expectPrivatePageUnavailable(member, `/learn/${courseSlug}`, "This chapter isn\u2019t available", courseTitle);
    await leader.goto(`/admin/courses/${courseId}`, { waitUntil: "load" });
    await leader.getByRole("button", { name: "Publish course", exact: true }).click();
    await expect(leader.getByRole("button", { name: "Move course to draft", exact: true })).toBeVisible();

    await member.goto(`/learn/${courseSlug}/one-idea`, { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: "Check your understanding", exact: true })).toBeVisible();
    const names = await member.locator('input[type="radio"][name^="answer:"]').evaluateAll((inputs) =>
      [...new Set(inputs.map((input) => input.getAttribute("name")).filter((name): name is string => !!name))]);
    expect(names).toHaveLength(3);
    for (const name of names) await member.locator(`input[type="radio"][name="${name}"]`).first().check();
    await member.getByRole("button", { name: "Complete lesson & see feedback", exact: true }).click();
    const completed = member.getByRole("heading", { name: "Lesson complete. Nicely done.", exact: true });
    await expect(completed).toBeVisible();
    await expect(member.getByText(/You matched 3 of 3 answers on your first try/)).toBeVisible();
    await member.reload({ waitUntil: "load" });
    await expect(completed).toBeVisible();
    await expect(member.getByRole("button", { name: "Complete lesson & see feedback", exact: true })).toHaveCount(0);
    await captureLayouts(member, info, "lesson-complete");
  });

  test("a staff-built quiz supports all answer types and keeps results private", async ({}, info) => {
    await leader.goto("/admin/quizzes/new", { waitUntil: "load" });
    await leader.getByLabel("Title", { exact: true }).fill(quizTitle);
    await leader.getByLabel("Quiz address", { exact: true }).fill(slug);
    await leader.getByLabel("Short description", { exact: true }).fill("Temporary questions for verifying the local learning experience.");
    await leader.getByRole("checkbox", { name: /Make this quiz available/ }).check();
    for (let index = 0; index < 4; index++) {
      if (index > 0) await leader.getByRole("button", { name: "Add question", exact: true }).click();
      const article = leader.locator("main article").nth(index);
      await fillQuestion(article, index);
    }
    await leader.getByRole("button", { name: "Save quiz", exact: true }).click();
    await expect(leader).toHaveURL(/\/admin\/quizzes\/[a-f0-9-]{36}$/);
    quizId = new URL(leader.url()).pathname.split("/").at(-1);
    expect(quizId).toBeTruthy();

    await member.goto(`/practice/${slug}`, { waitUntil: "load" });
    await member.getByRole("button", { name: "Start practice", exact: true }).click();
    await expect(member).toHaveURL(/\/practice\/attempt\/[a-f0-9-]{36}$/);
    const attemptPath = new URL(member.url()).pathname;
    for (let index = 0; index < 4; index++) {
      await chooseAnswer(member, index);
      await expect(member.getByText("Nice thinking!", { exact: true })).toBeVisible();
      await member.getByRole("button", { name: index === 3 ? "See my results" : "Next question", exact: true }).click();
      if (index === 0) await member.reload({ waitUntil: "load" });
    }
    await expect(member.getByRole("heading", { name: "Practice makes progress.", exact: true })).toBeVisible();
    await expect(member.getByText("4 / 4", { exact: true })).toBeVisible();
    await member.reload({ waitUntil: "load" });
    await expect(member.getByText("4 / 4", { exact: true })).toBeVisible();
    await expectPrivatePageUnavailable(outsider, attemptPath, "This practice page is not available", quizTitle);
    await captureLayouts(member, info, "quiz-results");
  });

  test("host and player complete a live room without exposing hidden answers or host data", async ({}, info) => {
    if (!quizId) throw new Error("The browser fixture quiz was not created.");
    await leader.goto("/live/host", { waitUntil: "load" });
    await leader.getByLabel("Choose a published quiz", { exact: true }).selectOption(quizId);
    await leader.getByLabel("Time for each question", { exact: true }).selectOption("30");
    await leader.getByRole("button", { name: "Create a lobby", exact: true }).click();
    await expect(leader).toHaveURL(/\/live\/[a-f0-9-]{36}$/);
    liveId = new URL(leader.url()).pathname.split("/").at(-1);
    if (!liveId) throw new Error("The live room URL is missing its ID.");
    const lobby = await room(leader, liveId);
    expect(lobby.role).toBe("host");
    if (!lobby.pin) throw new Error("The host lobby has no PIN.");
    const denied = await outsider.request.get(`/api/live/${liveId}`);
    expect([403, 404]).toContain(denied.status());

    await member.goto("/live", { waitUntil: "load" });
    await member.getByLabel("Room PIN", { exact: true }).fill(lobby.pin);
    await member.getByRole("button", { name: "Join the quiz", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/live/${liveId}$`));
    await expect(leader.getByRole("button", { name: "Start quiz", exact: true })).toBeEnabled();
    await leader.getByRole("button", { name: "Start quiz", exact: true }).click();

    for (let index = 0; index < 4; index++) {
      await expect.poll(async () => {
        const current = await room(member, liveId!);
        return `${current.state}:${current.questionIndex}`;
      }, { intervals: [300, 500, 1000] }).toBe(`question:${index}`);
      const before = await room(member, liveId);
      expect(before.role).toBe("player");
      expect(before).not.toHaveProperty("participants");
      expect(before.question).not.toHaveProperty("answer");
      expect(before.question).not.toHaveProperty("acceptable");
      expect(before.question).not.toHaveProperty("explanation");
      expect(before.reveal).toBeNull();
      await chooseAnswer(member, index, true);
      await expect(member.getByText("Your answer is locked in.", { exact: true })).toBeVisible();
      const locked = await room(member, liveId);
      expect(locked.own?.currentAnswer?.correct).toBeNull();
      expect(locked.own?.currentAnswer?.points).toBeNull();
      await leader.getByRole("button", { name: "Reveal answer", exact: true }).click();
      await expect.poll(async () => (await room(member, liveId!)).state, { intervals: [300, 500, 1000] }).toBe("reveal");
      expect((await room(member, liveId)).reveal).not.toBeNull();
      await leader.getByRole("button", { name: index === 3 ? "Finish & show results" : "Next question", exact: true }).click();
    }
    await expect.poll(async () => (await room(member, liveId!)).state, { intervals: [300, 500, 1000] }).toBe("finished");
    const finished = await room(member, liveId);
    expect(finished.own?.correctCount).toBe(4);
    expect(finished.own?.score).toBeGreaterThanOrEqual(2000);
    expect(finished.own?.score).toBeLessThanOrEqual(4000);
    expect(finished.own?.reward).not.toBeNull();
    await member.reload({ waitUntil: "load" });
    expect((await room(member, liveId)).own?.score).toBe(finished.own?.score);
    await expect(member.getByRole("heading", { name: "A little more confident, together.", exact: true })).toBeVisible();
    await captureLayouts(member, info, "live-results");
  });

  test("speech tools and invitation-scoped feedback work through the moderation queue", async ({}, info) => {
    await member.goto("/speech/topics", { waitUntil: "load" });
    await member.getByRole("button", { name: "Draw a prompt", exact: true }).click();
    const timerLink = member.getByRole("link", { name: "Try it with the timer", exact: true });
    await expect(timerLink).toBeVisible();
    const firstTopic = await timerLink.getAttribute("href");
    if (!firstTopic) throw new Error("The topic card has no timer link.");
    await member.getByRole("button", { name: "Draw another", exact: true }).click();
    await expect(timerLink).not.toHaveAttribute("href", firstTopic);
    await timerLink.click();
    await member.getByRole("button", { name: "Start speaking", exact: true }).click();
    await expect(member.getByRole("button", { name: /Pause/ })).toBeVisible();
    await member.getByRole("button", { name: /Pause/ }).click();
    await member.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(member.getByRole("button", { name: "Start speaking", exact: true })).toBeVisible();

    await member.goto("/speech/log", { waitUntil: "load" });
    await member.getByRole("link", { name: "Log a speech", exact: true }).first().click();
    await member.getByLabel("Speech title", { exact: true }).fill(speechTitle);
    await member.getByLabel("Duration in seconds", { exact: true }).fill("90");
    await member.locator('textarea[name="reflection"]').fill("I practiced a calm opening and paused between the main points.");
    await member.getByRole("button", { name: "Save private speech", exact: true }).click();
    await expect(member).toHaveURL(/\/speech\/log\/[a-f0-9-]{36}$/);
    speechId = new URL(member.url()).pathname.split("/").at(-1);
    if (!speechId) throw new Error("The new speech URL is missing its ID.");
    const speechPath = `/speech/log/${speechId}`;
    await expectPrivatePageUnavailable(outsider, speechPath, "This speech isn't available", speechTitle);

    await leader.goto("/admin/moderation", { waitUntil: "load" });
    await expect(leader.getByRole("heading", { name: "Waiting for review", exact: true })).toBeVisible();
    const queued = leader.locator("main li").filter({
      has: leader.locator(`a[href="${speechPath}"], a[href^="${speechPath}#"]`),
    });
    if (await queued.count()) {
      await queued.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(queued).toHaveCount(0);
    }
    await member.goto(speechPath, { waitUntil: "load" });
    const reviewers = member.getByLabel("Choose who can read this log", { exact: true });
    await expect(reviewers).toBeVisible();
    const reviewerId = await reviewers.locator("option").evaluateAll((options) =>
      options.find((option) => option.textContent?.includes("@alumni_demo"))?.getAttribute("value"));
    if (!reviewerId) throw new Error("The eligible demo reviewer was not listed.");
    await reviewers.selectOption(reviewerId);
    await member.getByRole("button", { name: "Share this log & request feedback", exact: true }).click();
    await expect(member.getByText(/@alumni_demo.*invited to this speech/)).toBeVisible();

    await outsider.goto(speechPath, { waitUntil: "load" });
    const ratings = outsider.locator('select[name^="rating:"]');
    await expect(ratings).toHaveCount(7);
    for (const rating of await ratings.all()) await rating.selectOption("3");
    await outsider.locator('textarea[name="glow"]').fill("Your opening made the central idea clear.");
    await outsider.locator('textarea[name="grow"]').fill("Try a calmer pause between the main points.");
    await outsider.locator('textarea[name="example"]').fill("The opening sentence gave listeners a useful focus.");
    await outsider.getByRole("button", { name: "Send kind feedback", exact: true }).click();
    await expect(outsider.getByRole("button", { name: "Save my feedback changes", exact: true })).toBeVisible();

    await leader.goto("/admin/moderation?type=speech_feedback", { waitUntil: "load" });
    await expect(leader.getByRole("heading", { name: "Waiting for review", exact: true })).toBeVisible();
    if (await queued.count()) {
      await member.goto(speechPath, { waitUntil: "load" });
      await expect(member.getByRole("heading", { name: speechTitle, exact: true })).toBeVisible();
      await expect(member.getByText("Your opening made the central idea clear.", { exact: true })).toHaveCount(0);
      await queued.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(queued).toHaveCount(0);
    }
    await member.goto(speechPath, { waitUntil: "load" });
    await expect(member.getByText("Your opening made the central idea clear.", { exact: true })).toBeVisible();
    await captureLayouts(member, info, "speech-feedback");
    await member.getByRole("button", { name: "Revoke", exact: true }).click();
    await member.getByRole("button", { name: "Revoke invitation", exact: true }).click();
    await expect(member.getByText(/@alumni_demo.*invited to this speech/)).toHaveCount(0);
    await expectPrivatePageUnavailable(outsider, speechPath, "This speech isn't available", speechTitle);
  });

  test("the daily challenge is resumable and appears in private history", async ({}, info) => {
    await member.goto("/practice/daily", { waitUntil: "load" });
    const start = member.getByRole("button", { name: "Take today's challenge", exact: true });
    const review = member.getByRole("link", { name: "Review my answers", exact: true });
    await expect(start.or(review)).toBeVisible();
    if (await start.count()) await start.click();
    else await review.click();
    await expect(member).toHaveURL(/\/practice\/attempt\/[a-f0-9-]{36}$/);
    const attemptPath = new URL(member.url()).pathname;
    const completed = member.getByRole("heading", { name: "Practice makes progress.", exact: true });
    const check = member.getByRole("button", { name: "Check my answer", exact: true });
    await expect(completed.or(check)).toBeVisible();
    if (!await completed.count()) {
      await member.reload({ waitUntil: "load" });
      await expect(check).toBeVisible();
      const match = (await member.getByText(/^Question \d+ of \d+$/).innerText()).match(/^Question (\d+) of (\d+)$/);
      if (!match) throw new Error("The daily challenge has no question progress.");
      const first = Number(match[1]);
      const total = Number(match[2]);
      for (let index = first; index <= total; index++) {
        await expect(member.getByText(`Question ${index} of ${total}`, { exact: true })).toBeVisible();
        const shortAnswer = member.getByLabel("Your answer", { exact: true });
        const radio = member.getByRole("radio").first();
        const checkbox = member.getByRole("checkbox").first();
        if (await shortAnswer.count()) await shortAnswer.fill("A thoughtful example");
        else if (await radio.count()) await radio.click();
        else await checkbox.check();
        await check.click();
        const next = member.getByRole("button", { name: index === total ? "See my results" : "Next question", exact: true });
        await expect(next).toBeVisible();
        await next.click();
      }
    }
    await expect(completed).toBeVisible();
    await member.goto("/practice/daily", { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: "You showed up for yourself today.", exact: true })).toBeVisible();
    await expect(review).toHaveAttribute("href", attemptPath);
    await expect(start).toHaveCount(0);
    await captureLayouts(member, info, "daily-complete");
    await member.goto("/practice/history", { waitUntil: "load" });
    await expect(member.locator(`main a[href="${attemptPath}"]`)).toBeVisible();
    await outsider.goto("/practice/history", { waitUntil: "load" });
    await expect(outsider.getByRole("heading", { name: "Look how far you have come.", exact: true })).toBeVisible();
    await expect(outsider.locator(`main a[href="${attemptPath}"]`)).toHaveCount(0);
  });
});
