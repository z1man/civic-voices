"use client";

import { useId, useOptimistic, useTransition } from "react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { tryAction } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { setHelpfulAction } from "../actions";

const people = (count: number) => `${count} ${count === 1 ? "member" : "members"} found this helpful`;

/**
 * "Helpful" toggle (aria-pressed) with an optimistic count. Its name stays "Helpful"; the count is
 * the description. The server re-render after the action settles the real numbers.
 */
export function HelpfulButton({ answerId, count, pressed }: { answerId: string; count: number; pressed: boolean }) {
  const descriptionId = useId();
  const [optimistic, setOptimistic] = useOptimistic({ count, pressed });
  const [, startTransition] = useTransition();

  function toggle() {
    const next = !optimistic.pressed;
    startTransition(async () => {
      setOptimistic({ pressed: next, count: Math.max(0, optimistic.count + (next ? 1 : -1)) });
      const result = await tryAction(setHelpfulAction(answerId, next));
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={optimistic.pressed}
        aria-describedby={descriptionId}
        onClick={toggle}
        className={cn(
          "rounded-full",
          optimistic.pressed && "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/15",
        )}
      >
        <ThumbsUp aria-hidden data-icon="inline-start" className={cn("transition-transform motion-reduce:transition-none", optimistic.pressed && "-rotate-12 fill-current")} />
        Helpful
        {optimistic.count > 0 && <span aria-hidden className="ml-0.5 min-w-4 tabular-nums">{optimistic.count}</span>}
      </Button>
      <span id={descriptionId} className="sr-only">{people(optimistic.count)}</span>
    </>
  );
}

/** Read-only count for your own answers (and accounts that can't vote). */
export function HelpfulCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="inline-flex h-8 items-center gap-1.5 px-1.5 text-sm text-muted-foreground">
      <ThumbsUp aria-hidden className="size-4" />
      {people(count)}
    </span>
  );
}
