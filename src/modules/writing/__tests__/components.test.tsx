import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { markFeedbackSeenAction, saveReviewAction } from "../actions";
import { DraftEditor } from "../components/draft-editor";
import { FinishedPiece } from "../components/finished-piece";
import { MyReview } from "../components/my-review";
import type { MyDraft, ReceivedReview, ReviewView } from "../queries";

vi.mock("../actions", () => ({
  askForFeedbackAction: vi.fn(),
  deleteDraftAction: vi.fn(),
  deleteReviewAction: vi.fn(),
  finishDraftAction: vi.fn(),
  markFeedbackSeenAction: vi.fn(),
  reopenDraftAction: vi.fn(),
  resolveConflictAction: vi.fn(),
  restoreVersionAction: vi.fn(),
  saveReviewAction: vi.fn(),
  saveVersionAction: vi.fn(),
  sendToBlogAction: vi.fn(),
  takeBackAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/writing", useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const reviewer = { id: "reader-1", username: "reader", displayName: "Rae Reader", avatar: { emoji: "🦊", color: "sun" }, role: "member" } as ReviewView["reviewer"];
const words = { glow: "The first line works.", grow: "Add one number, please.", question: "Who waters the trees?" };
const review = { ...words, id: "review-1", version: 1, createdAt: new Date("2027-01-05T18:00:00Z"), reviewer, isNew: true } as ReceivedReview;

function draft(changes: Partial<MyDraft> = {}): MyDraft {
  return {
    id: crypto.randomUUID(),
    stage: "drafting",
    snapshot: { title: "Shade", body: "Plant trees.", genre: "persuasive", wordTarget: null, revision: 2, wordCount: 2, savedAt: "2027-01-05T18:00:00.000Z" },
    prompt: null,
    share: null,
    held: false,
    versions: [],
    reviews: [],
    finishedAt: null,
    blogHref: null,
    ...changes,
  } as MyDraft;
}

it("keeps rewritten feedback and the reason when the writer shared a newer version meanwhile", async () => {
  const props = { draftId: "11111111-1111-4111-8111-111111111111", writerName: "Wren" };
  const mine = { ...review, status: "published", flags: [], canModerate: false, fingerprint: "x" } as unknown as ReviewView;
  const page = render(<MyReview {...props} version={1} review={mine} />);
  fireEvent.click(screen.getByRole("button", { name: "Change my feedback" }));
  const glow = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Glow" });
  fireEvent.change(glow(), { target: { value: "Ten minutes of careful rewriting." } });

  const reason = "The writer shared a newer version while you were reading.";
  vi.mocked(saveReviewAction).mockResolvedValueOnce({ ok: false, error: reason, newer: true });
  await act(async () => fireEvent.submit(glow().closest("form")!));
  // The answer brings the newer version along, and there is no feedback on that one yet.
  page.rerender(<MyReview {...props} version={2} review={null} />);
  expect(glow().value).toBe("Ten minutes of careful rewriting.");
  expect(screen.getByText(reason)).toBeTruthy();

  vi.mocked(saveReviewAction).mockResolvedValueOnce({ ok: true, data: { id: "review-2", status: "published" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send my feedback" })));
  expect(saveReviewAction).toHaveBeenLastCalledWith({ draftId: props.draftId, version: 2, ...words, glow: "Ten minutes of careful rewriting." });
});

it("counts feedback on a finished piece as read once the writer sees it", () => {
  const finished = draft({ stage: "finished", finishedAt: new Date("2027-01-06T18:00:00Z"), reviews: [review] });
  const page = render(<FinishedPiece draft={finished} blogBlocked={null} initialPanel="versions" />);
  const count = () => screen.getByRole("tab", { name: /^Feedback/ }).textContent;
  expect(count()).toBe("Feedback1 new");
  expect(markFeedbackSeenAction).not.toHaveBeenCalled();
  page.unmount();

  render(<FinishedPiece draft={finished} blogBlocked={null} initialPanel={null} />);
  expect(count()).toBe("Feedback1");
  expect(markFeedbackSeenAction).toHaveBeenCalledExactlyOnceWith(finished.id);
});

it("offers to share again only when readers would get something new", () => {
  const shared = draft({
    stage: "sharing",
    share: { version: 1, status: "published", flags: [], sharedAt: new Date("2027-01-05T18:00:00Z"), focus: "", writing: { title: "Shade", body: "Plant trees.", genre: "persuasive" } },
  });
  render(<DraftEditor draft={shared} sharingBlocked={null} needsApproval={false} initialPanel={null} />, { wrapper: TooltipProvider });
  const offer = () => screen.queryByRole("button", { name: "Share my latest text" });
  fireEvent.click(screen.getAllByRole("button", { name: "Change goal" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "500" }));
  expect(screen.getAllByText("of 500 words")).not.toHaveLength(0);
  expect(offer()).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Kind of writing" }), { target: { value: "speech" } });
  expect(offer()).toBeTruthy();
});
