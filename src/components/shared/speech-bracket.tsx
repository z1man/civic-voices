import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type SpeechBracketProps = {
  /** `open` is the left mark (with a speech-bubble tail), `close` the right mark. */
  side?: "open" | "close";
  /** Stroke color. Default coral. */
  tone?: Tone;
  /** Size it with height utilities, e.g. `h-12` (width follows). Default `h-10`. */
  className?: string;
};

/**
 * Decorative speech-bracket mark — the brand's "voice" motif. Always hidden from assistive tech.
 *
 *   <SpeechBracket side="open" className="h-14" />
 */
export function SpeechBracket({ side = "open", tone = "coral", className }: SpeechBracketProps) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 28 64"
      fill="none"
      className={cn("h-10 w-auto shrink-0", toneClasses(tone).stroke, side === "close" && "-scale-x-100", className)}
    >
      <path
        d="M24 5H11a6.5 6.5 0 0 0-6.5 6.5v34A6.5 6.5 0 0 0 11 52h1.5L8 59.5 18.5 52H24"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export type BracketedProps = {
  children: React.ReactNode;
  /** Bracket color. Default coral. */
  tone?: Tone;
  className?: string;
};

/**
 * Wraps content in stretchy speech brackets — great for pull quotes, prompts, and key statements.
 *
 *   <Bracketed tone="teal">What change would you make in Bellevue?</Bracketed>
 */
export function Bracketed({ children, tone = "coral", className }: BracketedProps) {
  const stroke = toneClasses(tone).stroke;
  return (
    <span data-slot="bracketed" className={cn("relative inline-block px-[0.75em] py-[0.3em]", className)}>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 w-[0.45em] rounded-l-[0.4em] border-y-[0.1em] border-l-[0.1em] border-current",
          stroke,
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 w-[0.45em] rounded-r-[0.4em] border-y-[0.1em] border-r-[0.1em] border-current",
          stroke,
        )}
      />
      {children}
    </span>
  );
}
