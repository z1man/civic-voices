// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { hasUnsavedChanges } from "@/components/shared/unsaved-guard";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SessionNotesForm } from "../components/session-forms";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../actions", () => ({ updateSessionNotesAction: vi.fn() }));

afterEach(cleanup);

it("knows the teacher's own words from those of a co-teacher", () => {
  const form = (plan: string) => (
    <TooltipProvider>
      <SessionNotesForm classId="class-1" sessionId="session-1" field="plan" initial={plan} disabled={false} />
    </TooltipProvider>
  );
  const { rerender } = render(form("Warm-up"));
  const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Plan" });
  rerender(form("Warm-up, then practice in pairs"));
  expect(box.value).toBe("Warm-up, then practice in pairs");
  expect(hasUnsavedChanges()).toBe(false);

  fireEvent.change(box, { target: { value: "Warm-up, then practice in groups" } });
  expect(hasUnsavedChanges()).toBe(true);
  rerender(form("Only a warm-up"));
  expect(box.value).toBe("Warm-up, then practice in groups");
});
