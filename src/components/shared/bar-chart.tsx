import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type BarPoint = {
  /** Axis label, e.g. "Jan 4". */
  label: string;
  value: number;
  /** Longer label for screen readers and the tooltip, e.g. "Week of January 4". */
  title?: string;
  /** A second, fainter bar behind the first (e.g. RSVPs behind attendance). Must be ≥ 0. */
  compare?: number;
};

/**
 * Small bar chart without a chart library: server-rendered, themeable, and readable without seeing it (the same
 * numbers are in a visually hidden table). Labels thin out on their own when there are many bars.
 */
export function BarChart({
  points,
  caption,
  unit,
  compareLabel,
  tone = "teal",
  className,
}: {
  points: readonly BarPoint[];
  /** What the chart shows, e.g. "Lessons finished per week". */
  caption: string;
  /** Column heading for the values, e.g. "Lessons". */
  unit: string;
  compareLabel?: string;
  tone?: Tone;
  className?: string;
}) {
  const t = toneClasses(tone);
  const max = Math.max(1, ...points.map((point) => Math.max(point.value, point.compare ?? 0)));
  const every = Math.ceil(points.length / 8);
  const height = (value: number) => (value > 0 ? `max(3px, ${(value / max) * 100}%)` : "0%");
  return (
    <figure className={cn("relative", className)}>
      <figcaption className="sr-only">{caption}</figcaption>
      <div aria-hidden>
        <div className="flex h-36 items-end gap-1 border-b border-border sm:gap-1.5">
          {points.map((point, index) => (
            <div key={index} className="group relative flex h-full min-w-0 flex-1 items-end justify-center" title={`${point.title ?? point.label}: ${point.value} ${unit.toLowerCase()}`}>
              {point.compare !== undefined && (
                <span className={cn("absolute bottom-0 w-full max-w-10 rounded-t-sm", t.softBg)} style={{ height: height(point.compare) }} />
              )}
              <span className={cn("relative w-full max-w-10 rounded-t-sm", t.fill, point.compare !== undefined && "max-w-6 opacity-90")} style={{ height: height(point.value) }}>
                {point.value > 0 && points.length <= 16 && (
                  <span className="absolute inset-x-0 -top-4.5 text-center text-[0.6875rem] leading-none font-semibold text-muted-foreground tabular-nums">{point.value}</span>
                )}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1 sm:gap-1.5">
          {points.map((point, index) => (
            <span key={index} className="min-w-0 flex-1 text-center text-[0.6875rem] whitespace-nowrap text-muted-foreground">
              {(points.length - 1 - index) % every === 0 ? point.label : ""}
            </span>
          ))}
        </div>
      </div>
      {/* The wrapper is what gets clipped: a table ignores the 1px size of `sr-only` and would widen the page. */}
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">{unit}</th>
              {compareLabel && <th scope="col">{compareLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {points.map((point, index) => (
              <tr key={index}>
                <th scope="row">{point.title ?? point.label}</th>
                <td>{point.value}</td>
                {compareLabel && <td>{point.compare ?? 0}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
