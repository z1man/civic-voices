import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { listMeetingDates } from "../src/config/club";
import {
  activate, captureLayouts, CHECK_IN_CODE, choose, cleanUp, clock, clubNow, confirm, expectUnavailable, lastSegment, localOrigin,
  newRunId, noBrokenWords, openContexts, signIn, UUID,
} from "./support";

/*
 * M6 learning-platform journeys, as member_demo, leader_demo, alumni_demo, the advisor (admin) and a signed-out
 * visitor.
 *
 * Runs only against a local site and a local civic_dev / civic_ci database. Traces are off because it types passwords.
 * It removes the announcement, the lesson note, the shared resource and the draft it creates. Left behind on purpose: one
 * archived class with a graded assignment and one cancelled event with its idea per run (records with people in them
 * can't be deleted), alumni_demo's finished course and certificate, plus XP, badges, notifications and audit entries.
 * Rate limits live in the database: between local reruns, clear the `announcements:`, `classes:`, `events:`, `learn:`,
 * `resources:` and `writing:` rows of `rate_limits`.
 */
test.use({ trace: "off" });

/** Sessions and events end on the day they start. */
const LAST_MINUTE = 23 * 60 + 55;

/** Takes a live announcement down if needed, then deletes it for good (only the advisor can, once people have seen it). */
async function removeAnnouncement(admin: Page, postId: string) {
  await admin.goto(`/admin/announcements/${postId}`, { waitUntil: "load" });
  const takeDown = admin.getByRole("button", { name: "Take it down", exact: true });
  const remove = admin.getByRole("button", { name: "Delete for good", exact: true });
  await expect(takeDown.or(remove)).toBeVisible();
  if (await takeDown.count()) {
    await takeDown.click();
    await confirm(admin, "Take this announcement down?", "Take it down");
  }
  await remove.click();
  await confirm(admin, "Delete it for good?", "Delete");
  await expect(admin).toHaveURL(/\/admin\/announcements\?view=archived$/);
}

async function archiveClass(staff: Page, classId: string) {
  await staff.goto(`/admin/classes/${classId}`, { waitUntil: "load" });
  const archive = staff.getByRole("button", { name: "Archive class", exact: true }).first();
  await expect(archive).toBeVisible();
  await archive.click();
  await staff.getByRole("alertdialog").getByRole("button", { name: "Archive class", exact: true }).click();
  await expect(staff.getByRole("button", { name: "Reopen class", exact: true }).first()).toBeVisible();
}

/** Deletes a draft, or cancels a published event after taking back every attendance mark (an event people came to can't be cancelled). */
async function cancelEvent(staff: Page, eventId: string) {
  await staff.goto(`/admin/events/${eventId}/check-in`, { waitUntil: "load" });
  await expect(
    staff.getByRole("heading", { name: "Attendance", exact: true }).or(staff.getByRole("heading", { name: "Check-in works once the event is published" })),
  ).toBeVisible();
  const present = staff.getByRole("button", { name: /^Mark absent: / });
  while (await present.count()) {
    const before = await present.count();
    // The list updates at once; wait for the server before leaving the page.
    const saved = staff.waitForResponse((response) => response.request().method() === "POST" && response.url().includes(eventId));
    await present.first().click();
    await (await saved).finished();
    await expect(present).toHaveCount(before - 1);
  }
  await staff.goto(`/admin/events/${eventId}`, { waitUntil: "load" });
  const cancel = staff.getByRole("button", { name: "Cancel event", exact: true });
  const remove = staff.getByRole("button", { name: "Delete draft", exact: true });
  await expect(cancel.or(remove)).toBeVisible();
  if (await remove.count()) {
    await remove.click();
    await staff.getByRole("alertdialog").getByRole("button", { name: "Delete draft", exact: true }).click();
    await expect(staff).toHaveURL(/\/admin\/events$/);
    return;
  }
  await cancel.click();
  const dialog = staff.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Reason", exact: true }).fill("This was only a browser check.");
  await dialog.getByRole("button", { name: "Cancel event", exact: true }).click();
  await expect(staff.getByText("This event is cancelled.", { exact: true })).toBeVisible();
}

async function deleteDraft(page: Page, id: string) {
  await page.goto(`/writing/${id}`, { waitUntil: "load" });
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await activate(page.getByRole("button", { name: "More options", exact: true }));
  await page.getByRole("menuitem", { name: "Delete this draft", exact: true }).click();
  await confirm(page, "Delete this draft?", "Delete it");
  await expect(page).toHaveURL(/\/writing$/);
}

async function deleteResource(page: Page, id: string) {
  await page.goto(`/resources/${id}`, { waitUntil: "load" });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete resource", exact: true }).click();
  await expect(page).toHaveURL(/\/resources\/shared/);
}

test.describe("M6 learning platform", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  let contexts: BrowserContext[] = [];
  let member: Page;
  let leader: Page;
  let alumni: Page;
  let admin: Page;
  let origin = "http://localhost:3000";
  let announcementId: string | undefined;
  let resourceId: string | undefined;
  let classId: string | undefined;
  let eventId: string | undefined;
  let draftId: string | undefined;

  const run = newRunId();

  test.beforeAll(async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    origin = localOrigin(baseURL);
    contexts = await openContexts(browser, origin, 4);
    [member, leader, alumni, admin] = await Promise.all(contexts.map((context) => context.newPage()));
    await signIn(member, "member_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(leader, "leader_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(alumni, "alumni_demo", process.env.SEED_DEMO_PASSWORD);
    await signIn(admin, process.env.SEED_ADMIN_USERNAME ?? "admin", process.env.SEED_ADMIN_PASSWORD);
  });

  test.afterAll(async () => {
    test.setTimeout(180_000);
    await cleanUp(contexts, [
      async () => {
        if (announcementId) await removeAnnouncement(admin, announcementId);
        announcementId = undefined;
      },
      async () => {
        if (resourceId) await deleteResource(member, resourceId);
        resourceId = undefined;
      },
      async () => {
        if (classId) await archiveClass(leader, classId);
        classId = undefined;
      },
      async () => {
        if (eventId) await cancelEvent(leader, eventId);
        eventId = undefined;
      },
      async () => {
        if (draftId) await deleteDraft(member, draftId);
        draftId = undefined;
      },
    ], "M6");
  });

  test("a member finds a page, a course and an answer with the keyboard", async ({}, info) => {
    await member.goto("/hub", { waitUntil: "load" });
    const palette = member.getByRole("dialog", { name: "Search Civic Voices" });
    const input = palette.getByRole("combobox");

    // The shortcut works as soon as the page is interactive.
    await expect(async () => {
      if (!(await palette.isVisible())) await member.keyboard.press("Control+k");
      await expect(input).toBeFocused({ timeout: 1000 });
    }).toPass();
    await input.fill("public speaking");
    const course = palette.getByRole("option", { name: /^Public Speaking 101/ }).first();
    await expect(course).toBeVisible();
    await course.click();
    await expect(member).toHaveURL(/\/learn\/public-speaking-101/);

    await member.goto("/search?q=turn%20in%20homework", { waitUntil: "load" });
    await member.getByRole("link", { name: "How do I turn in an assignment?" }).click();
    await expect(member).toHaveURL(/\/hub\/help\?topic=turn-in$/);
    await expect(member.getByRole("button", { name: "How do I turn in an assignment?" })).toHaveAttribute("aria-expanded", "true");
    await member.getByLabel("Search help", { exact: true }).fill("password");
    await expect(member.getByRole("button", { name: /forgot the password/ })).toBeVisible();
    await expect(member.getByRole("button", { name: "How do I join a class?" })).toBeHidden();
    // Leaders' and the advisor's topics are not for members.
    await member.getByLabel("Search help", { exact: true }).fill("invite");
    await expect(member.getByRole("button", { name: "How do I add a new member?" })).toHaveCount(0);
    await captureLayouts(member, info, "help");
  });

  test("the calendar shows club meetings in month and list view", async ({}, info) => {
    // Every meeting of the spring term is seeded, so January 2027 always has some.
    await member.goto("/hub/calendar?month=2027-01&kind=meeting", { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: "January 2027" })).toBeVisible();
    await expect(member.getByRole("table").getByRole("link", { name: /club meeting/i }).first()).toBeVisible();
    await member.getByRole("link", { name: "List", exact: true }).click();
    await expect(member).toHaveURL(/view=list/);
    await expect(member.getByRole("heading", { name: "Tuesday, January 5" })).toBeVisible();
    await member.getByRole("link", { name: "Next month, February 2027" }).click();
    await expect(member.getByRole("heading", { name: "February 2027" })).toBeVisible();
    await captureLayouts(member, info, "calendar");
  });

  test("classes: a leader teaches a live session, grades an assignment, and only its student sees the grade", async ({}, info) => {
    const now = clubNow();
    test.skip(now.minutes > LAST_MINUTE - 15, "Too close to midnight (club time) for a session that is live now.");
    const title = `Browser check ${run}: debate basics`;
    const work = "My claim is that every park needs a water fountain, because people stay longer when they can drink.";
    const feedback = "Clear claim. Add one fact from the city's parks page to make it stronger.";

    // Set up: a class with an online session that is live right now and one assignment.
    await leader.goto("/admin/classes", { waitUntil: "load" });
    await leader.getByRole("link", { name: "New class", exact: true }).first().click();
    await leader.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await leader.getByRole("textbox", { name: "Short summary" }).fill("Build one clear argument and defend it kindly.");
    await activate(leader.getByRole("button", { name: "Create draft class", exact: true }));
    await expect(leader).toHaveURL(new RegExp(`/admin/classes/${UUID}$`));
    classId = lastSegment(leader);
    const console_ = `/admin/classes/${classId}`;
    await expect(leader.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await leader.getByRole("button", { name: "Publish class", exact: true }).click();
    await leader.getByRole("alertdialog").getByRole("button", { name: "Publish class", exact: true }).click();
    await expect(leader.getByRole("button", { name: "Archive class", exact: true })).toBeVisible();
    const code = (await leader.getByText(CHECK_IN_CODE).first().innerText()).trim();
    expect(code).toMatch(CHECK_IN_CODE);
    await leader.getByRole("button", { name: "Show on screen", exact: true }).click();
    const screen = leader.getByRole("dialog");
    for (const width of [1920, 1024, 390, 1280]) {
      await leader.setViewportSize({ width, height: 900 });
      await noBrokenWords(leader);
    }
    await screen.getByRole("button", { name: "Close", exact: true }).click();

    await leader.goto(`${console_}/sessions`, { waitUntil: "load" });
    await leader.getByRole("button", { name: "Add sessions", exact: true }).first().click();
    const form = leader.getByRole("dialog", { name: "Add sessions" });
    await form.getByLabel("Title", { exact: true }).fill("Openings that work");
    await form.getByLabel("Date", { exact: true }).fill(now.day);
    await form.getByLabel("Starts", { exact: true }).fill(clock(Math.max(0, Math.floor((now.minutes - 20) / 5) * 5)));
    await form.getByLabel("Ends", { exact: true }).fill(clock(Math.min(LAST_MINUTE, Math.floor((now.minutes + 120) / 5) * 5)));
    await form.getByLabel(/^Online room/).fill(`https://meet.example.org/${run}`);
    await form.getByRole("button", { name: "Add session", exact: true }).click();
    await expect(form).toBeHidden();
    await leader.goto(`${console_}/assignments/new`, { waitUntil: "load" });
    await leader.getByRole("textbox", { name: "Title", exact: true }).fill("Opening statement");
    await leader.getByRole("textbox", { name: "Instructions", exact: true }).fill("Write one claim and one reason in two or three sentences.");
    await activate(leader.getByRole("button", { name: "Publish assignment", exact: true }));
    await expect(leader).toHaveURL(new RegExp(`${console_}/assignments/${UUID}$`));
    const assignmentId = lastSegment(leader);

    // A student joins with the code, opens the live room and turns the assignment in.
    await expectUnavailable(alumni, `/classes/${classId}`, "We can't find that class", title);
    await member.goto("/classes/join", { waitUntil: "load" });
    await member.getByLabel("Class code").fill(code);
    await activate(member.getByRole("button", { name: "Continue", exact: true }));
    await expect(member.getByRole("heading", { name: title })).toBeVisible();
    await member.getByRole("button", { name: "Join this class", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/classes/${classId}`));
    const room = member.getByRole("link", { name: /^Join class/ }).first();
    await expect(room).toHaveAttribute("href", `https://meet.example.org/${run}`);
    await expect(room).toHaveAttribute("target", "_blank");
    await captureLayouts(member, info, "class");

    const assignment = `/classes/${classId}/assignments/${assignmentId}`;
    await member.goto(assignment, { waitUntil: "load" });
    await member.getByRole("textbox", { name: "Your work", exact: true }).fill(work);
    await expect(member.getByText(/^Saved at /).first()).toBeVisible();
    await activate(member.getByRole("button", { name: "Turn in", exact: true }));
    await member.getByRole("alertdialog").or(member.getByRole("dialog")).getByRole("button", { name: "Turn in", exact: true }).click();
    await expect(member.getByRole("heading", { name: "Turned in!" })).toBeVisible();

    // The teacher takes attendance and grades privately first.
    await leader.goto(`${console_}/sessions`, { waitUntil: "load" });
    await leader.getByRole("link", { name: /Openings that work/ }).first().click();
    await leader.getByRole("button", { name: "Mark everyone present", exact: true }).click();
    await expect(leader.getByRole("group", { name: /^Attendance for / }).getByRole("radio", { name: "Present" }).first().or(
      leader.getByRole("group", { name: /^Attendance for / }).getByRole("button", { name: "Present", pressed: true }).first(),
    )).toBeVisible();
    await leader.goto(`${console_}/assignments/${assignmentId}`, { waitUntil: "load" });
    await leader.getByRole("link", { name: "Start grading", exact: true }).click();
    await expect(leader.getByText(work)).toBeVisible();
    await leader.getByLabel("Score", { exact: true }).fill("9");
    await leader.getByRole("textbox", { name: "Feedback", exact: true }).fill(feedback);
    await captureLayouts(leader, info, "grading");
    await leader.getByRole("button", { name: "Save", exact: true }).click();
    await expect(leader.getByRole("button", { name: "Save", exact: true })).toBeDisabled();

    const hidden = await member.goto(assignment, { waitUntil: "load" });
    await expect(member.getByRole("button", { name: "Take it back", exact: true })).toBeVisible();
    expect(await hidden?.text()).not.toContain("Add one fact from the city");
    await member.goto(`/classes/${classId}/grades`, { waitUntil: "load" });
    await expect(member.getByText("9 / 10")).toHaveCount(0);

    await activate(leader.getByRole("button", { name: "Return to student", exact: true }));
    await expect(leader.getByRole("button", { name: "Update returned work", exact: true })).toBeVisible();
    await member.goto(assignment, { waitUntil: "load" });
    await expect(member.getByText(feedback)).toBeVisible();
    await expect(member.getByText("9 / 10").first()).toBeVisible();
    await captureLayouts(member, info, "returned-work");

    const csv = await leader.request.get(`${console_}/gradebook.csv`);
    expect(csv.status()).toBe(200);
    const rows = await csv.text();
    expect(rows).toMatch(/,member_demo,9,/);
    expect(rows).not.toContain("@");
    expect((await member.request.get(`${console_}/gradebook.csv`)).status()).toBeGreaterThanOrEqual(400);
    await leader.goto(`${console_}/gradebook`, { waitUntil: "load" });
    await captureLayouts(leader, info, "gradebook");

    await archiveClass(leader, classId!);
    classId = undefined;
  });

  test("announcements: a leader publishes one that members confirm, and visitors never see it", async ({}, info) => {
    const title = `Browser check ${run}: bring a pen on Tuesday`;
    await leader.goto("/admin/announcements", { waitUntil: "load" });
    await leader.getByRole("link", { name: "New announcement", exact: true }).first().click();
    await leader.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await leader.getByRole("textbox", { name: "Announcement", exact: true }).fill("We write by hand this week, so please bring a pen and a notebook.");
    await leader.getByRole("switch", { name: "Ask readers to confirm" }).click();
    // Public news is an official statement, so only the advisor can choose it.
    await expect(leader.getByRole("radio", { name: "Public" })).toBeDisabled();
    await activate(leader.getByRole("button", { name: "Publish now", exact: true }));
    const dialog = leader.getByRole("dialog", { name: "Publish this announcement?" }).or(leader.getByRole("alertdialog", { name: "Publish this announcement?" }));
    await dialog.getByRole("button", { name: "Publish now", exact: true }).click();
    await expect(leader).toHaveURL(new RegExp(`/admin/announcements/${UUID}`));
    announcementId = lastSegment(leader);
    await captureLayouts(leader, info, "announcement-admin");

    await member.goto("/hub", { waitUntil: "load" });
    await expect(member.getByRole("navigation", { name: "Members area" }).getByRole("link", { name: /^Announcements \(\d+ unread\)$/ })).toBeVisible();
    await member.getByRole("region", { name: "Announcements", exact: true }).getByRole("link", { name: new RegExp(`^Unread: Browser check ${run}`) }).click();
    await expect(member).toHaveURL(/\/announcements\/[a-z0-9-]+$/);
    const slug = lastSegment(member);
    await expect(member.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await activate(member.getByRole("button", { name: "I've read this", exact: true }));
    await expect(member.getByText(/^You confirmed this /)).toBeVisible();
    await captureLayouts(member, info, "announcement");

    expect((await member.request.get(`/news/${slug}`)).status()).toBe(404);
    expect(await (await member.request.get("/news/feed.xml")).text()).not.toContain(run);

    await leader.getByRole("button", { name: "Take it down", exact: true }).click();
    await confirm(leader, "Take this announcement down?", "Take it down");
    // What members have seen is part of the club's records: a leader can restore it, only the advisor deletes it.
    await expect(leader.getByRole("button", { name: "Restore", exact: true })).toBeVisible();
    await expect(leader.getByRole("button", { name: "Delete for good", exact: true })).toHaveCount(0);
    await member.goto(`/announcements/${slug}`, { waitUntil: "load" });
    await expect(member.getByRole("heading", { name: "This announcement isn't available", exact: true })).toBeVisible();
    await member.goto("/hub/notifications", { waitUntil: "load" });
    await expect(member.getByText(title)).toHaveCount(0);
    await removeAnnouncement(admin, announcementId!);
    announcementId = undefined;
  });

  test("events: a member's idea becomes an event with one spot, a waitlist and check-in", async ({}, info) => {
    const now = clubNow();
    test.skip(now.minutes > LAST_MINUTE - 75, "Too close to midnight (club time) for an event later today.");
    const title = `Browser check ${run}: mock town hall`;

    await member.goto("/hub/events/ideas", { waitUntil: "load" });
    await member.getByRole("textbox", { name: "What should we do?", exact: true }).fill(title);
    await member.getByRole("textbox", { name: /^Tell us more/ }).fill("Everyone plays a resident, a reporter, or a council member.");
    await activate(member.getByRole("button", { name: "Send idea", exact: true }));
    await expect(member.getByRole("listitem").filter({ hasText: title })).toBeVisible();

    // A leader approves it (when posts wait for approval) and starts the event from it.
    await leader.goto("/admin/events/ideas", { waitUntil: "load" });
    const idea = leader.getByRole("listitem").filter({ hasText: title });
    const plan = idea.getByRole("link", { name: `Plan this event: ${title}`, exact: true });
    const approve = idea.getByRole("button", { name: "Approve", exact: true });
    await expect(plan.or(approve)).toBeVisible();
    if (await approve.count()) await approve.click();
    await plan.click();
    await expect(leader).toHaveURL(/\/admin\/events\/new\?idea=/);
    await expect(leader.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(title);
    await leader.getByRole("textbox", { name: "Summary", exact: true }).fill("Play one part in a short town hall and make your case.");
    await leader.getByLabel("Date", { exact: true }).fill(now.day);
    await leader.getByLabel("Starts", { exact: true }).fill(clock(Math.ceil((now.minutes + 60) / 5) * 5));
    await leader.getByLabel("Ends", { exact: true }).fill(clock(Math.min(LAST_MINUTE, Math.ceil((now.minutes + 120) / 5) * 5)));
    await leader.getByRole("textbox", { name: "Where", exact: true }).fill("School library");
    await expect(leader.getByRole("radio", { name: /^Public/ })).toBeDisabled();
    await leader.getByRole("spinbutton", { name: /^Spots/ }).fill("1");
    await expect(leader.getByRole("checkbox", { name: /^Keep a waitlist/ })).toBeChecked();
    await captureLayouts(leader, info, "event-form");
    await activate(leader.getByRole("button", { name: "Save draft", exact: true }));
    await expect(leader).toHaveURL(new RegExp(`/admin/events/${UUID}`));
    eventId = lastSegment(leader);
    await activate(leader.getByRole("button", { name: "Publish", exact: true }));
    const publish = leader.getByRole("dialog", { name: `Publish “${title}”?` });
    await publish.getByRole("checkbox", { name: /^Tell every member/ }).uncheck();
    await publish.getByRole("button", { name: "Publish event", exact: true }).click();
    await expect(publish).toBeHidden();

    // One spot: the first person gets it, the second waits, and moves up when the first one cancels.
    await member.goto("/hub/events", { waitUntil: "load" });
    await member.getByRole("link", { name: title }).first().click();
    await expect(member.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    const page = new URL(member.url()).pathname;
    await member.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(member.getByText("You have a spot", { exact: true })).toBeVisible();
    expect((await member.request.get(`/events/${page.split("/").at(-1)}`)).status()).toBe(404);

    await alumni.goto(page, { waitUntil: "load" });
    await alumni.getByRole("button", { name: "Join the waitlist", exact: true }).click();
    await expect(alumni.getByText("You're number 1 on the waitlist", { exact: true })).toBeVisible();
    await captureLayouts(alumni, info, "event-waitlist");
    await member.getByRole("button", { name: "Cancel my spot", exact: true }).click();
    await confirm(member, "Cancel your spot?", "Cancel my spot");
    await expect(member.getByRole("button", { name: "Join the waitlist", exact: true }).or(member.getByText("You're not signed up."))).not.toHaveCount(0);
    await alumni.goto("/hub/notifications", { waitUntil: "load" });
    await alumni.getByRole("link", { name: new RegExp(run) }).first().click();
    await expect(alumni.getByText("You have a spot", { exact: true })).toBeVisible();
    await captureLayouts(alumni, info, "event");

    await leader.goto(`/admin/events/${eventId}/check-in`, { waitUntil: "load" });
    await leader.getByRole("button", { name: "Open check-in", exact: true }).click();
    const code = (await leader.getByRole("group", { name: "Check-in is open" }).getByText(CHECK_IN_CODE).innerText()).trim();
    expect(code).toMatch(CHECK_IN_CODE);
    await alumni.goto("/hub/events/check-in", { waitUntil: "load" });
    await alumni.getByLabel("Check-in code", { exact: true }).fill(code);
    await alumni.getByRole("button", { name: "Check in", exact: true }).click();
    await expect(alumni.getByRole("heading", { name: "You're checked in", exact: true })).toBeVisible();
    await expect(alumni.getByText(title, { exact: true }).first()).toBeVisible();
    await leader.goto(`/admin/events/${eventId}/check-in`, { waitUntil: "load" });
    await captureLayouts(leader, info, "event-check-in");
    const csv = await leader.request.get(`/admin/events/${eventId}/sign-ups.csv`);
    expect(csv.status()).toBe(200);
    const rows = await csv.text();
    expect(rows).toContain("alumni_demo");
    expect(rows).not.toContain("@");
    expect((await member.request.get(`/admin/events/${eventId}/sign-ups.csv`)).status()).toBeGreaterThanOrEqual(400);

    await leader.goto(`/admin/events/${eventId}`, { waitUntil: "load" });
    await expect(leader.getByText("People have checked in, so this event can't be cancelled.", { exact: true })).toBeVisible();
    await cancelEvent(leader, eventId!);
    eventId = undefined;
    await alumni.goto(page, { waitUntil: "load" });
    await expect(alumni.getByText("This was only a browser check.").first()).toBeVisible();
  });

  test("courses: a private note, a finished course, and a certificate that checks out without a name", async ({ browser }, info) => {
    const course = "/learn/community-engagement";
    await alumni.goto(course, { waitUntil: "load" });
    await expect(alumni.getByRole("heading", { name: "Your lesson path" })).toBeVisible();
    const lessons = await alumni.locator(`main a[href^="${course}/"]`).evaluateAll((links) =>
      [...new Set(links.map((link) => link.getAttribute("href") ?? ""))].filter((href) => !href.endsWith("/certificate")));
    expect(lessons).toHaveLength(5);

    await alumni.goto(lessons[0], { waitUntil: "load" });
    const note = alumni.getByRole("textbox", { name: "Notes for this lesson" });
    await note.fill(`Browser check ${run}: ask what a neighborhood needs first.`);
    // Only the note's own status counts: a lesson that is done also has a line that starts with "Saved".
    await expect(alumni.getByRole("region", { name: "My notes" }).getByText(/^Saved /)).toBeVisible();
    await alumni.goto(`/learn/notes?q=${run}`, { waitUntil: "load" });
    await expect(alumni.getByText(`Browser check ${run}`, { exact: false }).first()).toBeVisible();
    await alumni.getByRole("button", { name: /^Delete note on / }).first().click();
    await alumni.getByRole("alertdialog").getByRole("button", { name: "Delete note", exact: true }).click();
    await expect(alumni.getByText(`Browser check ${run}`, { exact: false })).toHaveCount(0);

    for (const href of lessons) {
      await alumni.goto(href, { waitUntil: "load" });
      const complete = alumni.getByRole("button", { name: "Complete lesson & see feedback", exact: true });
      const done = alumni.getByRole("heading", { name: "Lesson complete. Nicely done.", exact: true });
      await expect(complete.or(done).first()).toBeVisible();
      if (await done.count()) continue;
      const names = await alumni.locator('input[type="radio"][name^="answer:"]').evaluateAll((inputs) =>
        [...new Set(inputs.map((input) => input.getAttribute("name") ?? ""))]);
      expect(names).toHaveLength(3);
      for (const name of names) await alumni.locator(`input[type="radio"][name="${name}"]`).first().check();
      await complete.click();
      await expect(done).toBeVisible();
    }

    await alumni.goto(`${course}/certificate`, { waitUntil: "load" });
    const certificate = alumni.getByRole("article", { name: "Certificate of completion" });
    await expect(certificate).toContainText("Community Engagement");
    await captureLayouts(alumni, info, "certificate");
    const check = await alumni.getByRole("link", { name: "View check page" }).getAttribute("href");
    if (!check) throw new Error("The certificate has no check link.");
    const learner = (await alumni.getByRole("button", { name: /^Account menu for / }).textContent())?.replace("Account menu for ", "").trim();
    if (!learner) throw new Error("The learner has no display name.");
    await expect(certificate).toContainText(learner);

    const context = await browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    try {
      const visitor = await context.newPage();
      const response = await visitor.goto(check, { waitUntil: "load" });
      await expect(visitor.getByRole("heading", { name: "Valid certificate", level: 1 })).toBeVisible();
      const html = (await response?.text()) ?? "";
      expect(html).not.toContain(learner);
      expect(html).not.toContain("alumni_demo");
      await captureLayouts(visitor, info, "certificate-check");
      expect((await visitor.request.get("/certificates/CV-AAAA-AAAA-AAAA")).status()).toBe(404);
    } finally {
      await context.close();
    }
  });

  test("resources: a shared link waits for approval, then classmates find and save it", async ({}, info) => {
    const title = `Browser check ${run}: planning a neighborhood survey`;
    await member.goto("/resources", { waitUntil: "load" });
    await member.getByRole("link", { name: "Share a resource", exact: true }).first().click();
    await expect(member).toHaveURL(/\/resources\/new/);
    await choose(member.getByRole("radio", { name: /^A link/ }));
    await member.getByRole("textbox", { name: "Link", exact: true }).fill(`https://example.org/browser-check/${run}`);
    await member.getByRole("textbox", { name: "Title", exact: true }).fill(title);
    await choose(member.getByRole("radiogroup", { name: "Type" }).getByRole("radio", { name: "Article" }));
    await choose(member.getByRole("radiogroup", { name: "Topic" }).getByRole("radio", { name: "Civics" }));
    await member.getByRole("textbox", { name: "Why is it useful?", exact: true }).fill("Shows how to write short questions and reach people who usually don't answer.");
    await activate(member.getByRole("button", { name: "Send for approval", exact: true }));
    await expect(member).toHaveURL(new RegExp(`/resources/${UUID}`));
    resourceId = lastSegment(member);
    await expect(member.getByRole("heading", { name: "Awaiting approval" })).toBeVisible();
    await expectUnavailable(alumni, `/resources/${resourceId}`, "We can't find that resource", title);

    await leader.goto("/admin/moderation", { waitUntil: "load" });
    const card = leader.getByRole("listitem").filter({ hasText: title });
    await expect(card).toContainText("https://example.org/browser-check/");
    await card.getByRole("button", { name: /^Approve/ }).click();
    await expect(card).toHaveCount(0);

    await alumni.goto(`/resources?q=${run}`, { waitUntil: "load" });
    await alumni.getByRole("link", { name: title }).first().click();
    await expect(alumni.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    const link = alumni.getByRole("link", { name: "Open article (opens in a new tab)", exact: true });
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("target", "_blank");
    const save = alumni.getByRole("button", { name: /^Save/ }).first();
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await captureLayouts(alumni, info, "resource");
    await alumni.goto("/resources/saved", { waitUntil: "load" });
    await expect(alumni.getByRole("link", { name: title }).first()).toBeVisible();
    await captureLayouts(alumni, info, "resources-saved");

    await deleteResource(member, resourceId!);
    resourceId = undefined;
  });

  test("writing: a draft stays private until its writer shares it, and feedback comes back to them alone", async ({}, info) => {
    const title = `Browser check ${run}: a better lunch line`;
    const text =
      "Every day the lunch line eats half of our break. By the time the last table sits down, the bell is about to ring, and good food goes in the bin. We can fix this with two lines and a menu at the door.";
    const question = "How long is the line on a pizza day?";
    const saved = member.locator('[data-save-state="saved"]');

    // On a phone the button is far down the page. The editor still opens at its top.
    await member.setViewportSize({ width: 390, height: 844 });
    await member.goto("/writing/new", { waitUntil: "load" });
    await choose(member.getByRole("radio", { name: /^Persuasive/ }));
    await member.getByRole("textbox", { name: /^Title/ }).fill(title);
    await member.getByRole("button", { name: "Start writing", exact: true }).click();
    await expect(member).toHaveURL(new RegExp(`/writing/${UUID}$`));
    draftId = lastSegment(member);
    const editor = member.getByRole("textbox", { name: "Your draft", exact: true });
    await expect(saved).toBeVisible();
    expect(await member.evaluate(() => window.scrollY)).toBe(0);
    await member.setViewportSize({ width: 1280, height: 900 });
    await editor.fill(text);
    await expect(saved).toBeVisible();
    await member.reload({ waitUntil: "load" });
    await expect(editor).toHaveValue(text);
    // Not even a leader can open a private draft.
    await expectUnavailable(leader, `/writing/${draftId}`, "This draft isn't available", title);

    await expect(saved).toBeVisible();
    await activate(member.getByRole("button", { name: "Ask for feedback", exact: true }));
    const share = member.getByRole("dialog", { name: "Ask for feedback?" });
    await share.getByRole("textbox", { name: /^What should readers look for/ }).fill("Is my last sentence clear?");
    await share.getByRole("button", { name: "Share this version", exact: true }).click();
    await expect(share).toBeHidden();
    const sharing = member.getByRole("region", { name: "Sharing" });
    await expect(sharing.getByText(/^Version 1 is (waiting for approval|with readers)$/)).toBeVisible();
    await captureLayouts(member, info, "writing");
    if (await sharing.getByText("Version 1 is waiting for approval").count()) {
      await expectUnavailable(alumni, `/writing/review/${draftId}`, "This draft isn't shared right now", title);
      await leader.goto("/admin/moderation?type=writing_share", { waitUntil: "load" });
      const card = leader.getByRole("listitem").filter({ hasText: title });
      await card.getByRole("button", { name: /^Approve/ }).click();
      await expect(card).toHaveCount(0);
    }

    await alumni.goto("/writing/review", { waitUntil: "load" });
    await alumni.getByRole("link", { name: title }).first().click();
    await expect(alumni).toHaveURL(new RegExp(`/writing/review/${draftId}`));
    await alumni.getByRole("textbox", { name: "Glow", exact: true }).fill("The bell in the first lines. I could hear it.");
    await alumni.getByRole("textbox", { name: "Grow", exact: true }).fill("Tell us who would write the menu.");
    await alumni.getByRole("textbox", { name: "One question", exact: true }).fill(question);
    await captureLayouts(alumni, info, "writing-review");
    await alumni.getByRole("button", { name: "Send my feedback", exact: true }).click();
    await expect(alumni.getByRole("button", { name: "Change my feedback", exact: true })).toBeVisible();
    await leader.goto(`/writing/review/${draftId}`, { waitUntil: "load" });
    await expect(leader.getByText(question)).toBeVisible();
    const approve = leader.getByRole("button", { name: "Approve", exact: true });
    if (await approve.count()) {
      await approve.first().click();
      await expect(approve).toHaveCount(0);
    }

    await member.goto("/hub", { waitUntil: "load" });
    await member.getByRole("region", { name: "On your desk", exact: true }).getByRole("link", { name: /of feedback on your writing/ }).click();
    await expect(member).toHaveURL(new RegExp(`/writing/${draftId}`));
    await expect(member.getByText(question)).toBeVisible();
    await captureLayouts(member, info, "writing-feedback");

    await sharing.getByRole("button", { name: "Take it back", exact: true }).click();
    await confirm(member, "Take this piece back?", "Take it back");
    await expect(sharing).toHaveCount(0);
    // The reader's own notification about their feedback still names the piece. The piece itself is private again.
    await expectUnavailable(alumni, `/writing/review/${draftId}`, "This draft isn't shared right now", text.slice(0, 48));
    await deleteDraft(member, draftId!);
    draftId = undefined;
  });

  test("only the advisor sees insights and downloads the member report", async ({}, info) => {
    await admin.goto("/admin/insights", { waitUntil: "load" });
    await expect(admin.getByRole("heading", { name: "Active members per week" })).toBeVisible();
    await expect(admin.locator("main")).not.toContainText("member_demo");
    await captureLayouts(admin, info, "insights");

    const report = await admin.request.get("/admin/insights/members.csv");
    expect(report.status()).toBe(200);
    expect(report.headers()["content-type"]).toContain("text/csv");
    expect(report.headers()["cache-control"]).toContain("no-store");
    const csv = await report.text();
    expect(csv).toContain("Display name,Username,Role");
    expect(csv).toContain("member_demo");
    expect(csv).not.toContain("@");
    expect((await leader.request.get("/admin/insights/members.csv")).status()).toBe(403);
    await leader.goto("/admin", { waitUntil: "load" });
    await expect(leader.getByRole("navigation", { name: "Admin console" }).getByRole("link", { name: "Insights" })).toHaveCount(0);
  });

  test("the public site opens courses, events and news to everyone", async ({ browser }, info) => {
    const context = await browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    try {
      const visitor = await context.newPage();
      await visitor.goto("/", { waitUntil: "load" });
      await expect(visitor.getByRole("region", { name: "Start learning today" }).getByRole("link", { name: "Public Speaking 101" })).toBeVisible();
      await captureLayouts(visitor, info, "home");
      const nav = visitor.getByRole("navigation", { name: "Main" });
      for (const [label, path] of [["Courses", "/courses"], ["Events", "/events"], ["News", "/news"]] as const) {
        await nav.getByRole("link", { name: label, exact: true }).click();
        await expect(visitor).toHaveURL(new RegExp(`${path}$`));
        await expect(visitor.getByRole("heading", { level: 1 })).toBeVisible();
      }
      const sitemap = await (await visitor.request.get("/sitemap.xml")).text();
      expect(sitemap).toContain("/courses/public-speaking-101</loc>");
      const calendar = await visitor.request.get("/calendar.ics");
      expect(calendar.status()).toBe(200);
      expect((await calendar.text()).match(/BEGIN:VEVENT/g)?.length ?? 0).toBeGreaterThanOrEqual(listMeetingDates().length);
      expect((await visitor.request.get("/api/health/live")).status()).toBe(200);
      expect((await visitor.request.get("/api/search?q=speech")).status()).toBe(401);
    } finally {
      await context.close();
    }
  });
});
