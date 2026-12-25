import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { fail } from "@/lib/actions";
import { publishPostAction } from "../actions";
import { ReviewActions, type ReviewPanelPost } from "../components/review-actions";

vi.mock("../actions", () => ({ publishPostAction: vi.fn(), restorePostAction: vi.fn(), reviewPostAction: vi.fn(), unpublishPostAction: vi.fn() }));

const post = (version: string): ReviewPanelPost => ({
  id: "p1", title: "Notes from our first meeting", status: "in_review", moderationStatus: "published", flags: [], publicHref: null,
  canReview: true, takedownRequested: false, version,
});
const publish = () => within(screen.getByRole("dialog")).getByRole<HTMLButtonElement>("button", { name: "Publish" });

it("doesn't let a second click publish the new version of a post the reviewer hasn't read", async () => {
  vi.mocked(publishPostAction).mockResolvedValue(fail("The author changed this after you opened it. Read the new version, then decide."));
  const { rerender } = render(<ReviewActions post={post("v1")} canModerate />);
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  fireEvent.click(publish());
  await screen.findByText(/The author changed this/);
  await waitFor(() => expect(publish().disabled).toBe(false)); // the answer is there
  rerender(<ReviewActions post={post("v2")} canModerate />); // the page loaded the new text behind the dialog
  await waitFor(() => expect(publish().disabled).toBe(true));

  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(publish().disabled).toBe(false);
});
