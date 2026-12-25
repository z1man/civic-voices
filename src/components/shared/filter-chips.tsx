import Link from "next/link";
import { ScrollToCurrent } from "@/components/shared/scroll-to-current";
import { cn } from "@/lib/utils";

export type FilterChip = {
  label: string;
  href: string;
  active: boolean;
  /** Optional count shown in a small pill. */
  count?: number;
  /** Highlight a non-zero count (something needs attention). */
  attention?: boolean;
};

/**
 * Link-based segmented filter (works without JS, keeps state in the URL). Use for quick views
 * like "Active / All" or content types.
 */
export function FilterChips({ label, chips, className }: { label: string; chips: FilterChip[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn("fade-more-x -mx-1 overflow-x-auto px-1 py-1", className)}>
      <ul className="flex w-max items-center gap-1.5">
        {chips.map((chip) => (
          <li key={chip.href}>
            <Link
              href={chip.href}
              scroll={false}
              aria-current={chip.active ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none",
                "focus-visible:ring-3 focus-visible:ring-ring/50",
                chip.active
                  ? "bg-foreground text-background ring-foreground"
                  : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
              )}
            >
              {chip.label}
              {chip.count !== undefined && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums",
                    chip.active
                      ? "bg-background/20 text-background"
                      : chip.attention && chip.count > 0
                        ? "bg-sun-strong text-on-sun"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {chip.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <ScrollToCurrent current={chips.find((chip) => chip.active)?.href} />
    </nav>
  );
}
