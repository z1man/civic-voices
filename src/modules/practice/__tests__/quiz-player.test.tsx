import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuizEditor } from "../components/quiz-editor";
import { QuizPlayer } from "../components/quiz-player";
import type { HostQuiz, PracticeAttemptView } from "../types";

const { answerAction, saveAction } = vi.hoisted(() => ({ answerAction: vi.fn(), saveAction: vi.fn() }));
vi.mock("../actions", () => ({ answerQuestionAction: answerAction, saveQuizAction: saveAction }));
vi.mock("@/components/shared/celebrate", () => ({ celebrate: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

const initial: PracticeAttemptView = {
  id: "attempt",
  quizId: "quiz",
  quizSlug: "clear-messages",
  title: "Clear Messages",
  mode: "practice",
  dayKey: "2026-12-05",
  startedAt: "2026-12-05T18:00:00.000Z",
  completedAt: null,
  questions: [{ id: "question", type: "truefalse", prompt: "Every message needs a complicated introduction.", choices: [] }],
  feedback: [],
  correct: 0,
  total: 1,
  rewardXp: 0,
  rewardCoins: 0,
  dailyCompleted: false,
};

beforeEach(() => {
  answerAction.mockReset();
  saveAction.mockReset();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("quiz editor", () => {
  it("requires an explicit replacement answer after an editor removes the correct choice", async () => {
    const quiz: HostQuiz & { published: boolean } = {
      id: "quiz",
      slug: "clear-messages",
      title: "Clear Messages",
      description: "Practice writing a clear message for a reader.",
      category: "writing",
      difficulty: "easy",
      emoji: "memo",
      published: false,
      questions: [{
        id: "question",
        type: "single",
        prompt: "What helps a reader follow a message?",
        choices: [
          { id: "a", text: "One clear idea" },
          { id: "b", text: "Unrelated details" },
          { id: "c", text: "An unexplained list" },
        ],
        answer: "a",
        explanation: "One clear idea helps a reader follow the message.",
        acceptable: [],
        source: null,
      }],
    };
    render(<QuizEditor initial={quiz} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove choice 1" }));
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    const form = screen.getByRole("button", { name: "Save quiz" }).closest("form");
    if (!form) throw new Error("The quiz editor form is missing.");
    fireEvent.submit(form);
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Question 1: Choose the correct answer.");
    expect(saveAction).not.toHaveBeenCalled();
  });
});

describe("practice player", () => {
  it("submits false as an answer and shows only the feedback returned by the server", async () => {
    const completed: PracticeAttemptView = {
      ...initial,
      completedAt: "2026-12-05T18:01:00.000Z",
      correct: 1,
      rewardXp: 40,
      feedback: [{
        questionId: "question",
        answer: false,
        correct: true,
        expected: false,
        explanation: "A direct introduction helps readers find the point.",
        source: null,
        answeredAt: "2026-12-05T18:01:00.000Z",
      }],
    };
    answerAction.mockResolvedValue({ ok: true, data: completed });
    render(<QuizPlayer initial={initial} />);
    expect(screen.queryByText(completed.feedback[0].explanation)).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "False" }));
    fireEvent.click(screen.getByRole("button", { name: "Check my answer" }));
    await waitFor(() => expect(answerAction).toHaveBeenCalledWith({
      attemptId: "attempt", questionId: "question", answer: false,
    }));
    expect(await screen.findByText(completed.feedback[0].explanation)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See my results" }));
    expect(await screen.findByRole("heading", { name: "Practice makes progress." })).toBeTruthy();
    expect(screen.getByText("+40")).toBeTruthy();
  });

  it("keeps the question available when a server action rejects an answer", async () => {
    answerAction.mockResolvedValue({ ok: false, error: "This quiz is no longer available." });
    render(<QuizPlayer initial={initial} />);
    fireEvent.click(screen.getByRole("radio", { name: "True" }));
    fireEvent.click(screen.getByRole("button", { name: "Check my answer" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "This quiz is no longer available.");
    expect(screen.queryByText("Nice thinking!")).toBeNull();
    // The alert can commit just before the transition ends, while the button still reads "Checking...".
    const retry = await screen.findByRole("button", { name: "Check my answer" });
    expect(retry.hasAttribute("disabled")).toBe(false);
  });
});
