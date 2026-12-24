import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AnswerForm } from "../components/answer-form";

const createAnswer = vi.hoisted(() => vi.fn());
vi.mock("../actions", () => ({ createAnswerAction: createAnswer, updateAnswerAction: vi.fn() }));

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Your answer/ });

it("starts fresh after an answer is posted, and keeps the next one when it can't be sent", async () => {
  render(<AnswerForm questionId="q1" draftId="d1" />, { wrapper: TooltipProvider });
  createAnswer.mockResolvedValueOnce({ ok: true, data: { id: "a1", questionId: "q1", status: "published" } });
  fireEvent.change(box(), { target: { value: "Start with a question the audience can answer." } });
  fireEvent.click(screen.getByRole("button", { name: "Post answer" }));
  await waitFor(() => expect(box().value).toBe(""));

  createAnswer.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  fireEvent.change(box(), { target: { value: "Then pause before your first point." } });
  fireEvent.click(screen.getByRole("button", { name: "Post answer" }));
  await screen.findByText(/That didn't go through/);
  expect(box().value).toBe("Then pause before your first point.");
});
