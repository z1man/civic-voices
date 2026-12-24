"use client";

import { useEffect, useRef, useTransition } from "react";
import { CircleCheck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { celebrate } from "@/components/shared/celebrate";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { tryAction } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { setAcceptedAnswerAction } from "../actions";

/**
 * "Accept answer" / "Unaccept" for the asker and moderators. Accepted answers move to the top, so
 * focus follows this button after the list re-sorts.
 */
export function AcceptButton({ questionId, answerId, accepted }: { questionId: string; answerId: string; accepted: boolean }) {
  const [pending, startTransition] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    button.current?.focus();
  }, [accepted]);

  function run() {
    if (pending) return;
    startTransition(async () => {
      const result = await tryAction(setAcceptedAnswerAction(questionId, accepted ? null : answerId));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      refocus.current = true;
      toast.success(result.message ?? "Saved.");
      if (!accepted) void celebrate("stars");
    });
  }

  return (
    <Button
      ref={button}
      type="button"
      variant={accepted ? "ghost" : "outline"}
      size="sm"
      onClick={run}
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      className={cn(
        "rounded-full",
        !accepted && "border-leaf/40 text-leaf-ink hover:bg-leaf-soft hover:text-leaf-ink dark:border-leaf/40",
        pending && "opacity-70",
      )}
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : accepted ? <Undo2 aria-hidden data-icon="inline-start" /> : <CircleCheck aria-hidden data-icon="inline-start" />}
      {accepted ? "Unaccept" : "Accept answer"}
    </Button>
  );
}
