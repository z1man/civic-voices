import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("en-US");

export type LevelMedallionProps = {
  level: number;
  size?: "xs" | "sm" | "md" | "lg";
  /** Show a "Level" caption under the number (lg) or as visible text next to it. */
  withLabel?: boolean;
  className?: string;
};

const MEDALLION = {
  xs: { box: "size-5 p-[1.5px]", text: "text-[0.625rem]" },
  sm: { box: "size-7 p-[2px]", text: "text-xs" },
  md: { box: "size-10 p-[2.5px]", text: "text-base" },
  lg: { box: "size-16 p-[3px]", text: "text-2xl" },
} as const;

/**
 * Level number in a sun→coral medallion. Presentational and client-safe — pass a computed level.
 * In Server Components prefer `<LevelBadge xp={…} />`, which computes the level for you.
 */
export function LevelMedallion({ level, size = "md", withLabel = false, className }: LevelMedallionProps) {
  const m = MEDALLION[size];
  return (
    <span data-slot="level-medallion" className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <span
        role="img"
        aria-label={`Level ${level}`}
        className={cn(
          "relative inline-grid shrink-0 place-items-center rounded-full bg-linear-to-br from-sun via-sun to-coral shadow-xs",
          m.box,
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-full place-items-center rounded-full bg-card font-display leading-none font-bold text-foreground tabular-nums",
            m.text,
          )}
        >
          {level}
        </span>
      </span>
      {withLabel && <span className="text-sm font-semibold">Level {level}</span>}
    </span>
  );
}

export type XpProgressProps = {
  level: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP needed to go from this level to the next. */
  xpForNextLevel: number;
  size?: "sm" | "md";
  /** Show the "Level n" header and "x XP to Level n+1" footer. Default true. */
  showLabels?: boolean;
  className?: string;
};

/**
 * XP progress toward the next level. Presentational and client-safe (values come from `getStats()` or
 * `levelForXp()` on the server). Server Components can use `<XpBar xp={stats.xp} />` instead.
 */
export function XpProgress({ level, xpIntoLevel, xpForNextLevel, size = "md", showLabels = true, className }: XpProgressProps) {
  const pct = xpForNextLevel > 0 ? Math.min(100, Math.max(0, (xpIntoLevel / xpForNextLevel) * 100)) : 0;
  const remaining = Math.max(0, xpForNextLevel - xpIntoLevel);

  return (
    <div data-slot="xp-progress" className={cn("w-full", className)}>
      {showLabels && (
        <div className="mb-2 flex items-center justify-between gap-3">
          <LevelMedallion level={level} size={size === "sm" ? "xs" : "sm"} withLabel />
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {nf.format(xpIntoLevel)} / {nf.format(xpForNextLevel)} XP
          </span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={`XP toward Level ${level + 1}`}
        aria-valuemin={0}
        aria-valuemax={xpForNextLevel}
        aria-valuenow={xpIntoLevel}
        aria-valuetext={`${nf.format(xpIntoLevel)} of ${nf.format(xpForNextLevel)} XP`}
        className={cn("relative w-full overflow-hidden rounded-full bg-foreground/8", size === "sm" ? "h-1.5" : "h-2.5")}
      >
        <div
          className="h-full origin-left rounded-full bg-linear-to-r from-sun to-coral motion-safe:animate-[cv-bar-fill_0.9s_cubic-bezier(0.22,0.7,0.2,1)_both]"
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabels && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{nf.format(remaining)} XP</span> to Level {level + 1}
        </p>
      )}
    </div>
  );
}
