import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getItem, PATCH as patchItem } from "@/app/api/agent/feedback/[number]/route";
import { POST as postReply } from "@/app/api/agent/feedback/[number]/replies/route";
import { GET as listItems } from "@/app/api/agent/feedback/route";
import { GET as listUpdates, POST as postUpdate } from "@/app/api/agent/updates/route";
import { auditLog, notifications } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { AGENT_TOKEN_HASH_ENV, sha256Hex } from "../agent";
import { createFeedback } from "../mutations";
import { feedbackItems, feedbackReplies, feedbackUpdates } from "../schema";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const t = setupTestDb();
const TOKEN = "test-agent-token-0123456789abcdef";

beforeEach(() => {
  process.env[AGENT_TOKEN_HASH_ENV] = sha256Hex(TOKEN);
});
afterEach(() => {
  delete process.env[AGENT_TOKEN_HASH_ENV];
});

function request(path: string, init: RequestInit & { token?: string | null } = {}) {
  const { token = TOKEN, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (rest.body) headers.set("content-type", "application/json");
  return new Request(`http://localhost:3000${path}`, { ...rest, headers });
}
const params = (number: string) => ({ params: Promise.resolve({ number }) });
const json = (body: unknown) => JSON.stringify(body);

async function seedItem() {
  const author = await createTestUser(t.db, { username: "jordan_r", displayName: "Jordan R." });
  const item = await createFeedback(author, {
    kind: "bug", body: "The live quiz podium overlaps the button on my phone.", includeContext: true, pagePath: "/live", viewport: "390x844",
  }, { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)", appVersion: "abc123" });
  return { author, number: item.number };
}

describe("agent API access", () => {
  it("does not exist until a token hash is configured", async () => {
    delete process.env[AGENT_TOKEN_HASH_ENV];
    const response = await listItems(request("/api/agent/feedback"));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("rejects wrong tokens and stops guessing after ten failures", async () => {
    for (let i = 0; i < 10; i += 1) {
      const response = await listItems(request("/api/agent/feedback", { token: `wrong-token-${i}-0123456789` }));
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain("Bearer");
    }
    expect((await listItems(request("/api/agent/feedback", { token: null }))).status).toBe(429);
    expect((await listItems(request("/api/agent/feedback"))).status).toBe(429);
  });
});

describe("agent API feedback", () => {
  it("lists and shows feedback with pseudonymous authors only", async () => {
    const { number } = await seedItem();
    const list = await listItems(request("/api/agent/feedback?status=needs-reply"));
    expect(list.status).toBe(200);
    const listText = await list.text();
    expect(listText).not.toMatch(/jordan/i);
    const { items } = JSON.parse(listText);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ number, kind: "bug", status: "new", needsReply: true, pagePath: "/live" });
    expect(items[0].author.alias).toMatch(/^member-[0-9a-f]{6}$/);

    const detail = await getItem(request(`/api/agent/feedback/${number}`), params(String(number)));
    const detailText = await detail.text();
    expect(detailText).not.toMatch(/jordan/i);
    const { item } = JSON.parse(detailText);
    expect(item.author.alias).toBe(items[0].author.alias);
    expect(item.body).toContain("podium overlaps");
    expect(item.context).toMatchObject({ viewport: "390x844", appVersion: "abc123" });
    expect((await getItem(request("/api/agent/feedback/999"), params("999"))).status).toBe(404);
    expect((await getItem(request("/api/agent/feedback/abc"), params("abc"))).status).toBe(404);
  });

  it("never reveals a username through the page path, even for rows stored unredacted", async () => {
    const author = await createTestUser(t.db, { username: "jordan_r", displayName: "Jordan R." });
    const fresh = await createFeedback(author, {
      kind: "bug", body: "My profile page shows the wrong badge count.", includeContext: true, pagePath: "/u/jordan_r",
    });
    const legacy = await createFeedback(author, { kind: "bug", body: "The profile banner overlaps on tablets.", includeContext: true, pagePath: "/hub" });
    await t.db.update(feedbackItems).set({ pagePath: "/u/jordan_r/badges" }).where(eq(feedbackItems.number, legacy.number));

    const text = await (await listItems(request("/api/agent/feedback?status=all"))).text();
    expect(text).not.toMatch(/jordan/i);
    const paths = JSON.parse(text).items.map((item: { pagePath: string }) => item.pagePath).sort();
    expect(paths).toEqual(["/u/[username]", "/u/[username]/badges"]);
    const detail = await (await getItem(request(`/api/agent/feedback/${fresh.number}`), params(String(fresh.number)))).text();
    expect(detail).not.toMatch(/jordan/i);
  });

  it("replies and changes status as the labeled AI dev assistant", async () => {
    const { author, number } = await seedItem();
    const created = await postReply(
      request(`/api/agent/feedback/${number}/replies`, { method: "POST", body: json({ body: "Thanks! I can reproduce it and I'm fixing the layout.", status: "in_progress" }) }),
      params(String(number)),
    );
    expect(created.status).toBe(201);
    const { item } = await created.json();
    expect(item.status).toBe("in_progress");
    expect(item.replies).toEqual([expect.objectContaining({ from: "agent", internal: false, statusTo: "in_progress" })]);

    const [reply] = await t.db.select().from(feedbackReplies);
    expect(reply).toMatchObject({ authorKind: "agent", authorId: null });
    const [notice] = await t.db.select().from(notifications).where(eq(notifications.userId, author.id));
    expect(notice).toMatchObject({ type: "feedback_reply", href: `/feedback/${number}` });
    expect(notice.title).toContain("AI dev assistant");
    const [entry] = await t.db.select().from(auditLog).where(eq(auditLog.action, "feedback.replied"));
    expect(entry).toMatchObject({ actorId: null, meta: { number, by: "agent", status: "in_progress" } });

    const patched = await patchItem(
      request(`/api/agent/feedback/${number}`, { method: "PATCH", body: json({ status: "done", note: "The fix is live — thanks for reporting it!" }) }),
      params(String(number)),
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).item.status).toBe("done");

    const invalid = await patchItem(request(`/api/agent/feedback/${number}`, { method: "PATCH", body: json({ status: "shipped" }) }), params(String(number)));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toBe("Choose a status.");
    const badJson = await postReply(request(`/api/agent/feedback/${number}/replies`, { method: "POST", body: "{nope" }), params(String(number)));
    expect(badJson.status).toBe(400);
    const missing = await postReply(request("/api/agent/feedback/999/replies", { method: "POST", body: json({ body: "Hello" }) }), params("999"));
    expect(missing.status).toBe(404);
  });

  it("drafts updates that only an admin can publish", async () => {
    const { number } = await seedItem();
    const created = await postUpdate(request("/api/agent/updates", {
      method: "POST",
      body: json({ id: crypto.randomUUID(), title: "Podium fits on phones", body: "The live quiz podium no longer covers the buttons.", kind: "fixed", items: [number] }),
    }));
    expect(created.status).toBe(201);
    const { update } = await created.json();
    expect(update).toMatchObject({ status: "draft", authorKind: "agent", kind: "fixed", items: [expect.objectContaining({ number })] });
    expect(await t.db.select().from(feedbackUpdates)).toHaveLength(1);

    const listed = await (await listUpdates(request("/api/agent/updates"))).json();
    expect(listed.updates.map((row: { id: string }) => row.id)).toEqual([update.id]);
    const invalid = await postUpdate(request("/api/agent/updates", { method: "POST", body: json({ title: "Hi", body: "Too short", kind: "new" }) }));
    expect(invalid.status).toBe(400);
  });
});
