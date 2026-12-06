import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/live/[sessionId]/route";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { createSession, joinSession } from "../mutations";
import { getLiveSession } from "../queries";
import { createQuiz } from "./fixtures";

vi.mock("@/lib/auth/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn() }));

const t = setupTestDb();

beforeEach(() => {
  vi.mocked(getCurrentUser).mockReset();
  vi.mocked(rateLimit).mockResolvedValue({ ok: true, remaining: 239, retryAfterSec: 0 });
});

function poll(sessionId = crypto.randomUUID(), query = "") {
  return GET(new Request(`http://localhost:3000/api/live/${sessionId}${query}`), {
    params: Promise.resolve({ sessionId }),
  });
}

describe("authenticated live polling", () => {
  it("returns no-store JSON 401, never an HTML sign-in redirect", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await poll();
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.has("location")).toBe(false);
    expect(await response.json()).toHaveProperty("error");
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it.each(["banned", "mustChangePassword"] as const)("blocks %s accounts independently", async (flag) => {
    const viewer = await createTestUser(t.db, { [flag]: true });
    vi.mocked(getCurrentUser).mockResolvedValue(viewer);
    const response = await poll();
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toContain("no-store");
    if (flag === "mustChangePassword") expect(await response.json()).toHaveProperty("code", "password_change_required");
  });

  it("authorizes membership and projector ownership without leaking private payloads", async () => {
    const host = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const quiz = await createQuiz(t.db, host);
    const { sessionId } = await createSession(host, { quizId: quiz.id, timeLimitSeconds: 30 });
    vi.mocked(getCurrentUser).mockResolvedValue(member);
    expect((await poll(sessionId)).status).toBe(403);
    const lobby = await getLiveSession(host, sessionId);
    if (lobby.role !== "host") throw new Error("Expected a host lobby.");
    await joinSession(member, { pin: lobby.pin });
    const response = await poll(sessionId);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ role: "player", question: null, reveal: null });
    for (const privateKey of ["snapshot", "participants", "pin", "email"]) expect(body).not.toHaveProperty(privateKey);
    expect((await poll(sessionId, "?projector=1")).status).toBe(403);
    vi.mocked(getCurrentUser).mockResolvedValue(host);
    const projected = await poll(sessionId, "?projector=1");
    expect(projected.status).toBe(200);
    const publicBody = await projected.json();
    expect(publicBody).toHaveProperty("role", "projector");
    expect(publicBody).not.toHaveProperty("participants");
    expect(publicBody).not.toHaveProperty("own");
  });

  it("uses JSON 404/429 responses and a bounded retry hint", async () => {
    const viewer = await createTestUser(t.db);
    vi.mocked(getCurrentUser).mockResolvedValue(viewer);
    expect((await poll("not-a-room")).status).toBe(404);
    expect((await poll()).status).toBe(404);
    vi.mocked(rateLimit).mockResolvedValue({ ok: false, retryAfterSec: 20, remaining: 0 });
    const response = await poll();
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("20");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
