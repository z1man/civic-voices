import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createIdeaAction, duplicateEventAction, publishEventAction, restoreEventAction, voteForIdeaAction } from "../actions";
import { VoteButton } from "../components/idea-controls";
import { IdeaForm } from "../components/idea-form";
import { DuplicateEvent, PublishDialog, RestoreEvent } from "../components/staff/event-actions";
import { EditorContext } from "../components/staff/form";

vi.mock("../actions", () => ({
  createIdeaAction: vi.fn(),
  duplicateEventAction: vi.fn(),
  publishEventAction: vi.fn(),
  restoreEventAction: vi.fn(),
  updateIdeaAction: vi.fn(),
  voteForIdeaAction: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const conflict = { ok: false as const, error: "Someone else changed this event.", fieldErrors: { version: ["conflict"] } };

describe("without a connection", () => {
  it("a vote is taken back with a message, and the page stays", async () => {
    vi.mocked(voteForIdeaAction).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<VoteButton ideaId="idea-1" title="Debate night" votes={2} voted={false} />);
    const vote = screen.getByRole("button", { name: "I'd go: Debate night" });
    fireEvent.click(vote);
    expect(vote.getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Your vote wasn't saved. Please try again."));
    await waitFor(() => expect(vote.getAttribute("aria-pressed")).toBe("false"));
    expect(screen.getByText("2 people would go")).toBeTruthy();
  });

  it("an idea that couldn't be sent is still in the form", async () => {
    vi.mocked(createIdeaAction).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<IdeaForm />);
    const title = screen.getByLabelText("What should we do?") as HTMLInputElement;
    fireEvent.change(title, { target: { value: "A visit to the city council" } });
    fireEvent.submit(title.form!);
    await screen.findByText("That didn't go through. Check your connection, then try again.");
    expect(title.value).toBe("A visit to the city council");
  });
});

describe("the editor and the actions next to it", () => {
  const publishDialog = (onLoadLatest: () => void) => (
    <PublishDialog
      open
      onOpenChange={() => {}}
      eventId="event-1"
      version={3}
      title="Debate night"
      audience="public"
      over={false}
      signUpsClosed={false}
      onLoadLatest={onLoadLatest}
    />
  );

  it("publishing names the version in the form, and offers the newer one when there is one", async () => {
    vi.mocked(publishEventAction).mockResolvedValue(conflict);
    const onLoadLatest = vi.fn();
    render(publishDialog(onLoadLatest));
    click("Publish event");
    fireEvent.click(await screen.findByRole("button", { name: "Load the latest version" }));
    expect(publishEventAction).toHaveBeenCalledWith({ eventId: "event-1", version: 3, notify: true });
    expect(onLoadLatest).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Publish event" })).toBeNull();
  });

  it("restoring is for the text in the editor, even after the page brought newer data", async () => {
    vi.mocked(restoreEventAction).mockResolvedValue(conflict);
    render(
      <EditorContext value={{ version: 3, dirty: false }}>
        <RestoreEvent eventId="event-1" version={4} title="Debate night" people={2} over={false} />
      </EditorContext>,
    );
    click("Restore event");
    fireEvent.click(await screen.findByRole("button", { name: "Restore event" }));
    await waitFor(() => expect(restoreEventAction).toHaveBeenCalledWith({ eventId: "event-1", version: 3 }));
  });

  it("duplicating asks first while there are unsaved changes", async () => {
    vi.mocked(duplicateEventAction).mockResolvedValue({ ok: true, data: { id: "event-2" } });
    const { rerender } = render(<EditorContext value={{ version: 1, dirty: true }}><DuplicateEvent eventId="event-1" /></EditorContext>);
    click("Duplicate");
    await screen.findByRole("alertdialog", { name: "Duplicate without your changes?" });
    expect(duplicateEventAction).not.toHaveBeenCalled();
    click("Keep editing");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    click("Duplicate");
    fireEvent.click(await screen.findByRole("button", { name: "Duplicate anyway" }));
    await waitFor(() => expect(duplicateEventAction).toHaveBeenCalledTimes(1));

    rerender(<EditorContext value={{ version: 1, dirty: false }}><DuplicateEvent eventId="event-1" /></EditorContext>);
    click("Duplicate");
    await waitFor(() => expect(duplicateEventAction).toHaveBeenCalledTimes(2));
  });
});
