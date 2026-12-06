import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: { box: "w-12", band: "py-0.5 text-[0.5625rem]", day: "py-1 text-xl", weekday: "pb-1 text-[0.5625rem]" },
  md: { box: "w-16 sm:w-[4.5rem]", band: "py-1 text-[0.6875rem]", day: "py-1.5 text-3xl sm:text-[2.125rem]", weekday: "pb-1.5 text-[0.6875rem]" },
  lg: { box: "w-20 sm:w-24", band: "py-1.5 text-xs", day: "py-2 text-[2.5rem] sm:text-5xl", weekday: "pb-2 text-xs" },
} as const;

/**
 * Calendar-page tile: "JAN" over a big "5" over "TUE" (club time). Decorative — put the readable date in
 * nearby text. `muted` greys it out (cancelled or past meetings).
 */
export function DateTile({
  date,
  size = "md",
  muted = false,
  className,
}: {
  date: Date;
  size?: keyof typeof SIZES;
  muted?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  return (
    <div
      aria-hidden
      className={cn(
        "relative flex shrink-0 flex-col items-center overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10",
        s.box,
        muted && "opacity-75",
        className,
      )}
    >
      <span
        className={cn(
          "w-full text-center font-bold tracking-[0.16em] uppercase",
          muted ? "bg-muted-foreground/80 text-background" : "bg-coral-strong text-on-coral",
          s.band,
        )}
      >
        {formatClub(date, "MMM")}
      </span>
      <span className={cn("font-display leading-none font-semibold tabular-nums", s.day, muted && "text-muted-foreground")}>
        {formatClub(date, "d")}
      </span>
      <span className={cn("font-medium text-muted-foreground uppercase", s.weekday)}>{formatClub(date, "EEE")}</span>
    </div>
  );
}
