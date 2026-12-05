import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type ProgressRingProps = {
  /** Current value (0…max). */
  value: number;
  /** Default 100. */
  max?: number;
  /** Diameter in px. Default 64. */
  size?: number;
  /** Stroke width in px. Default 6 (scale with size). */
  thickness?: number;
  tone?: Tone;
  /** Accessible name, e.g. "Course progress". Required unless the ring is decorative. */
  label?: string;
  /** Hide from assistive tech when nearby text already states the value. */
  decorative?: boolean;
  /** Fill animation on first paint (CSS-only; disabled with reduced motion). Default true. */
  animate?: boolean;
  /** Centered content (e.g. "60%" or an emoji). */
  children?: React.ReactNode;
  className?: string;
};

/**
 * Circular progress indicator (SVG). Server- and client-safe; animation is pure CSS.
 *
 *   <ProgressRing value={3} max={5} label="Lessons completed" tone="leaf">3/5</ProgressRing>
 */
export function ProgressRing({
  value,
  max = 100,
  size = 64,
  thickness = 6,
  tone = "teal",
  label,
  decorative = false,
  animate = true,
  children,
  className,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(1, Math.max(0, value / safeMax));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);
  const center = size / 2;

  return (
    <div
      data-slot="progress-ring"
      role={decorative ? undefined : "progressbar"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      aria-valuemin={decorative ? undefined : 0}
      aria-valuemax={decorative ? undefined : safeMax}
      aria-valuenow={decorative ? undefined : Math.min(safeMax, Math.max(0, value))}
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={center} cy={center} r={r} fill="none" strokeWidth={thickness} className="stroke-foreground/10" />
        {pct > 0 && (
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            className={toneClasses(tone).stroke}
            style={
              {
                "--ring-circumference": `${c}`,
                animation: animate ? "cv-ring-fill 1.1s cubic-bezier(0.22, 0.7, 0.2, 1) both" : undefined,
              } as React.CSSProperties
            }
          />
        )}
      </svg>
      {children && (
        <div className="absolute inset-0 grid place-items-center text-center text-sm font-semibold tabular-nums">
          {children}
        </div>
      )}
    </div>
  );
}
