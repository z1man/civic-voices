import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FormMessage } from "@/components/shared/form-message";
import { noAnswerMessage, ok, type ActionResult } from "@/lib/actions";
import { useActionForm } from "../use-action-form";

type State = ActionResult<undefined> | null;

function ReplyForm({ action }: { action: (previous: State, form: FormData) => Promise<State> }) {
  const { state, formProps } = useActionForm<State>(action, null);
  return (
    <form {...formProps}>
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

it("tells people to reload a page from before the last release, and leaves redirects to Next", () => {
  const unknownAction = Object.assign(new Error('Server Action "40ab" was not found on the server.'), { name: "UnrecognizedActionError" });
  expect(noAnswerMessage(unknownAction)).toContain("The site was updated");
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/hub;307;" });
  expect(() => noAnswerMessage(redirect)).toThrow("NEXT_REDIRECT");
});
