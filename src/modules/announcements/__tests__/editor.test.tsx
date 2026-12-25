import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { askBeforeLeaving, UnsavedDialog } from "@/components/shared/unsaved-guard";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { SessionUser } from "@/lib/auth/types";
import { saveAnnouncementAction } from "../actions";
import { EditorScreen } from "../components/editor/editor-screen";
import type { StaffPostDetail } from "../queries";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/announcements/new", useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("../actions", () => ({ saveAnnouncementAction: vi.fn() }));
vi.mock("../queries", () => {
  const nobody = { total: 0, byRole: {} };
  return { getAudienceReach: async () => ({ public: nobody, members: nobody, leaders: nobody }) };
});

const save = vi.mocked(saveAnnouncementAction);
const NOW = new Date("2027-01-05T18:00:00Z");
const [A, B] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
const viewer = { id: "leader-1", role: "leader", banned: false, consentStatus: "not_required" } as SessionUser;

const editor = (id: string, post: Partial<StaffPostDetail> | null = null) => EditorScreen({ viewer, id, post: post as StaffPostDetail | null, now: NOW });
/** What the editor needs from the page around it. */
const Shell = ({ children }: { children: React.ReactNode }) => (
  <TooltipProvider>
    {children}
    <UnsavedDialog />
  </TooltipProvider>
);
const show = (screenOf: React.ReactNode) => render(screenOf, { wrapper: Shell });
const title = () => screen.getByLabelText<HTMLInputElement>("Title");
const click = (element: HTMLElement) => act(async () => void fireEvent.click(element));

// Radix measures its controls, which jsdom can't do.
beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("starts empty for another new announcement, instead of carrying text over", async () => {
  const page = show(await editor(A));
  fireEvent.change(title(), { target: { value: "The first one" } });
  page.rerender(await editor(B)); // same page, other ?id=
  expect(title().value).toBe("");
});

it("asks before unsaved text is lost, and only then", async () => {
  show(await editor(A));
  const away = vi.fn();
  expect(askBeforeLeaving(away)).toBe(false);

  fireEvent.change(title(), { target: { value: "Half an idea" } });
  await click(within(screen.getByRole("navigation", { name: /breadcrumb/i })).getByRole("link", { name: "Announcements" }));
  await click(screen.getByRole("button", { name: "Keep editing" }));
  expect([push.mock.calls.length, title().value]).toEqual([0, "Half an idea"]);

  await act(async () => void askBeforeLeaving(away)); // how the search palette leaves
  await click(screen.getByRole("button", { name: "Leave without saving" }));
  expect(away).toHaveBeenCalledOnce();

  fireEvent.change(title(), { target: { value: "" } });
  expect(askBeforeLeaving(away)).toBe(false); // nothing left to lose
});

const live = { id: A, title: "Pick-up", ownSummary: "", body: "North gate.", category: "safety", audience: "members", phase: "live", needsAck: true, version: 3, publishAt: NOW, notifiedAt: NOW, canManage: true } as const;
const saved = { ok: true, data: { id: A, version: 4, phase: "live", created: false } } as const;
const again = () => screen.queryByRole<HTMLButtonElement>("checkbox", { name: "Ask everyone to confirm again" });
const choices = () => save.mock.calls.map(([input]) => input.confirmAgain);

it("offers to ask everyone again once people have confirmed, switched off until someone chooses it", async () => {
  save.mockResolvedValue(saved);
  show(await editor(A, { ...live, stats: { audience: 9, read: 9, acknowledged: 7 } }));
  await click(screen.getByRole("button", { name: "Save changes" }));
  await click(again()!);
  await click(screen.getByRole("button", { name: "Save changes" }));
  expect(choices()).toEqual([false, true]);
});

it("stops and asks when the first people confirm during the edit", async () => {
  save.mockResolvedValue({ ok: true, data: { confirmedMeanwhile: 3 } });
  show(await editor(A, { ...live, stats: { audience: 9, read: 2, acknowledged: 0 } }));
  expect(again()).toBeNull();
  await click(screen.getByRole("button", { name: "Save changes" }));
  const question = () => screen.queryByRole("alertdialog", { name: "Ask everyone to confirm again?" });
  expect(question()?.textContent).toContain("3 people confirmed the earlier text");
  fireEvent.keyDown(question()!, { key: "s", ctrlKey: true }); // saving again isn't an answer
  await act(async () => {});
  expect([choices(), push.mock.calls.length]).toEqual([[undefined, undefined], 0]);

  await click(within(question()!).getByRole("button", { name: "Keep editing" }));
  expect([question(), again()?.getAttribute("aria-checked")]).toEqual([null, "false"]); // from here on the choice stays on screen
  await vi.waitFor(() => expect(document.activeElement).toBe(again()));

  cleanup();
  show(await editor(A, { ...live, stats: { audience: 9, read: 2, acknowledged: 0 } }));
  await click(screen.getByRole("button", { name: "Save changes" }));
  save.mockResolvedValue(saved);
  await click(within(question()!).getByRole("button", { name: "Save and ask again" }));
  expect([choices().at(-1), push.mock.calls.length]).toEqual([true, 1]);
});
