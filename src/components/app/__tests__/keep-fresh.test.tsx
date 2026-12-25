// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RefreshAt } from "@/components/shared/refresh-at";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { useUnsavedChanges } from "@/components/shared/unsaved-guard";
import { CHECK_EVERY_MS, KeepFresh, LEAST_GAP_MS } from "../keep-fresh";

const nav = vi.hoisted(() => ({ refresh: vi.fn(), pathname: "/hub" }));
vi.mock("next/navigation", () => ({ useRouter: () => nav, usePathname: () => nav.pathname }));

let current = "first";
let release = "";
const ask = vi.fn(async () => Response.json({ state: current, release }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", ask);
  Object.assign(nav, { pathname: "/hub" });
  nav.refresh.mockClear();
  ask.mockClear();
  current = "first";
  release = "";
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.release;
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it("refreshes the page once when something changed for this account", async () => {
  const { rerender } = render(<KeepFresh state="first" />);
  await wait(CHECK_EVERY_MS);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(nav.refresh).not.toHaveBeenCalled();

  current = "a new notification";
  await wait(CHECK_EVERY_MS);
  expect(nav.refresh).toHaveBeenCalledTimes(1);
  // The refresh didn't get through: asking again and again wouldn't help.
  await wait(CHECK_EVERY_MS);
  expect(nav.refresh).toHaveBeenCalledTimes(1);

  rerender(<KeepFresh state="a new notification" />);
  current = "first";
  await wait(CHECK_EVERY_MS);
  expect(nav.refresh).toHaveBeenCalledTimes(2);
});

it("asks on a new page and when the tab comes back, but not twice in a few seconds", async () => {
  const { rerender } = render(<KeepFresh state="first" />);
  nav.pathname = "/forum";
  rerender(<KeepFresh state="first" />);
  await wait(0);
  expect(ask).not.toHaveBeenCalled();

  await wait(LEAST_GAP_MS);
  nav.pathname = "/qa";
  rerender(<KeepFresh state="first" />);
  await wait(0);
  expect(ask).toHaveBeenCalledTimes(1);

  await wait(LEAST_GAP_MS);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await wait(0);
  expect(ask).toHaveBeenCalledTimes(2);
});

it("shows the second new notification, too, after the first one was read", async () => {
  const { rerender } = render(<KeepFresh state="nothing new" />);
  for (const times of [1, 2]) {
    current = "one unread";
    await wait(CHECK_EVERY_MS);
    expect(nav.refresh).toHaveBeenCalledTimes(times);
    rerender(<KeepFresh state="one unread" />);
    rerender(<KeepFresh state="nothing new" />);
  }
});

function Editor() {
  useUnsavedChanges(true);
  return null;
}

it("never refreshes when that could load the whole page: unsaved text, no connection, a newer release", async () => {
  current = "one unread";
  document.documentElement.dataset.release = "";
  const editor = render(<><KeepFresh state="nothing new" /><RefreshEvery seconds={20} /><Editor /></>);
  await wait(CHECK_EVERY_MS);
  expect(ask).not.toHaveBeenCalled();
  editor.unmount();

  render(<><KeepFresh state="nothing new" /><RefreshEvery seconds={20} /></>);
  document.documentElement.dataset.release = "older";
  release = "newer";
  await wait(CHECK_EVERY_MS);
  ask.mockRejectedValue(new TypeError("Failed to fetch"));
  await wait(CHECK_EVERY_MS);
  expect(ask.mock.calls.length).toBeGreaterThan(4);
  expect(nav.refresh).not.toHaveBeenCalled();
  ask.mockImplementation(async () => Response.json({ state: current, release }));
});

it("keeps up on a page that doesn't know its release, such as the one for a wrong address", async () => {
  release = "any";
  current = "one unread";
  render(<KeepFresh state="nothing new" />);
  await wait(CHECK_EVERY_MS);
  expect(nav.refresh).toHaveBeenCalledTimes(1);
});

it("doesn't let unsaved text stop what a whole room looks at", async () => {
  const at = new Date(Date.now() + 1000).toISOString();
  render(<><RefreshAt at={at} /><Editor /></>);
  await wait(60_000);
  expect(nav.refresh).not.toHaveBeenCalled();
  render(<RefreshAt at={at} whileTyping />);
  await wait(3000);
  expect(nav.refresh).toHaveBeenCalledTimes(1);
});

it("waits for check-in only around the meeting", async () => {
  const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  render(<RefreshEvery seconds={20} start={at(90)} end={at(150)} />);
  await wait(29 * 60_000);
  expect(ask).not.toHaveBeenCalled();
  await wait(2 * 60_000);
  expect(nav.refresh.mock.calls.length).toBeGreaterThan(1);
  await wait(120 * 60_000);
  nav.refresh.mockClear();
  await wait(60_000);
  expect(nav.refresh).not.toHaveBeenCalled();
});
