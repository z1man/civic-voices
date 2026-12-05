import { Emoji } from "@/components/shared/emoji";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export type CoinPillProps = {
  /** Coin balance (or price). */
  amount: number;
  /** Optional change to show after the amount, e.g. +5 after a reward. */
  delta?: number;
  size?: "sm" | "md" | "lg";
  /** Use compact notation (12.4K) for large balances. Default true above 99,999. */
  compact?: boolean;
  /** Prefix for screen readers, e.g. "Price:". */
  srPrefix?: string;
  className?: string;
};

const SIZES = {
  sm: { box: "h-6 gap-1 pl-0.5 pr-2 text-xs", emoji: 18 },
  md: { box: "h-8 gap-1.5 pl-1 pr-3 text-sm", emoji: 22 },
  lg: { box: "h-10 gap-2 pl-1.5 pr-4 text-base", emoji: 28 },
} as const;

/**
 * Coin balance pill with the 3D coin. Server- and client-safe.
 *
 *   <CoinPill amount={stats.coins} />        <CoinPill amount={12} size="sm" srPrefix="Price:" />
 */
export function CoinPill({ amount, delta, size = "md", compact: useCompact, srPrefix, className }: CoinPillProps) {
  const s = SIZES[size];
  const isCompact = useCompact ?? Math.abs(amount) > 99_999;
  const label = `${srPrefix ? `${srPrefix} ` : ""}${nf.format(amount)} ${Math.abs(amount) === 1 ? "coin" : "coins"}`;
  return (
    <span
      data-slot="coin-pill"
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full bg-sun-soft font-semibold text-sun-ink tabular-nums ring-1 ring-sun/45 ring-inset",
        s.box,
        className,
      )}
    >
      <Emoji name="coin" size={s.emoji} decorative />
      <span aria-hidden>{isCompact ? compact.format(amount) : nf.format(amount)}</span>
      <span className="sr-only">{label}</span>
      {typeof delta === "number" && delta !== 0 && (
        <span className={cn("font-bold", delta > 0 ? "text-leaf-ink" : "text-coral-ink")}>
          {delta > 0 ? `+${nf.format(delta)}` : nf.format(delta)}
        </span>
      )}
    </span>
  );
}
