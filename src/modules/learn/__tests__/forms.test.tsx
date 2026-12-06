import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { completeLessonAction } from "../actions";
import { KnowledgeChecks } from "../components/knowledge-checks";
import { LessonForm } from "../components/lesson-form";
import { gradeChecks, publicChecks } from "../grading";
import { lessonInput } from "./fixtures";

vi.mock("../actions", () => ({
  completeLessonAction: vi.fn(),
  createLessonAction: vi.fn(),
  updateLessonAction: vi.fn(),
}));

vi.mock("@/components/shared/markdown-editor", () => ({
  MarkdownEditor: ({ name, label, value, onValueChange }: {
    name: string; label: string; value: string; onValueChange: (value: string) => void;
  }) => <label>{label}<textarea name={name} value={value} onChange={(event) => onValueChange(event.target.value)} /></label>,
}));

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const canonical = lessonInput().checks;
const props = {
  lessonId: "11111111-1111-4111-8111-111111111111", revision: 1, checks: publicChecks(canonical),
  completion: null, preview: false, earnsRewards: true, courseHref: "/learn/a-course",
};

it("labels every choice, preserves answers on a failed save, and shows corrections only after a successful submission", async () => {
  const submit = vi.mocked(completeLessonAction);
  submit.mockResolvedValueOnce({ ok: false, error: "Please try saving again." });
  render(<KnowledgeChecks {...props} />);
  expect(screen.getAllByRole("radio")).toHaveLength(9);
  expect(screen.queryByText(canonical[0].explanation)).toBeNull();
  const selected = canonical.map((check) => screen.getByRole("radio", { name: check.choices[0] }) as HTMLInputElement);
  selected.forEach((radio) => fireEvent.click(radio));
  expect(selected.every((radio) => radio.checked)).toBe(true);
  const form = screen.getByRole("button", { name: "Complete lesson & see feedback" }).closest("form")!;
  fireEvent.submit(form);
  await screen.findByText("Please try saving again.");
  expect(selected.every((radio) => radio.checked)).toBe(true);
  expect(submit.mock.calls[0][1].get("answer:q1")).toBe("0");
  expect(submit.mock.calls[0][1].getAll("checkId")).toEqual(["q1", "q2", "q3"]);
  expect(screen.queryByText(canonical[0].explanation)).toBeNull();

  const graded = gradeChecks(canonical, canonical.map((check) => ({ checkId: check.id, choiceIndex: 0 })));
  submit.mockResolvedValueOnce({
    ok: true,
    data: {
      completion: { lessonId: props.lessonId, revision: 1, ...graded, completedAt: "2026-12-05T18:00:00.000Z" },
      alreadyCompleted: false, courseCompleted: false, courseJustCompleted: false, rewards: { xp: 20, coins: 10 }, badges: [],
    },
  });
  fireEvent.submit(form);
  await screen.findByRole("heading", { name: "Lesson complete. Nicely done." });
  expect(screen.getByText(canonical[0].explanation)).toBeTruthy();
  expect(screen.getByText(`A helpful correction: ${canonical[0].choices[canonical[0].answerIndex]}`)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Complete lesson & see feedback" })).toBeNull();
});

it("makes staff draft previews non-submittable without revealing the answer key", () => {
  render(<KnowledgeChecks {...props} preview />);
  expect(screen.getAllByRole("radio").every((radio) => (radio as HTMLInputElement).matches(":disabled"))).toBe(true);
  expect(screen.queryByRole("button", { name: "Complete lesson & see feedback" })).toBeNull();
  expect(screen.queryByText(canonical[0].explanation)).toBeNull();
  expect(completeLessonAction).not.toHaveBeenCalled();
});

it("provides structured check editing and clears a correct-answer selection when its optional fourth choice is removed", async () => {
  const { container } = render(<LessonForm courseId="11111111-1111-4111-8111-111111111111" />);
  expect(screen.getAllByRole("radio")).toHaveLength(9);
  fireEvent.click(screen.getAllByRole("button", { name: "Add fourth choice" })[0]);
  const fourth = screen.getByRole("radio", { name: "Question 1: choice 4 is correct" }) as HTMLInputElement;
  fireEvent.change(screen.getByRole("textbox", { name: "Question 1, choice 4" }), { target: { value: "A fourth idea" } });
  fireEvent.click(fourth);
  expect(fourth.checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Remove question 1's fourth choice" }));
  await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(9));
  const formData = new FormData(container.querySelector("form")!);
  expect(formData.getAll("check-0-choice")).toHaveLength(3);
  expect(formData.get("check-0-answer")).toBeNull();
  expect(formData.get("check-0-id")).toBe("q1");
  expect(screen.getByRole("textbox", { name: "Lesson reading & activity" })).toBeTruthy();
});
