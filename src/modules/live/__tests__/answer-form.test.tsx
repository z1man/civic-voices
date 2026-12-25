import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { submitAnswerAction } from "../actions";
import { AnswerForm } from "../components/answer-form";
import type { PublicQuestion } from "@/modules/practice/types";

vi.mock("../actions", () => ({ submitAnswerAction: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const question: PublicQuestion = {
  id: "question-1",
  type: "multi",
  prompt: "Which habits help?",
  choices: [{ id: "a", text: "Listen" }, { id: "b", text: "Ask" }, { id: "c", text: "Interrupt" }],
};

function form(overrides: Partial<Parameters<typeof AnswerForm>[0]> = {}) {
  return <AnswerForm sessionId="room-1" questionIndex={0} question={question}
    closed={false} locked={false} disconnected={false} onSaved={vi.fn()} {...overrides} />;
}

describe("live answer entry", () => {
  it("submits the selected set and never claims success until the server accepts it", async () => {
    let accept!: (value: Awaited<ReturnType<typeof submitAnswerAction>>) => void;
    vi.mocked(submitAnswerAction).mockImplementation(() => new Promise((resolve) => { accept = resolve; }));
    render(form());
    fireEvent.click(screen.getByRole("checkbox", { name: "Listen" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ask" }));
    fireEvent.click(screen.getByRole("button", { name: "Lock in answer" }));
    await waitFor(() => expect(submitAnswerAction).toHaveBeenCalledWith({
      sessionId: "room-1", questionIndex: 0, questionId: "question-1", answer: ["a", "b"],
    }));
    expect(screen.queryByText("Your answer is locked in.")).toBeNull();
    await act(async () => { accept({ ok: true, data: { accepted: true, questionId: question.id } }); });
    expect(screen.getByText("Your answer is locked in.")).toBeTruthy();
  });

  it("sends False as a boolean, not a truthy string", async () => {
    vi.mocked(submitAnswerAction).mockResolvedValue({ ok: true, data: { accepted: true, questionId: question.id } });
    render(form({ question: { ...question, type: "truefalse", choices: [] } }));
    fireEvent.click(screen.getByRole("radio", { name: "False" }));
    fireEvent.click(screen.getByRole("button", { name: "Lock in answer" }));
    await waitFor(() => expect(submitAnswerAction).toHaveBeenCalledWith(expect.objectContaining({ answer: false })));
  });

  it("keeps a short answer recoverable after a network failure", async () => {
    vi.mocked(submitAnswerAction).mockRejectedValueOnce(new Error("connection lost"))
      .mockResolvedValue({ ok: true, data: { accepted: true, questionId: question.id } });
    const onSaved = vi.fn();
    render(form({ question: { ...question, type: "short", choices: [] }, onSaved }));
    fireEvent.change(screen.getByRole("textbox", { name: "Your short answer" }), { target: { value: "  City Council  " } });
    fireEvent.click(screen.getByRole("button", { name: "Lock in answer" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("couldn't confirm"));
    expect(screen.queryByText("Your answer is locked in.")).toBeNull();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("  City Council  ");
    // The message comes first, and the button a moment later.
    fireEvent.click(await screen.findByRole("button", { name: "Lock in answer" }));
    await waitFor(() => expect(screen.getByText("Your answer is locked in.")).toBeTruthy());
    expect(submitAnswerAction).toHaveBeenLastCalledWith(expect.objectContaining({ answer: "  City Council  " }));
    expect(onSaved).toHaveBeenCalledTimes(2);
  });

  it("does not submit when the deadline has closed", () => {
    render(form({ closed: true }));
    expect(screen.queryByRole("button", { name: "Lock in answer" })).toBeNull();
    fireEvent.submit(screen.getByRole("form", { name: "Your answer" }));
    expect(submitAnswerAction).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Answer time has ended");
  });
});
