import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSearchQuery } from "@/lib/search/types";
import { guideEntries } from "@/modules/guide/service";
import { matchPages, quickActions } from "@/modules/search/pages";
import { helpFor, parseTopic, searchHelp } from "../help";

const viewer = (role: "admin" | "leader" | "member" | "guest") => ({ role, banned: false, consentStatus: "not_required" }) as const;

/** Every static page, as the address people see ("(app)/hub/page.tsx" → "/hub"). */
const PAGES = new Set(
  readdirSync(path.resolve("src/app"), { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /(^|\/)page\.tsx$/.test(file))
    .map((file) => `/${file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")).join("/")}`),
);

describe("help", () => {
  it("shows leader topics to leaders and advisor topics to the advisor only", () => {
    const groups = (role: "admin" | "leader" | "member") => helpFor(viewer(role)).map((group) => group.id);
    expect(groups("member")).not.toContain("leaders");
    expect(groups("leader")).toContain("leaders");
    expect(groups("leader")).not.toContain("advisor");
    expect(groups("admin")).toEqual(expect.arrayContaining(["leaders", "advisor"]));
    expect(parseTopic("invite", helpFor(viewer("member")))).toBeNull();
  });

  it("only links to pages that exist, like the palette's quick actions", () => {
    const admin = viewer("admin");
    const links = [...helpFor(admin).flatMap((group) => group.topics.flatMap((topic) => topic.links ?? [])), ...quickActions(admin)];
    for (const { href } of links) expect(PAGES.has(href.split(/[?#]/)[0]), href).toBe(true);
  });

  it("leads from every answer to a task of the user guide", () => {
    const tasks = new Set(guideEntries().map((entry) => entry.href));
    for (const topic of helpFor(viewer("admin")).flatMap((group) => group.topics)) expect(tasks.has(`/guide/${topic.guide}`), topic.id).toBe(true);
  });

  it("finds a topic by the words a student would type, question matches first", () => {
    const find = (text: string) => searchHelp(viewer("member"), parseSearchQuery(text)!).map(({ topic }) => topic.id);
    expect(find("homework")[0]).toBe("turn-in");
    expect(find("forgot password")[0]).toBe("forgot-password");
    expect(find("certificate")[0]).toBe("certificate");
    expect(find("invite")).not.toContain("invite"); // the advisor's topic
    expect(matchPages(viewer("member"), parseSearchQuery("help")!)[0].href).toBe("/hub/help");
  });
});
