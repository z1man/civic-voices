import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type HighlightProps = {
  children: React.ReactNode;
  /** Marker color. Default sun for `marker`, coral for `underline`/`squiggle`. */
  tone?: Tone;
  /**
   * `marker`: highlighter stroke behind the lower half of the words (default).
   * `underline`: bold editorial underline. `squiggle`: wavy underline for playful emphasis.
   */
  variant?: "marker" | "underline" | "squiggle";
  /** Draw the stroke in on first paint (skipped automatically with reduced motion). */
  animate?: boolean;
  className?: string;
};

/**
 * Highlighter emphasis for key words in headings and copy (multi-line safe). Purely visual — wrap with
 * <strong>/<em> yourself when the emphasis matters to screen readers.
 *
 *   <h1>Find your <Highlight animate>voice</Highlight>.</h1>
 */
export function Highlight({ children, tone, variant = "marker", animate = false, className }: HighlightProps) {
  const color = toneClasses(tone ?? (variant === "marker" ? "sun" : "coral")).cssVar;
  return (
    <span
      data-slot="highlight"
      data-animate={animate || undefined}
      className={cn(
        variant === "marker" && "highlight-marker",
        variant === "underline" && "highlight-underline",
        variant === "squiggle" && "highlight-squiggle",
        className,
      )}
      style={{ "--hl-color": color } as React.CSSProperties}
    >
      {children}
    </span>
  );
}
