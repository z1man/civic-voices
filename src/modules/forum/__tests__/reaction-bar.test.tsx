import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setReactionAction } from "../actions";
import { ReactionBar, type ReactionBarProps } from "../components/reaction-bar";

vi.mock("../actions", () => ({ setReactionAction: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const counts = { "thumbs-up": 2, "party-popper": 0, "light-bulb": 0, "sparkling-heart": 1 };

function bar(props: Partial<ReactionBarProps> = {}) {
  return (
    <TooltipProvider>
      <ReactionBar
        targetType="post"
        targetId="post-1"
        counts={counts}
        mine={["sparkling-heart"]}
        interactive
        noun="this reply"
        {...props}
      />
    </TooltipProvider>
  );
}

describe("reaction bar", () => {
  it("toggles optimistically with aria-pressed, then shows the server's count", async () => {
    let resolve!: (value: Awaited<ReturnType<typeof setReactionAction>>) => void;
    vi.mocked(setReactionAction).mockImplementation(() => new Promise((done) => (resolve = done)));
    render(bar());
    const thumbs = screen.getByRole("button", { name: /^Thumbs up/ });
    expect(thumbs.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /^Love this/ }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(thumbs);
    expect(thumbs.getAttribute("aria-pressed")).toBe("true");
    expect(thumbs.getAttribute("aria-label")).toBe("Thumbs up, 3 reactions");
    expect(setReactionAction).toHaveBeenCalledWith({ targetType: "post", targetId: "post-1", emoji: "thumbs-up", active: true });

    await act(async () => resolve({ ok: true, data: { active: true, count: 5 } }));
    expect(thumbs.getAttribute("aria-label")).toBe("Thumbs up, 5 reactions");
    expect(screen.getByRole("status").textContent).toBe("You reacted with Thumbs up. 5 reactions.");
  });

  it("reverts and explains when the server refuses", async () => {
    vi.mocked(setReactionAction).mockResolvedValue({ ok: false, error: "Reactions open once a post is published." });
    render(bar());
    const love = screen.getByRole("button", { name: /^Love this/ });
    fireEvent.click(love);
    expect(love.getAttribute("aria-pressed")).toBe("false");
    await waitFor(() => expect(love.getAttribute("aria-pressed")).toBe("true"));
    expect(love.getAttribute("aria-label")).toBe("Love this, 1 reaction");
    expect(toast.error).toHaveBeenCalledWith("Reactions open once a post is published.");
  });

  it("shows read-only counts without buttons when the viewer can't react", () => {
    render(bar({ interactive: false }));
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    const list = screen.getByRole("list", { name: "Reactions to this reply" });
    expect(list.textContent).toContain("Thumbs up");
    expect(list.textContent).not.toContain("Celebrate");
  });
});
