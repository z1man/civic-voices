import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { askBeforeLeaving } from "@/components/shared/unsaved-guard";
import { gradeWorkAction } from "../actions";
import { GradingWorkspace, type GradingWork } from "../components/grading";
import type { QueueEntry } from "../queries";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../actions", () => ({ gradeWorkAction: vi.fn() }));
vi.mock("@/components/shared/markdown-editor", () => ({
  MarkdownEditor: ({ label, value, onValueChange }: { label: string; value: string; onValueChange: (value: string) => void }) => (
    <label>
      {label}
      <textarea value={value} onChange={(event) => onValueChange(event.target.value)} />
    </label>
  ),
}));

const grade = vi.mocked(gradeWorkAction);
const TOOK_BACK = "Maya R. took this back to change it.";
const refuse = (error: string) => grade.mockResolvedValue({ ok: false, error, fieldErrors: { stale: [error] } });

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

const entry = (userId: string, displayName: string): QueueEntry => ({ userId, displayName, username: userId, state: "turned_in", hasWork: true, waiting: true });
const [maya, theo] = [entry("maya", "Maya R."), entry("theo", "Theo B.")];

function Page({ work }: { work: GradingWork }) {
  return (
    <GradingWorkspace
      classId="class-1"
      assignmentId="essay"
      points={10}
      student={maya}
      work={work}
      queue={[maya, theo]}
      previous={null}
      next={theo}
      nextWaiting={theo}
      waitingLeft={1}
      breadcrumb={null}
      header={<h1>Maya R.</h1>}
    >
      <p>The work</p>
    </GradingWorkspace>
  );
}

const turnedIn: GradingWork = { attempt: 1, returned: false, gradedAt: null, score: null, feedback: "", fromEarlierVersion: false };
const score = () => screen.getByLabelText<HTMLInputElement>("Score");
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const type = (value: string) => fireEvent.change(score(), { target: { value } });
const goToTheo = () => fireEvent.change(screen.getByLabelText("Go to a student"), { target: { value: "theo" } });
const THEO_PAGE = "/admin/classes/class-1/assignments/essay/grade/theo";

it("sends what was on screen when the typing started, and keeps the text apart from a grade the student already sees", async () => {
  const revision = { ...turnedIn, attempt: 2, gradedAt: "2027-01-12T18:00:00.000Z", score: 7, feedback: "Good start.", fromEarlierVersion: true };
  const page = render(<Page work={revision} />);
  type("3");
  // The student takes the revision back, and the page shows it before the teacher is done typing.
  page.rerender(<Page work={{ ...revision, returned: true, fromEarlierVersion: false }} />);
  refuse(TOOK_BACK);
  fireEvent.click(button("Update returned work"));
  await screen.findByText(TOOK_BACK);
  expect(grade.mock.lastCall![0]).toMatchObject({ attempt: 2, returned: false, shown: { score: 7, feedback: "Good start." }, score: "3" });

  fireEvent.click(button("Load the latest version"));
  await waitFor(() => expect(screen.getByText("What you typed before")).toBeTruthy());
  expect(router.refresh).toHaveBeenCalledOnce();
  expect(score().value).toBe("7");
  expect(button("Update returned work").disabled).toBe(true);
  fireEvent.click(button("Start from this"));
  expect(score().value).toBe("3");
  expect(screen.queryByText("What you typed before")).toBeNull();
});

it("shows a co-teacher's grade once it's loaded, instead of saving an empty form over it", async () => {
  const page = render(<Page work={turnedIn} />);
  refuse("Another teacher graded this after you opened it.");
  fireEvent.click(button("Return to student"));
  fireEvent.click(await screen.findByRole("button", { name: "Load the latest version" }));
  page.rerender(<Page work={{ ...turnedIn, gradedAt: "2027-01-12T18:00:00.000Z", score: 8, feedback: "Clear and calm." }} />);
  await waitFor(() => expect(score().value).toBe("8"));
  goToTheo();
  expect(router.push).toHaveBeenCalledExactlyOnceWith(THEO_PAGE);
  expect(grade).toHaveBeenCalledOnce();
});

it("saves privately on the way out, and lets the teacher leave when that is refused", async () => {
  render(<Page work={turnedIn} />);
  type("5");
  refuse(TOOK_BACK);
  goToTheo();
  const question = within(await screen.findByRole("dialog", { name: "Leave without saving?" }));
  expect(grade.mock.lastCall![0]).toMatchObject({ intent: "save", score: "5" });
  expect(question.getByText(`${TOOK_BACK} If you leave now, what you typed is gone.`)).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.click(question.getByRole("button", { name: "Leave without saving" }));
  expect(router.push).toHaveBeenCalledExactlyOnceWith(THEO_PAGE);
});

it("also saves when the teacher leaves with Back or the search, but asks when the student would see the change", async () => {
  const back = vi.fn();
  const page = render(<Page work={turnedIn} />);
  expect(askBeforeLeaving(back)).toBe(false); // nothing typed
  type("6");
  grade.mockResolvedValue({ ok: true, data: { status: "saved" } } as Awaited<ReturnType<typeof gradeWorkAction>>);
  await act(async () => void expect(askBeforeLeaving(back)).toBe(true));
  await waitFor(() => expect(back).toHaveBeenCalledOnce());
  expect(grade.mock.lastCall![0]).toMatchObject({ intent: "save", score: "6" });

  page.unmount();
  render(<Page work={{ ...turnedIn, returned: true, gradedAt: "2027-01-12T18:00:00.000Z", score: 7 }} />);
  type("8");
  act(() => void askBeforeLeaving(back));
  await screen.findByRole("dialog", { name: "Update the returned work first?" });
  expect([grade.mock.calls.length, back.mock.calls.length]).toEqual([1, 1]);
});
