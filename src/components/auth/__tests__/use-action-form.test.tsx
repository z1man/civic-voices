import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FormMessage } from "@/components/shared/form-message";
import { askBeforeLeaving, hasUnsavedChanges, UnsavedDialog } from "@/components/shared/unsaved-guard";
import { noAnswerMessage, ok, type ActionResult } from "@/lib/actions";
import { useActionForm } from "../use-action-form";

const nav = vi.hoisted(() => ({ push: vi.fn(), pathname: "/forum/t/1" }));
vi.mock("next/navigation", () => ({ useRouter: () => nav, usePathname: () => nav.pathname }));

afterEach(() => {
  cleanup();
  nav.pathname = "/forum/t/1";
});

type State = ActionResult<undefined> | null;

function ReplyForm({ action }: { action: (previous: State, form: FormData) => Promise<State> }) {
  const { state, formProps } = useActionForm<State>(action, null);
  return (
    <form {...formProps}>
      <input name="name" aria-label="Name" />
      <textarea name="body" aria-label="Reply" />
      <FormMessage result={state} />
      <button type="submit">Send</button>
    </form>
  );
}

it("keeps the page and the typed text when the connection drops, and sends it on the next try", async () => {
  const action = vi.fn<(previous: State, form: FormData) => Promise<State>>().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(ok(undefined, "Sent."));
  const show = vi.fn();
  Element.prototype.scrollIntoView = show; // jsdom doesn't have it
  render(<ReplyForm action={action} />);
  const field = screen.getByLabelText<HTMLTextAreaElement>("Reply");
  fireEvent.change(field, { target: { value: "A long, careful reply" } });
  fireEvent.click(screen.getByText("Send"));
  await screen.findByText("That didn't go through. Check your connection, then try again.");
  expect(field.value).toBe("A long, careful reply");
  await waitFor(() => expect(show.mock.contexts[0]).toBe(screen.getByRole("alert")));

  fireEvent.click(screen.getByText("Send"));
  await screen.findByText("Sent.");
  expect(action.mock.calls[1][1].get("body")).toBe("A long, careful reply");
});

it("asks before a longer text is lost by leaving the page, but not once it's sent", async () => {
  const action = vi.fn<(previous: State, form: FormData) => Promise<State>>().mockResolvedValue(ok(undefined, "Sent."));
  const held: boolean[] = [];
  render(
    <>
      <ReplyForm action={action} />
      <a href="/forum" onClick={(event) => held.push(event.defaultPrevented)}>Forum</a>
      <UnsavedDialog />
    </>,
  );
  const leave = vi.fn();
  const name = screen.getByLabelText("Name");
  fireEvent.change(name, { target: { value: "Maya" } }); // quick to type again
  expect(askBeforeLeaving(leave)).toBe(false);
  fireEvent.change(name, { target: { value: "How do I start a letter to the mayor?" } });
  await act(async () => void expect(askBeforeLeaving(leave)).toBe(true));
  fireEvent.click(await screen.findByRole("button", { name: "Keep editing" }));
  fireEvent.change(name, { target: { value: "" } });

  const reply = screen.getByLabelText<HTMLTextAreaElement>("Reply");
  fireEvent.change(reply, { target: { value: "A long, careful reply" } });
  fireEvent.click(screen.getByText("Forum"));
  fireEvent.click(await screen.findByRole("button", { name: "Keep editing" }));
  // The link hears of both clicks, so it can close its menu. Only the second one is allowed to open the page.
  expect([held, nav.push.mock.calls.length, reply.value]).toEqual([[true], 0, "A long, careful reply"]);
  fireEvent.click(screen.getByText("Forum"));
  fireEvent.click(await screen.findByRole("button", { name: "Leave without saving" }));
  expect(held).toEqual([true, true, false]);
  expect(nav.push).toHaveBeenCalledWith("/forum");

  fireEvent.click(screen.getByText("Send"));
  await screen.findByText("Sent.");
  await waitFor(() => expect(hasUnsavedChanges()).toBe(false));
  expect(askBeforeLeaving(leave)).toBe(false);
});

it("still counts what was typed while a save was on its way, and after one that failed", async () => {
  let answer: (result: State) => void = () => {};
  const action = vi.fn((): Promise<State> => new Promise((resolve) => (answer = resolve)));
  render(<ReplyForm action={action} />);
  const unsaved = () => askBeforeLeaving(() => {}) || hasUnsavedChanges();
  const reply = screen.getByLabelText<HTMLTextAreaElement>("Reply");

  fireEvent.change(reply, { target: { value: "First part." } });
  fireEvent.click(screen.getByText("Send"));
  fireEvent.change(reply, { target: { value: "First part. Second part." } });
  await act(async () => answer(ok(undefined, "Sent.")));
  expect(unsaved()).toBe(true);

  fireEvent.click(screen.getByText("Send"));
  await act(async () => answer({ ok: false, error: "That didn't go through." }));
  expect(unsaved()).toBe(true);
  fireEvent.click(screen.getByText("Send"));
  await act(async () => answer(ok(undefined, "Sent.")));
  expect(unsaved()).toBe(false);
});

it("drops the question when the browser went back anyway", async () => {
  const browser = Object.assign(new EventTarget(), { currentEntry: { key: "here" }, traverseTo: vi.fn(() => ({ finished: Promise.resolve() })) });
  vi.stubGlobal("navigation", browser);
  const page = (
    <>
      <ReplyForm action={vi.fn()} />
      <UnsavedDialog />
    </>
  );
  const { rerender } = render(page);
  const back = (cancelable: boolean) => {
    const event = Object.assign(new Event("navigate", { cancelable }), { navigationType: "traverse", destination: { key: "before" } });
    act(() => void browser.dispatchEvent(event));
    return event.defaultPrevented;
  };
  fireEvent.change(screen.getByLabelText("Reply"), { target: { value: "A long, careful reply" } });
  expect(back(true)).toBe(true);
  expect(screen.queryByText("Leave without saving?")).not.toBeNull();

  // The browser doesn't let a page hold a second Back without a click in between.
  expect(back(false)).toBe(false);
  nav.pathname = "/forum";
  rerender(<UnsavedDialog />);
  expect(screen.queryByText("Leave without saving?")).toBeNull();
  nav.pathname = "/forum/t/1";
  rerender(<UnsavedDialog />);
  expect(screen.queryByText("Leave without saving?")).toBeNull();
  vi.unstubAllGlobals();
});

it("tells people to reload a page from before the last release, and leaves redirects to Next", () => {
  const unknownAction = Object.assign(new Error('Server Action "40ab" was not found on the server.'), { name: "UnrecognizedActionError" });
  expect(noAnswerMessage(unknownAction)).toContain("The site was updated");
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/hub;307;" });
  expect(() => noAnswerMessage(redirect)).toThrow("NEXT_REDIRECT");
});
