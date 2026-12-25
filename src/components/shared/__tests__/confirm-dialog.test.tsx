// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ConfirmDialog } from "../confirm-dialog";

afterEach(() => {
  cleanup();
  delete (document as unknown as Record<string, unknown>).fullscreenElement;
});

it("asks inside of what fills the screen, because nothing else is visible then", async () => {
  render(
    <main data-testid="screen">
      <ConfirmDialog title="Close this room early?" trigger={<button>Close room</button>} onConfirm={() => undefined} />
    </main>,
  );
  const whole = screen.getByTestId("screen");
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: whole });
  fireEvent.click(screen.getByRole("button", { name: "Close room" }));
  expect(whole.contains(screen.getByRole("alertdialog"))).toBe(true);

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Cancel" })));
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
  fireEvent.click(screen.getByRole("button", { name: "Close room" }));
  expect(whole.contains(screen.getByRole("alertdialog"))).toBe(false);
});
