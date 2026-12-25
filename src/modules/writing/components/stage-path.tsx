import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WritingStage } from "../constants";

const STEPS = ["Draft", "Feedback", "Finished", "Blog"] as const;

/** The road of a piece: draft → feedback → finished → blog. Feedback is optional, so it only gets a check when it happened. */
export function StagePath({ stage, hadReaders, onBlog, className }: { stage: WritingStage; hadReaders: boolean; onBlog: boolean; className?: string }) {
  const current = stage === "drafting" ? 0 : stage === "sharing" ? 1 : onBlog ? 3 : 2;
  return (
    <ol aria-label="Where this piece is" className={cn("flex flex-wrap items-center gap-y-1 text-xs font-medium", className)}>
      {STEPS.map((step, index) => {
        const isCurrent = index === current;
        const done = index < current && (step !== "Feedback" || hadReaders);
        return (
          <li key={step} aria-current={isCurrent ? "step" : undefined} className="flex items-center">
            {index > 0 && <span aria-hidden className={cn("mx-1 h-px w-2.5 max-[22rem]:mx-0.5 max-[22rem]:w-1.5 sm:w-4", index <= current ? "bg-berry/60" : "bg-border")} />}
            <span
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full px-2.5 max-[22rem]:px-1.5",
                isCurrent ? "bg-berry-strong text-on-berry" : done ? "bg-berry-soft text-berry-ink" : "text-muted-foreground",
              )}
            >
              {done && <Check aria-hidden className="size-3.5" />}
              {step}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
