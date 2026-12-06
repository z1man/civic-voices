import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpeechTimer } from "../components/speech-timer";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (document as unknown as Record<string, unknown>).fullscreenElement;
  delete (document as unknown as Record<string, unknown>).exitFullscreen;
});

describe("speech timer controls", () => {
  it("catches up after a suspended tab, pauses, resumes, resets, and clears its interval", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const view = render(<SpeechTimer />);
    fireEvent.click(screen.getByRole("button", { name: "Start speaking" }));
    act(() => {
      vi.setSystemTime(91_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByRole("timer").textContent).toBe("01:30");
    expect(screen.getByRole("status").textContent).toContain("Yellow");
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByRole("timer").textContent).toBe("01:30");
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(screen.getByRole("status").textContent).toContain("Red");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("timer").textContent).toBe("00:00");
    fireEvent.click(screen.getByRole("button", { name: "Start speaking" }));
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows explicit feedback when fullscreen is unavailable or rejected", async () => {
    render(<SpeechTimer />);
    fireEvent.click(screen.getByRole("button", { name: "Projector / fullscreen" }));
    expect(screen.getByRole("alert").textContent).toContain("isn't supported");
    const container = screen.getByRole("button", { name: "Projector / fullscreen" }).closest(".space-y-6") as HTMLDivElement;
    Object.defineProperty(container, "requestFullscreen", { configurable: true, value: vi.fn().mockRejectedValue(new Error("Denied")) });
    Object.defineProperty(document, "exitFullscreen", { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Projector / fullscreen" })); });
    expect(screen.getByRole("alert").textContent).toContain("didn't allow");
    expect(screen.getByRole("button", { name: "Start speaking" })).toBeTruthy();
  });

  it("exits only its own fullscreen element on unmount", async () => {
    const view = render(<SpeechTimer />);
    const container = screen.getByRole("button", { name: "Projector / fullscreen" }).closest(".space-y-6") as HTMLDivElement;
    const exit = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exit });
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: container });
    act(() => { document.dispatchEvent(new Event("fullscreenchange")); });
    expect(screen.getByRole("button", { name: "Exit fullscreen" })).toBeTruthy();
    view.unmount();
    expect(exit).toHaveBeenCalledTimes(1);
  });
});
