import { expect, walk, type Page, type Sql } from "./walk";

const COURSE = "c0a25e00-0000-4000-8000-000000000001";
const LESSON = "c0a25e00-0000-4000-8000-000000000002";
const SLUG = "speaking-without-notes";

/** From My Hub to a page of the admin console, the way people go. */
async function openInConsole(page: Page, item: "Courses" | "Quizzes") {
  await page.goto("/hub");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: item, exact: true }).click();
}

const BODY = `Think of the last time a friend told you a story. They didn't read it. They remembered three or four pictures, and the words came by themselves.

## One picture per minute

For a three-minute speech, draw three small pictures on a card: the start, the turn, and the end. No sentences.

## Try it

1. Tell your speech to a wall, looking only at the card.
2. Got stuck? Change the picture, not the words.
3. Do it again without the card.

The words will be different every time. That's what makes it sound like you.`;

const CHECKS = [
  {
    prompt: "What goes on the card?",
    choices: ["The whole speech in small letters", "One small picture for each minute", "The first sentence of every part"],
    answerIndex: 1,
    explanation: "A picture reminds you of what you want to say. A sentence makes you want to read it out.",
  },
  {
    prompt: "You get stuck while you practice. What should you change?",
    choices: ["The picture on the card", "The topic of the speech", "Nothing, but talk faster"],
    answerIndex: 0,
    explanation: "If a picture doesn't bring the words back, it's the wrong picture. Try another one.",
  },
  {
    prompt: "Your words come out a little different every time. Is that a problem?",
    choices: ["Yes, learn them by heart", "Yes, go back to reading", "No, that's how it sounds natural"],
    answerIndex: 2,
    explanation: "You know where you're going, so the words can change. That's what talking sounds like.",
  },
];

/** A draft course of the leader, with its first lesson if there should be one. */
async function draftCourse(sql: Sql, withLesson: boolean) {
  await sql("DELETE FROM learn_courses WHERE slug = $1", [SLUG]);
  await sql(
    `INSERT INTO learn_courses (id, slug, title, summary, description, level, pillar, emoji, tone, position, created_by)
     SELECT $1, $2, 'Speaking Without Notes', 'Put the paper away and still know what comes next.', 'You''ll learn to remember a speech in pictures, practice it out loud, and find your way back when you get stuck.', 'beginner', 'speak', 'microphone', 'coral', 90, id FROM "user" WHERE username = 'leader_demo'`,
    [COURSE, SLUG],
  );
  if (!withLesson) return;
  await sql(
    `INSERT INTO learn_lessons (id, course_id, slug, title, summary, body, minutes, position, checks) VALUES ($1, $2, 'one-picture-per-minute', 'One picture per minute', 'Remember a speech with three small drawings.', $3, 10, 1, $4::jsonb)`,
    [LESSON, COURSE, BODY, JSON.stringify(CHECKS.map((check, index) => ({ id: `q${index + 1}`, ...check })))],
  );
}

walk("course", async ({ as, step, sql }) => {
  await sql("DELETE FROM learn_courses WHERE slug = $1", [SLUG]);
  const page = await as("leader_demo");
  await step(1, async () => {
    await openInConsole(page, "Courses");
    await page.getByRole("link", { name: "New course" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Course title" }).fill("Speaking Without Notes");
    const subject = page.getByRole("combobox", { name: "Subject" });
    await expect(subject.locator("option")).toHaveText(["Write", "Speak", "Engage"]);
    await subject.selectOption({ label: "Speak" });
    await page.getByRole("combobox", { name: "Level" }).selectOption({ label: "Beginner" });
  });
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Short summary" }).fill("Put the paper away and still know what comes next.");
    await page.getByRole("textbox", { name: "What members will learn" }).fill("You'll learn to remember a speech in pictures, practice it out loud, and find your way back when you get stuck.");
  });
  await expect(page.getByRole("textbox", { name: "Course address" })).toHaveValue(SLUG);
  await step(4, async () => {
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("textbox", { name: "Source 1 title" }).fill("Toastmasters International: Public speaking tips");
    await page.getByRole("textbox", { name: "Source 1 URL" }).fill("https://www.toastmasters.org/resources/public-speaking-tips");
  });
  await step(5, async () => {
    await page.getByRole("button", { name: "Create course draft" }).click();
    await page.getByRole("link", { name: "Open your course editor" }).click();
  });
  await expect(page.getByRole("heading", { name: "Give this course its first lesson" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Publication" })).toBeVisible();
  await expect(page.getByText("This course is a draft", { exact: false })).toBeVisible();
  // The notes: changing it later, and who sees it.
  await page.getByRole("textbox", { name: "Short summary" }).fill("Put the paper away, and still know what comes next.");
  await page.getByRole("button", { name: "Save course details" }).click();
  await expect(page.getByText("Course details saved.")).toBeVisible();
  await expect(page.getByRole("button", { name: /delete/i })).toHaveCount(0);
  await openInConsole(page, "Courses");
  await expect(page.getByRole("link", { name: /Speaking Without Notes/ })).toContainText("Draft");
  const maya = await as("member_demo");
  await maya.goto(`/learn/${SLUG}`);
  await expect(maya.getByText("Put the paper away")).toHaveCount(0);
});

walk("lesson", async ({ as, step, shot, sql }) => {
  await draftCourse(sql, false);
  const page = await as("leader_demo");
  await openInConsole(page, "Courses");
  await step(1, async () => {
    await page.getByRole("link", { name: /Speaking Without Notes/ }).click();
    await page.getByRole("link", { name: "Add lesson" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Lesson title" }).fill("One picture per minute");
    await page.getByRole("spinbutton", { name: "Reading + activity minutes" }).fill("10");
    await page.getByRole("textbox", { name: "One-sentence summary" }).fill("Remember a speech with three small drawings.");
  });
  await step(3, async () => {
    await page.getByRole("textbox", { name: "Lesson reading & activity" }).fill(BODY);
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByRole("tabpanel").getByRole("heading", { name: "Try it" })).toBeVisible();
    await page.getByRole("tab", { name: "Write" }).click();
  });
  const first = page.getByRole("group", { name: "Check 1" });
  const right = page.getByRole("radio", { name: "Question 1: choice 2 is correct" });
  await step(4, async () => {
    for (const [index, check] of CHECKS.entries()) {
      await page.getByRole("textbox", { name: `Question ${index + 1}`, exact: true }).fill(check.prompt);
      for (const [choice, text] of check.choices.entries()) await page.getByRole("textbox", { name: `Question ${index + 1}, choice ${choice + 1}` }).fill(text);
      await page.getByRole("radio", { name: `Question ${index + 1}: choice ${check.answerIndex + 1} is correct` }).check();
      await page.getByRole("textbox", { name: `Explanation ${index + 1}` }).fill(check.explanation);
    }
  });
  await shot(page, "lesson", { focus: first, pad: 12, height: 1000, marks: { 4: right } });
  await step(5, async () => {
    await page.getByRole("button", { name: "Create lesson draft" }).click();
    await page.getByRole("link", { name: "Review & publish your lesson" }).click();
  });
  await expect(page.getByRole("heading", { name: "Publication" })).toBeVisible();
  await expect(page.getByText("This lesson is a draft", { exact: false })).toBeVisible();
});

walk("publish", async ({ as, step, shot, sql }) => {
  await draftCourse(sql, true);
  const page = await as("leader_demo");
  await page.goto(`/admin/courses/${COURSE}`);
  // The note: a course without a published lesson can't be published.
  await expect(page.getByText("Publish at least one lesson first.", { exact: false })).toBeVisible();
  const preview = page.getByRole("link", { name: "Preview lesson" });
  const publishLesson = page.getByRole("button", { name: "Publish lesson" });
  await step(1, async () => {
    await page.getByRole("link", { name: /One picture per minute/ }).click();
    await expect(publishLesson).toBeVisible();
    await shot(page, "publish", { focus: page.locator("#main-content"), pad: 0, height: 735, marks: { 1: [preview, "above"], 2: publishLesson } });
    await preview.click();
    await expect(page.getByText(/^Staff preview · /)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Try it", exact: true })).toBeVisible();
  });
  await step(2, async () => {
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Publication" })).toBeVisible();
    await publishLesson.click();
    await expect(page.getByText("Lesson published. It will be visible to members once its course is published too.")).toBeVisible();
  });
  await step(3, async () => {
    await page.getByRole("link", { name: "Speaking Without Notes", exact: true }).click();
    await page.getByRole("link", { name: "Preview course" }).first().click();
    await expect(page.getByText(/^Staff preview · /)).toBeVisible();
    await page.goBack();
  });
  await expect(page.getByRole("heading", { name: "Publication" })).toBeVisible();
  await step(4, () => page.getByRole("button", { name: "Publish course" }).click());
  await expect(page.getByText("Course published. It is now visible to members.")).toBeVisible();
  const maya = await as("member_demo");
  await maya.goto("/hub");
  await maya.getByRole("link", { name: "Courses", exact: true }).first().click();
  await maya.getByRole("link", { name: /Speaking Without Notes/ }).first().click();
  await expect(maya.getByRole("link", { name: /One picture per minute/ }).first()).toBeVisible();
  // The only published lesson can't go back to a draft on its own.
  await page.getByRole("link", { name: /One picture per minute/ }).first().click();
  await page.getByRole("button", { name: "Move lesson to draft" }).click();
  await expect(page.getByText("This is the only published lesson", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Speaking Without Notes", exact: true }).click();
  // Not on the public website, and hidden again as a draft.
  const visitor = await as(null);
  await visitor.goto("/courses");
  await expect(visitor.getByRole("heading", { name: "Public Speaking 101" }).first()).toBeVisible();
  await expect(visitor.getByText("Speaking Without Notes")).toHaveCount(0);
  await page.getByRole("button", { name: "Move course to draft" }).click();
  await expect(page.getByText("Course moved to draft. It is now hidden from members.")).toBeVisible();
  await sql("DELETE FROM learn_courses WHERE slug = $1", [SLUG]);
});

walk("public-course", async ({ as, step, sql }) => {
  await sql("DELETE FROM learn_lessons WHERE slug = 'ask-for-one-thing'");
  const page = await as("leader_demo");
  await openInConsole(page, "Courses");
  const course = page.getByRole("link", { name: /Persuasive Writing/ });
  await expect(course).toContainText("Public");
  await step(1, async () => {
    await course.click();
    await expect(page.getByText("This course is on the public website, so only Ms. Liu can change what visitors read.", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save course details" })).toBeDisabled();
  });
  await step(2, async () => {
    await page.getByRole("link", { name: "Add lesson" }).click();
    await page.getByRole("textbox", { name: "Lesson title" }).fill("Ask for one thing");
    await page.getByRole("textbox", { name: "One-sentence summary" }).fill("End with a request the reader can say yes to.");
    await page.getByRole("textbox", { name: "Lesson reading & activity" }).fill("Readers who agree with you still need to know what to do. Give them one thing, small enough to do today.");
    for (const [index, check] of CHECKS.entries()) {
      await page.getByRole("textbox", { name: `Question ${index + 1}`, exact: true }).fill(check.prompt);
      for (const [choice, text] of check.choices.entries()) await page.getByRole("textbox", { name: `Question ${index + 1}, choice ${choice + 1}` }).fill(text);
      await page.getByRole("radio", { name: `Question ${index + 1}: choice ${check.answerIndex + 1} is correct` }).check();
      await page.getByRole("textbox", { name: `Explanation ${index + 1}` }).fill(check.explanation);
    }
    await page.getByRole("button", { name: "Create lesson draft" }).click();
    await page.getByRole("link", { name: "Review & publish your lesson" }).click();
  });
  await step(3, async () => {
    await expect(page.getByRole("button", { name: "Publish lesson" })).toBeDisabled();
    await expect(page.getByText("Only Ms. Liu can publish lessons in a public course.")).toBeVisible();
    const advisor = await as("admin");
    await advisor.goto(page.url());
    await expect(advisor.getByRole("button", { name: "Publish lesson" })).toBeEnabled();
  });
  // The second note: leaders can always take something down.
  await page.getByRole("link", { name: "Persuasive Writing", exact: true }).click();
  await expect(page.getByRole("button", { name: "Move course to draft" })).toBeEnabled();
  await page.locator("#edit-lessons").or(page.getByRole("region", { name: "The lesson path" })).first().getByRole("listitem").nth(1).getByRole("link").click();
  await expect(page.getByRole("button", { name: "Move lesson to draft" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Save lesson & checks" })).toBeDisabled();
  await sql("DELETE FROM learn_lessons WHERE slug = 'ask-for-one-thing'");
});

walk("quiz", async ({ as, step, shot, sql }) => {
  await sql("DELETE FROM practice_quizzes WHERE slug = 'your-first-city-council-visit'");
  const page = await as("leader_demo");
  await step(1, async () => {
    await openInConsole(page, "Quizzes");
    await page.getByRole("link", { name: "Create quiz" }).click();
  });
  await step(2, async () => {
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Your first city council visit");
    await page.getByRole("textbox", { name: "Short description" }).fill("How to prepare, what to say in a few minutes, and what happens to your comment.");
    await page.getByRole("combobox", { name: "Topic" }).selectOption({ label: "Civics" });
    await page.getByRole("combobox", { name: "Level" }).selectOption({ label: "Getting started" });
  });
  const question = (number: number) => page.getByRole("article").filter({ has: page.getByRole("heading", { name: `Question ${number}`, exact: true }) });
  const type = question(1).getByRole("combobox", { name: "Question type" });
  await step(3, async () => {
    await question(1).getByRole("textbox", { name: "Question", exact: true }).fill("You have two minutes at the microphone. What belongs in them?");
    await type.selectOption({ label: "Choose all that apply" });
  });
  const ticked = question(1).getByRole("checkbox", { name: "Choice 1 is a correct answer" });
  await step(4, async () => {
    await question(1).getByRole("button", { name: "Add a choice" }).click();
    await question(1).getByRole("button", { name: "Add a choice" }).click();
    for (const [index, text] of ["One clear request", "A short story that shows why it matters", "Everything you know about the topic", "An apology for being nervous"].entries()) {
      await question(1).getByRole("textbox", { name: `Choice ${index + 1} text` }).fill(text);
    }
    await expect(ticked).toBeChecked();
    await question(1).getByRole("checkbox", { name: "Choice 2 is a correct answer" }).check();
    await question(1).getByRole("textbox", { name: "Explain the answer" }).fill("A request tells the council what to do, and a story helps them remember it. The rest fits into an email.");
  });
  const add = page.getByRole("button", { name: "Add question" });
  await question(1).getByRole("heading", { name: "Question 1" }).click();
  await shot(page, "quiz", { focus: [add, question(1)], pad: 14, height: 1100, marks: { 3: [type, "right"], 4: ticked, 5: [add, "right"] } });
  await step(5, async () => {
    await add.click();
    await expect(question(2).getByRole("textbox", { name: "Question", exact: true })).toBeFocused();
    await expect(question(2).getByRole("heading", { name: "Question 2" })).toBeInViewport();
    await question(2).getByRole("textbox", { name: "Question", exact: true }).fill("Students can speak at a city council meeting.");
    await question(2).getByRole("combobox", { name: "Question type" }).selectOption({ label: "True or false" });
    await question(2).getByRole("combobox", { name: "Correct answer" }).selectOption({ label: "True" });
    await question(2).getByRole("textbox", { name: "Explain the answer" }).fill("Public comment is open to everyone, whatever their age.");
    await add.click();
    await question(3).getByRole("textbox", { name: "Question", exact: true }).fill("What do you call the list of topics for a meeting?");
    await question(3).getByRole("combobox", { name: "Question type" }).selectOption({ label: "Short answer" });
    await question(3).getByRole("textbox", { name: "Expected answer" }).fill("agenda");
    await question(3).getByRole("textbox", { name: "Other accepted answers" }).fill("the agenda\nan agenda");
    await question(3).getByRole("textbox", { name: "Explain the answer" }).fill("The agenda is published before the meeting, so you can see when your topic comes up.");
    await add.click();
    await question(4).getByRole("textbox", { name: "Question", exact: true }).fill("When is the best time to write down what you want to say?");
    await question(4).getByRole("textbox", { name: "Choice 1 text" }).fill("The day before");
    await question(4).getByRole("textbox", { name: "Choice 2 text" }).fill("While you wait in line");
    await expect(question(4).getByRole("combobox", { name: "Question type" }).locator("option:checked")).toHaveText("Choose one");
    await question(4).getByRole("radio", { name: "Choice 1 is the correct answer" }).check();
    await question(4).getByRole("textbox", { name: "Explain the answer" }).fill("Then you still have time to say it out loud once and to cut it.");
  });
  await step(6, async () => {
    await page.getByRole("checkbox", { name: /Make this quiz available to members/ }).check();
    await page.getByRole("button", { name: "Save quiz" }).click();
  });
  await expect(page.getByText("Published quiz", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "View published quiz" })).toBeVisible();
  // A member plays it: all right choices are needed, and capital letters don't matter.
  const maya = await as("member_demo");
  await maya.goto("/hub");
  await maya.getByRole("link", { name: "Practice", exact: true }).first().click();
  await maya.getByRole("link", { name: /Your first city council visit/ }).first().click();
  await maya.getByRole("button", { name: /Start practice/ }).click();
  await maya.getByRole("checkbox", { name: "One clear request" }).check();
  await maya.getByRole("button", { name: "Check my answer" }).click();
  await expect(maya.getByText("A request tells the council what to do", { exact: false })).toBeVisible();
  await expect(maya.getByText("Here is something useful to remember")).toBeVisible();
  await maya.getByRole("button", { name: /Next/ }).click();
  await maya.getByRole("radio", { name: "True" }).check();
  await maya.getByRole("button", { name: "Check my answer" }).click();
  await maya.getByRole("button", { name: /Next/ }).click();
  await maya.getByRole("textbox").fill("AGENDA");
  await maya.getByRole("button", { name: "Check my answer" }).click();
  await expect(maya.getByText("The agenda is published before the meeting", { exact: false })).toBeVisible();
  await expect(maya.getByText("Nice thinking!")).toBeVisible();
  await sql("DELETE FROM practice_quizzes WHERE slug = 'your-first-city-council-visit'");
});
