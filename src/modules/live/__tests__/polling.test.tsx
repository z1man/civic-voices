import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLiveSession } from "../components/use-live-session";
import type { LiveSessionView } from "../types";

const initial: LiveSessionView = {
  id: "ee7563b4-b1ce-4e50-a216-f4e3b6c6990c",
  role: "player",
  title: "A conversation together",
  emoji: "high-voltage",
  state: "lobby",
  version: 0,
  questionIndex: -1,
  questionId: null,
  questionCount: 1,
  timeLimitSeconds: 30,
  question: null,
  reveal: null,
  questionStartedAt: null,
  deadline: null,
  serverTime: "2027-01-05T20:00:00.000Z",
  participantCount: 1,
  answeredCount: 0,
  leaderboardEnabled: false,
  podium: [],
  own: { answeredCount: 0, correctCount: 0, score: 0, currentAnswer: null, reward: null },
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(initial.serverTime));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("live polling lifecycle", () => {
  it("coalesces refreshes without overlapping requests and aborts on unmount", async () => {
    let resolve!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>((done) => { resolve = done; }));
    vi.stubGlobal("fetch", fetcher);
    const { result, unmount } = renderHook(() => useLiveSession(initial));
    result.current.refresh();
    result.current.refresh();
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(options.cache).toBe("no-store");
    unmount();
    expect(options.signal?.aborted).toBe(true);
    await act(async () => { resolve(Response.json(initial)); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows a recoverable network error and clears it only after a confirmed response", async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(Response.json({ ...initial, title: "Reconnected room", version: 1 }));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useLiveSession(initial));
    await act(async () => {});
    expect(result.current.issue?.message).toContain("Connection interrupted");
    expect(result.current.view.title).toBe(initial.title);
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(result.current.issue).toBeNull();
    expect(result.current.view.title).toBe("Reconnected room");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("stops automatic polling after an access error but allows an explicit retry", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: "Sign in again" }, { status: 401 }))
      .mockResolvedValue(Response.json(initial));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useLiveSession(initial));
    await act(async () => {});
    expect(result.current.issue).toMatchObject({ blocked: true, linkLabel: "Sign in again" });
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => { result.current.refresh(); });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.current.issue).toBeNull();
  });
});
