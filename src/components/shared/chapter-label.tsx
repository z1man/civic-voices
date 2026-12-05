import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type ChapterLabelProps = {
  /** Chapter number; numbers are zero-padded ("01"). Strings render as-is. */
  number: number | string;
  /** Short label, e.g. "Write". */
  label: React.ReactNode;
  /** Color of the number. Default coral. */
  tone?: Tone;
  /** Element to render (default `p`). */
  as?: "p" | "span" | "div";
  className?: string;
};

/**
 * Editorial numbered label — "01 — Write". Use above titles to give pages a chaptered rhythm.
 *
 *   <ChapterLabel number={2} label="Speak" tone="teal" />
 */
export function ChapterLabel({ number, label, tone = "coral", as: Comp = "p", className }: ChapterLabelProps) {
  const num = typeof number === "number" ? String(number).padStart(2, "0") : number;
  return (
    <Comp
      data-slot="chapter-label"
      className={cn(
        "inline-flex items-center gap-2.5 text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase",
        className,
      )}
    >
      <span className={cn("font-display text-[0.95rem] font-semibold tracking-normal tabular-nums", toneClasses(tone).text)}>
        {num}
      </span>
      <span aria-hidden className="h-px w-6 bg-current opacity-45" />
      <span className="sr-only">—</span>
      <span>{label}</span>
    </Comp>
  );
}
