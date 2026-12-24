import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { saveNoteAction } from "../actions";
import { LessonNotes } from "../components/lesson-notes";
import { TYPING_PAUSE_MS } from "../note-autosave";

vi.mock("../actions", () => ({ saveNoteAction: vi.fn() }));

const save = vi.mocked(saveNoteAction);
const props = { userId: "member-1", lessonId: "11111111-1111-4111-8111-111111111111" };
const saved = (savedAt: string) => ({ ok: true as const, data: { status: "saved" as const, savedAt } });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-05T18:00:00Z") });
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const field = () => screen.getByLabelText<HTMLTextAreaElement>("Notes for this lesson");
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const leavePage = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

it("shows Saving, Saved and a retry message, and asks before leaving with unsaved text", async () => {
  save.mockResolvedValueOnce(saved("2027-01-05T18:00:01.000Z"));
  render(<LessonNotes {...props} initial={null} />);
  expect(screen.getByText("Only you can see your notes")).toBeTruthy();
  type("A first idea");
  expect(screen.getByText("Saving…")).toBeTruthy();
  await wait(TYPING_PAUSE_MS);
  expect(save).toHaveBeenCalledExactlyOnceWith({ lessonId: props.lessonId, account: props.userId, body: "A first idea", basedOn: null }, false);
  expect(screen.getByText("Saved Jan 5, 10:00 AM")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("Note saved.");
  expect(leavePage()).toBe(false);

  save.mockRejectedValueOnce(new Error("offline"));
  type("A first idea, continued");
  fireEvent.blur(field());
  await wait(0);
  expect(screen.getByText("Couldn't save, retrying…")).toBeTruthy();
  expect(field().value).toBe("A first idea, continued");
  save.mockResolvedValue(saved("2027-01-05T18:00:09.000Z"));
  expect(leavePage()).toBe(true);
  await wait(0);
  expect(screen.getByText("Saved Jan 5, 10:00 AM")).toBeTruthy();
});

it("brings back text that wasn't saved before a reload, for the same member only", async () => {
  save.mockRejectedValue(new Error("offline"));
  const first = render(<LessonNotes {...props} initial={null} />);
  type("Typed on the bus");
  first.unmount();
  const other = render(<LessonNotes {...props} userId="member-2" initial={null} />);
  expect(field().value).toBe("");
  other.unmount();
  render(<LessonNotes {...props} initial={null} />);
  expect(field().value).toBe("Typed on the bus");
});

it("keeps the text of the member who opened the page when someone else signs in, and never sends it as theirs", async () => {
  const page = render(<LessonNotes {...props} initial={null} />);
  // Signed out: the proxy redirects the save to the sign-in page.
  save.mockRejectedValueOnce(new Error("An unexpected response was received from the server."));
  vi.mocked(fetch).mockResolvedValueOnce({ type: "opaqueredirect" } as Response);
  type("My private idea");
  await wait(TYPING_PAUSE_MS);
  expect(screen.getByText("Not saved: you're signed out.")).toBeTruthy();

  // Someone else signs in, and the open page is rendered again for them.
  save.mockResolvedValue({ ok: true, data: { status: "other-account" } });
  page.rerender(<LessonNotes {...props} userId="member-2" initial={{ body: "Their note", savedAt: "2027-01-05T17:00:00.000Z" }} />);
  fireEvent.focus(window);
  await wait(600_000);
  expect(screen.getByText("Not saved: this page was opened with another account.")).toBeTruthy();
  expect(field().value).toBe("My private idea");
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.lastCall![0]).toMatchObject({ account: props.userId, body: "My private idea" });
});

it("lets the member choose when the note was changed somewhere else", async () => {
  const note = { body: "From my phone", savedAt: "2027-01-05T17:59:00.000Z" };
  save.mockResolvedValueOnce({ ok: true, data: { status: "conflict", note } });
  render(<LessonNotes {...props} initial={{ body: "Start", savedAt: "2027-01-05T17:00:00.000Z" }} />);
  type("From my laptop");
  await wait(TYPING_PAUSE_MS);
  expect(screen.getByText("You also changed this note somewhere else")).toBeTruthy();
  expect(screen.getByLabelText("The other version").textContent).toBe("From my phone");
  expect(field().value).toBe("From my laptop");
  fireEvent.click(screen.getByRole("button", { name: "Use the other version" }));
  expect(field().value).toBe("From my phone");
  expect(screen.queryByText("You also changed this note somewhere else")).toBeNull();
});
