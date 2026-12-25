import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../service";
import type { GuideTask } from "../types";

const files = (directory: string) => readdirSync(path.resolve(directory), { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));

/** Every static page, as the address people see. */
const PAGES = new Set(
  files("src/app")
    .filter((file) => /(^|\/)page\.tsx$/.test(file))
    .map((file) => `/${file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")).join("/")}`),
);

/** Text as people read it: no entities, plain quotes, single spaces. */
const readable = (text: string) =>
  text
    .replace(/&apos;|&#39;|&rsquo;|&lsquo;|[‘’]/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;|[“”]/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

/** The source of every screen. Words in bold have to be somewhere in it. */
const SCREENS = readable(
  files("src")
    .filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__") && !file.startsWith("modules/guide/"))
    .map((file) => readFileSync(path.resolve("src", file), "utf8"))
    .join("\n"),
);

/** Words on the reader's keyboard or in their browser, not on our screens. */
const ELSEWHERE = new Set(["Ctrl + K", "⌘ K", "Add to Home Screen", "Install app", "Install and create shortcut", "Install"]);

const labelsIn = (texts: readonly string[]) => [...new Set(texts.flatMap((text) => [...text.matchAll(/\*\*(.+?)\*\*/g)].map((match) => readable(match[1]))))];
const textsOf = (task: GuideTask) => [task.intro ?? "", ...(task.steps ?? []), ...(task.checklist ?? []), task.result ?? "", ...(task.notes ?? [])];

/** Links inside the texts: to a page, or to another part of the guide. */
const linksIn = (texts: readonly string[]) => texts.flatMap((text) => [...text.matchAll(/\]\((\/[^)]*)\)/g)].map((match) => match[1]));

const ADDRESSES = new Set(
  CHAPTERS.flatMap((chapter) => [
    `/guide/${chapter.id}`,
    ...chapter.sections.flatMap((section) => [section.id, ...section.tasks.map((task) => `${section.id}#${task.id}`)].map((topic) => `/guide/${chapter.id}/${topic}`)),
  ]),
);

const TOPICS = CHAPTERS.flatMap((chapter) => chapter.sections.map((section) => ({ name: `${chapter.id}-${section.id}`, chapter, section })));

describe("the guide as a whole", () => {
  it("has unique addresses, and every shortcut leads somewhere", () => {
    expect(new Set(TOPICS.map(({ name }) => name)).size).toBe(TOPICS.length);
    for (const chapter of CHAPTERS) {
      const anchors = new Set(chapter.sections.flatMap((section) => [section.id, ...section.tasks.map((task) => `${section.id}#${task.id}`)]));
      for (const { topic } of chapter.start) expect(anchors.has(topic), `${chapter.id}: ${topic}`).toBe(true);
      const before = [chapter, ...chapter.sections].map((part) => part.before ?? "");
      for (const label of labelsIn(before)) expect(SCREENS.includes(label), `${chapter.id}: ${label}`).toBe(true);
      for (const href of linksIn(before)) expect(ADDRESSES.has(href) || PAGES.has(href), href).toBe(true);
      // "/guide/students/print" is the printable version.
      expect(chapter.sections.map((section) => section.id)).not.toContain("print");
    }
  });
});

describe.each(TOPICS)("$name", ({ name, chapter, section }) => {
  const spec = path.resolve("e2e/guide", `${name}.spec.ts`);
  const [helpers = "", ...walks] = (existsSync(spec) ? readFileSync(spec, "utf8") : "").split(/\nwalk\(/);
  const walkOf = (task: GuideTask) => walks.find((source) => source.startsWith(`"${task.id}"`));

  it("is complete: titles, steps and links to pages that exist", () => {
    expect(section.tasks.length).toBeGreaterThan(0);
    expect(new Set(section.tasks.map((task) => task.id)).size).toBe(section.tasks.length);
    for (const task of section.tasks) {
      expect(task.intro || task.steps || task.checklist, `${task.id} says something`).toBeTruthy();
      if (task.steps) expect(task.steps.length, `${task.id}: steps`).toBeLessThanOrEqual(7);
      for (const href of [...(task.links ?? []).map((link) => link.href), ...linksIn(textsOf(task))]) {
        expect(ADDRESSES.has(href) || PAGES.has(href.split(/[?#]/)[0]), `${task.id}: ${href}`).toBe(true);
      }
      if (task.picture) expect(task.picture.alt.length, `${task.id}: alt`).toBeGreaterThan(20);
    }
  });

  it("only names buttons and headings that are on the site", () => {
    for (const task of section.tasks) {
      // Words that are put together while the page runs ("Saved at 2:30 PM") are proven by the walk instead.
      const walked = readable(walkOf(task) ?? "");
      for (const label of labelsIn(textsOf(task))) expect(ELSEWHERE.has(label) || SCREENS.includes(label) || walked.includes(label), `${task.id}: “${label}”`).toBe(true);
    }
  });

  it("is carried out in a browser, step by step and with the same words", () => {
    for (const task of section.tasks.filter((item) => item.steps)) {
      const walk = walkOf(task);
      expect(walk, `e2e/guide/${name}.spec.ts has a walk("${task.id}")`).toBeDefined();
      const steps = [...walk!.matchAll(/\bstep\((\d+),/g)].map((match) => Number(match[1]));
      expect(steps, `${task.id}: its steps`).toEqual(task.steps!.map((_, index) => index + 1));
      for (const label of labelsIn(task.steps!)) {
        expect(ELSEWHERE.has(label) || readable(helpers + walk).includes(label), `${task.id}: the walk uses “${label}”`).toBe(true);
      }
    }
  });

  it("uses every picture that was taken for it", () => {
    const source = readFileSync(path.resolve("src/modules/guide/content", chapter.id, `${section.id}.ts`), "utf8");
    // "leaders-courses-" must not claim the pictures of "leaders-courses-more".
    const others = TOPICS.filter((topic) => topic.name !== name && topic.name.startsWith(`${name}-`));
    const taken = files("src/modules/guide/images").filter((file) => file.startsWith(`${name}-`) && !others.some((topic) => file.startsWith(`${topic.name}-`)));
    for (const file of taken) expect(source, file).toContain(`images/${file}"`);
  });
});
