"use client";

import { useId, useOptimistic, useTransition } from "react";
import { Bookmark, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { setMarkAction } from "../actions";
import type { MarkKind } from "../constants";

const FALLBACK = "That didn't work. Please try again.";
const ON = "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/15 dark:hover:bg-primary/20";

/** Set a mark on the server; true when it worked (errors are toasted). */
async function mark(itemId: string, kind: MarkKind, active: boolean): Promise<boolean> {
  const result = await setMarkAction({ itemId, kind, active }).catch(() => ({ ok: false as const, error: FALLBACK }));
  if (!result.ok) toast.error(result.error);
  return result.ok;
}

/** Optimistic mark: the page re-renders with the real numbers when the action is done, and a failure rolls back. */
function useMark(itemId: string, kind: MarkKind, current: { active: boolean; count: number }) {
  const [state, setState] = useOptimistic(current);
  const [, startTransition] = useTransition();
  function set(active: boolean, after?: () => void) {
    startTransition(async () => {
      setState({ active, count: Math.max(0, state.count + (active === state.active ? 0 : active ? 1 : -1)) });
      if (await mark(itemId, kind, active)) after?.();
    });
  }
  return { ...state, set };
}

export type SaveButtonProps = {
  itemId: string;
  title: string;
  saved: boolean;
  /** Bookmark icon only, for cards. */
  iconOnly?: boolean;
  /**
   * On the saved list, removing something takes its card away: offer to undo it and move the keyboard focus to
   * this element instead of losing it.
   */
  focusAfterRemoval?: string;
  className?: string;
};

/** "Save" toggle: a private bookmark. The name stays "Save"; `aria-pressed` says whether it's on. */
export function SaveButton({ itemId, title, saved, iconOnly = false, focusAfterRemoval, className }: SaveButtonProps) {
  const { active, set } = useMark(itemId, "save", { active: saved, count: 0 });

  function toggle() {
    const next = !active;
    set(next, () => {
      if (next || !focusAfterRemoval) return;
      document.getElementById(focusAfterRemoval)?.focus();
      toast("Removed from your saved list.", { action: { label: "Undo", onClick: () => void mark(itemId, "save", true) } });
    });
  }

  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "outline"}
      size={iconOnly ? "icon-lg" : "lg"}
      aria-pressed={active}
      aria-label={iconOnly ? `Save “${title}”` : undefined}
      title={iconOnly ? (active ? "Saved" : "Save") : undefined}
      onClick={toggle}
      className={cn(iconOnly ? (active ? "text-primary hover:text-primary" : "text-muted-foreground") : active && ON, className)}
    >
      <Bookmark aria-hidden data-icon={iconOnly ? undefined : "inline-start"} className={cn(active && "fill-current")} />
      {!iconOnly && "Save"}
    </Button>
  );
}

const people = (count: number) => `${plural(count, "member")} found this helpful`;

/** "Helpful" toggle with an optimistic count. Who marked what is never shown. */
export function HelpfulButton({ itemId, count, pressed }: { itemId: string; count: number; pressed: boolean }) {
  const descriptionId = useId();
  const state = useMark(itemId, "helpful", { active: pressed, count });
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        aria-pressed={state.active}
        aria-describedby={descriptionId}
        onClick={() => state.set(!state.active)}
        className={cn(state.active && ON)}
      >
        <ThumbsUp aria-hidden data-icon="inline-start" className={cn("transition-transform motion-reduce:transition-none", state.active && "-rotate-12 fill-current")} />
        Helpful
        {state.count > 0 && <span aria-hidden className="ml-0.5 min-w-4 tabular-nums">{state.count}</span>}
      </Button>
      <span id={descriptionId} className="sr-only">{people(state.count)}</span>
    </>
  );
}

/** Read-only count for your own resources and for accounts that can't mark them. */
export function HelpfulCount({ count, className }: { count: number; className?: string }) {
  return (
    <p className={cn("inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground", className)}>
      <ThumbsUp aria-hidden className="size-4" />
      {count > 0 ? people(count) : "No helpful marks yet"}
    </p>
  );
}
