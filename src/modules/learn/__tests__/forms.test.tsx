import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { completeLessonAction, setLessonPublicationAction, updateLessonAction } from "../actions";
import { EditorVersion } from "../components/editor-version";
import { KnowledgeChecks } from "../components/knowledge-checks";
import { LessonForm } from "../components/lesson-form";
import { PublicationControl } from "../components/publication-control";
import { gradeChecks, publicChecks } from "../grading";
import type { CompletionResult } from "../types";
import { lessonInput } from "./fixtures";

vi.mock("../actions", () => ({
  completeLessonAction: vi.fn(),
  createLessonAction: vi.fn(),
  updateLessonAction: vi.fn(),
  setCoursePublicationAction: vi.fn(),
  setLessonPublicationAction: vi.fn(),
}));

vi.mock("@/modules/registry", async (original) => ({ ...await original<typeof import("@/modules/registry")>(), SHOW_COINS: false }));

vi.mock("@/components/shared/markdown-editor", () => ({
  MarkdownEditor: ({ name, label, value, onValueChange }: {
    name: string; label: string; value: string; onValueChange: (value: string) => void;
  }) => <label>{label}<textarea name={name} value={value} onChange={(event) => onValueChange(event.target.value)} /></label>,
}));

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const canonical = lessonInput().checks;
const props = {
  account: "member-1", lessonId: "11111111-1111-4111-8111-111111111111", revision: 1, checks: publicChecks(canonical),
  completion: null, preview: false, earnsRewards: true, courseHref: "/learn/a-course",
};
const completed: CompletionResult = {
  completion: {
    lessonId: props.lessonId, revision: 1, completedAt: "2026-12-05T18:00:00.000Z",
    ...gradeChecks(canonical, canonical.map((check) => ({ checkId: check.id, choiceIndex: 0 }))),
  },
  alreadyCompleted: false, courseCompleted: false, courseJustCompleted: false, rewards: { xp: 20, coins: 10 }, badges: [],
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
  expect(submit.mock.calls[0][1].get("account")).toBe(props.account);
  expect(submit.mock.calls[0][1].get("answer:q1")).toBe("0");
  expect(submit.mock.calls[0][1].getAll("checkId")).toEqual(["q1", "q2", "q3"]);
  expect(screen.queryByText(canonical[0].explanation)).toBeNull();

  submit.mockResolvedValueOnce({ ok: true, data: completed });
  fireEvent.submit(form);
  await screen.findByRole("heading", { name: "Lesson complete. Nicely done." });
  expect(screen.getByText(canonical[0].explanation)).toBeTruthy();
  expect(screen.getByText(`A helpful correction: ${canonical[0].choices[canonical[0].answerIndex]}`)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Complete lesson & see feedback" })).toBeNull();
});

it("announces XP and new badges without mentioning bonuses in hidden coins", async () => {
  vi.mocked(completeLessonAction).mockResolvedValueOnce({ ok: true, data: { ...completed, badges: ["first-lesson"] } });
  render(<KnowledgeChecks {...props} />);
  fireEvent.submit(screen.getByRole("button", { name: "Complete lesson & see feedback" }).closest("form")!);
  await screen.findByText("+20 XP for learning");
  expect(screen.getByText(/^New badges/).textContent).toBe("New badges: First Steps.");
});

it("makes staff draft previews non-submittable without revealing the answer key", () => {
  render(<KnowledgeChecks {...props} preview />);
  expect(screen.getAllByRole("radio").every((radio) => (radio as HTMLInputElement).matches(":disabled"))).toBe(true);
  expect(screen.queryByRole("button", { name: "Complete lesson & see feedback" })).toBeNull();
  expect(screen.queryByText(canonical[0].explanation)).toBeNull();
  expect(completeLessonAction).not.toHaveBeenCalled();
});

it("publishes the version on screen when the page is refreshed under the editor, and offers the new one", async () => {
  const id = props.lessonId;
  const at = new Date("2026-12-05T18:00:00.000Z");
  // What the server sends for each version of the lesson, whatever refreshed the page.
  const page = (revision: number, title: string) => {
    const lesson = { ...lessonInput({ title }), id, courseId: id, status: "draft" as const, revision, createdAt: at, updatedAt: at };
    return (
      <EditorVersion version={`${id}:${revision}`} noun="lesson">
        <LessonForm courseId={id} lesson={lesson} />
        <PublicationControl courseId={id} lessonId={id} status="draft" publicListed />
      </EditorVersion>
    );
  };
  const title = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Lesson title" });
  const publish = vi.mocked(setLessonPublicationAction).mockResolvedValue({ ok: false, error: "Not now." });
  const sentVersion = async (call: number) => {
    fireEvent.click(screen.getByRole("button", { name: "Publish lesson" }));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(call));
    // The button has its name back once the answer is there. Nobody clicks on before that.
    await screen.findByRole("button", { name: "Publish lesson" });
    return publish.mock.calls[call - 1][3];
  };
  const { rerender } = render(page(1, "The title she read"));
  fireEvent.change(title(), { target: { value: "Her own edit" } });
  rerender(page(2, "Swapped in later"));
  expect(title().value).toBe("Her own edit");
  expect(await sentVersion(1)).toBe(`${id}:1`);

  fireEvent.click(screen.getByRole("button", { name: "Show the new version" }));
  expect(title().value).toBe("Swapped in later");
  expect(await sentVersion(2)).toBe(`${id}:2`);

  vi.mocked(updateLessonAction).mockResolvedValueOnce({ ok: true, data: { id, version: `${id}:3` }, message: "Saved." });
  fireEvent.submit(title().form!);
  await screen.findByText("Saved.");
  rerender(page(3, "Swapped in later"));
  expect(screen.queryByRole("button", { name: "Show the new version" })).toBeNull();
  expect(await sentVersion(3)).toBe(`${id}:3`);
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
