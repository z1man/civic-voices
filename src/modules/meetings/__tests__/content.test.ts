import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { TERM_PLAN } from "@/config/term-plan";
import { loadCourseContent } from "@/modules/learn/content";
import { loadQuizContent } from "@/modules/practice/content";
import { loadLibraryContent } from "@/modules/resources/content";
import { AGENDA_DIR, loadMeetingPlan } from "../content";

const dates = TERM_PLAN.flatMap((unit) => unit.sessions.map((session) => session.date));

it("has an agenda for every planned meeting, and each one fills the hour exactly", () => {
  expect(readdirSync(join(process.cwd(), AGENDA_DIR)).sort()).toEqual(dates.map((date) => `${date}.md`));
  for (const date of dates) {
    const minutes = [...loadMeetingPlan(date).agenda.matchAll(/\((\d+) min\)/g)].reduce((sum, match) => sum + Number(match[1]), 0);
    expect(minutes, date).toBe(60);
  }
});

it("only links to courses, quizzes, collections and pages that exist", async () => {
  const targets = new Set([
    ...["/speech/topics", "/hub/events", "/volunteer/hours"],
    ...(await loadCourseContent()).map((course) => `/learn/${course.slug}`),
    ...loadQuizContent().map((quiz) => `/practice/${quiz.slug}`),
    ...loadLibraryContent().collections.map((collection) => `/resources/collections/${collection.slug}`),
  ]);
  for (const date of dates) {
    const text = readFileSync(join(process.cwd(), AGENDA_DIR, `${date}.md`), "utf8");
    for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) expect(targets.has(href), `${date}: ${href}`).toBe(true);
  }
});
