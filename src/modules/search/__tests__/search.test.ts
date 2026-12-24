import { describe, expect, it, vi } from "vitest";
import { blogPosts, forumCategories, forumPosts, forumThreads, learnCourses, learnLessons, meetingsMeetings, qaQuestions } from "@/db/schema";
import { parseSearchQuery, type SearchSource } from "@/lib/search/types";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { matchActions, matchPages, quickActions } from "../pages";
import { searchSite } from "../queries";

const t = setupTestDb();
const query = (text: string) => parseSearchQuery(text)!;

async function seedContent() {
  const [member, author] = await Promise.all([createTestUser(t.db), createTestUser(t.db)]);
  const [course] = await t.db
    .insert(learnCourses)
    .values({ slug: "debate", title: "Debate basics", summary: "Argue kindly.", description: "Learn to debate.", level: "beginner", pillar: "speak", emoji: "microphone", tone: "coral", status: "published" })
    .returning();
  const checks = [{ id: "c1", prompt: "The secret answer key is marmalade?", choices: ["Yes", "No"], answerIndex: 0, explanation: "marmalade" }];
  await t.db.insert(learnLessons).values([
    { courseId: course.id, slug: "open", title: "Opening a debate", summary: "Start well.", body: "A **rebuttal** answers a point.", minutes: 10, position: 1, status: "published", checks },
    { courseId: course.id, slug: "draft", title: "Rebuttal drills (draft)", summary: "Later.", body: "Not ready.", minutes: 10, position: 2, status: "draft", checks },
  ]);
  const [category] = await t.db.insert(forumCategories).values({ slug: "speech", name: "Speech Practice", description: "Talk.", emoji: "microphone", tone: "coral", sort: 1 }).returning();
  const threads = await t.db
    .insert(forumThreads)
    .values([
      { categoryId: category.id, authorId: author.id, title: "Stage fright tips", body: "Breathe.", status: "published" },
      { categoryId: category.id, authorId: author.id, title: "A pending rebuttal question", body: "Waiting.", status: "pending" },
    ])
    .returning();
  await t.db.insert(forumPosts).values([
    { threadId: threads[0].id, authorId: member.id, body: "Practice your rebuttal out loud.", status: "published" },
    { threadId: threads[0].id, authorId: member.id, body: "A hidden remark about marmalade.", status: "hidden" },
  ]);
  await t.db.insert(qaQuestions).values({ authorId: author.id, title: "How long is a rebuttal?", body: "In a debate.", tags: ["speaking"], status: "published" });
  await t.db.insert(blogPosts).values({ authorId: author.id, title: "My rebuttal story", body: "Draft text.", status: "draft" });
  await t.db.insert(meetingsMeetings).values({ date: "2027-01-05", title: "Club meeting", startsAt: new Date("2027-01-06T00:20:00Z"), endsAt: new Date("2027-01-06T01:20:00Z"), location: "School", agenda: "Rebuttal warm-up", status: "scheduled" });
  return { member };
}

describe("site search", () => {
  it("finds published content across modules and nothing the member couldn't open", async () => {
    const { member } = await seedContent();
    const groups = await searchSite(member, query("rebuttal"), { limit: 5 });
    const titles = Object.fromEntries(groups.map((group) => [group.type, group.results.map((result) => result.title)]));
    expect(titles).toEqual({
      lesson: ["Opening a debate"],
      question: ["How long is a rebuttal?"],
      thread: ["Stage fright tips"], // matched on a published reply
      meeting: ["Club meeting — Tuesday, January 5"],
    });
    expect(groups.find((group) => group.type === "lesson")?.results[0]).toMatchObject({ href: "/learn/debate/open", excerpt: expect.stringContaining("rebuttal") });
  });

  it("never matches quiz answers or hidden replies", async () => {
    const { member } = await seedContent();
    expect(await searchSite(member, query("marmalade"), { limit: 5 })).toEqual([]);
  });

  it("needs every word, treats % and _ literally, and can focus on one kind", async () => {
    const { member } = await seedContent();
    expect(await searchSite(member, query("rebuttal zebra"), { limit: 5 })).toEqual([]);
    expect(await searchSite(member, query("d%b_te"), { limit: 5 })).toEqual([]);
    const focused = await searchSite(member, query("debate"), { limit: 1, type: "course" });
    expect(focused.map((group) => group.type)).toEqual(["course"]);
  });

  it("reports more matches than the limit and survives a broken source", async () => {
    const { member } = await seedContent();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = { id: "1", title: "One", excerpt: null, href: "/one", meta: null, emoji: "books" };
    const sources: SearchSource[] = [
      { type: "broken", label: "Broken", tone: "teal", search: () => Promise.reject(new Error("down")) },
      { type: "many", label: "Many", tone: "teal", search: async (_viewer, _query, limit) => Array.from({ length: limit }, (_, i) => ({ ...result, id: String(i) })) },
    ];
    const groups = await searchSite(member, query("one"), { limit: 2, sources });
    expect(groups).toMatchObject([{ type: "many", hasMore: true }]);
    expect(groups[0].results).toHaveLength(2);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});

describe("pages and quick actions", () => {
  const member = { role: "member", banned: false, consentStatus: "not_required" } as const;
  const admin = { ...member, role: "admin" } as const;

  it("matches pages by name or keyword and keeps staff pages for staff", () => {
    expect(matchPages(member, query("homework")).map((page) => page.href)).toEqual(["/classes"]);
    expect(matchPages(member, query("dark mode")).map((page) => page.href)).toEqual(["/hub/settings"]);
    expect(matchPages(member, query("audit"))).toEqual([]);
    expect(matchPages(admin, query("audit")).map((page) => page.href)).toEqual(["/admin/audit"]);
    expect(matchPages(member, query("farm"))).toEqual([]);
  });

  it("only offers actions the member may take", () => {
    const hrefs = quickActions({ ...member, consentStatus: "pending" }).map((action) => action.href);
    expect(hrefs).toEqual(["/writing/new"]);
    expect(quickActions(admin).map((action) => action.href)).toContain("/admin/classes/new");
    expect(matchActions(admin, query("new event")).map((action) => action.href)).toEqual(["/admin/events/new"]);
    expect(matchActions(member, query("new event"))).toEqual([]);
  });
});
