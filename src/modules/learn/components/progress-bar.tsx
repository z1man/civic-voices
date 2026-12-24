import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** A labelled progress bar in a course's color. */
export function ProgressBar({ value, max, tone, label, className }: { value: number; max: number; tone: Tone; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value} of ${max}`}
      className={cn("h-2 overflow-hidden rounded-full bg-foreground/10", className)}>
      <div className={cn("h-full rounded-full", toneClasses(tone).fill)} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  );
}
