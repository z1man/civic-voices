import { Check } from "lucide-react";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import type { BlogPostStatus } from "../constants";

const STEPS = [
  { label: "Write", description: "Draft in Blog Studio. Only you can see it." },
  { label: "Submit", description: "Send it to the reviewers when it's ready." },
  { label: "Review", description: `A student leader or ${CLUB.advisor.name} reads it and may suggest changes.` },
  { label: "Publish", description: "It goes live on the public blog with your display name." },
] as const;

/** Index of the current step for a post (published = every step done). */
function currentStep(status: BlogPostStatus | undefined): number {
  switch (status) {
    case "in_review":
      return 2;
    case "declined":
      return 2;
    case "published":
      return 4;
    default:
      return 0;
  }
}

/**
 * The four-step publishing path. Without a `status` it is a plain explainer; with one, finished steps
 * get a check and the current step is marked (`aria-current="step"`). Two columns on phones, where a
 * post's steps also drop their descriptions to stay compact.
 */
export function WorkflowSteps({ status, className }: { status?: BlogPostStatus; className?: string }) {
  const current = status ? currentStep(status) : -1;
  return (
    <ol aria-label="How a post gets published" className={cn("grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4", className)}>
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={step.label}
            aria-current={active ? "step" : undefined}
            className={cn(
              "relative flex items-start gap-2.5 rounded-xl bg-card p-3 shadow-xs ring-1 ring-foreground/8 sm:gap-3 sm:p-4",
              status && "items-center sm:items-start",
              active && "ring-2 ring-primary/60",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-semibold tabular-nums",
                done ? "bg-leaf-strong text-on-leaf" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {done ? <Check className="size-4" strokeWidth={3} /> : String(index + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {step.label}
                {done && <span className="sr-only"> (done)</span>}
                {active && <span className="sr-only"> (you are here)</span>}
              </span>
              <span className={cn("mt-0.5 text-xs leading-relaxed text-muted-foreground", status ? "hidden sm:block" : "block")}>
                {step.description}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
