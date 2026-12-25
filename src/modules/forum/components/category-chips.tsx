import Link from "next/link";
import { Emoji } from "@/components/shared/emoji";
import { cn } from "@/lib/utils";

export type CategoryChip = { label: string; href: string; active: boolean; emoji?: string };

/**
 * Link-based category filter (state lives in the URL, works without JavaScript). Same look as the
 * admin `FilterChips`, but scrolls sideways on phones and wraps on wider screens.
 */
export function CategoryChips({ label, chips, className }: { label: string; chips: CategoryChip[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn("max-sm:fade-more-x -mx-1 overflow-x-auto px-1 py-1 sm:overflow-visible", className)}>
      <ul className="flex w-max items-center gap-1.5 sm:w-auto sm:flex-wrap">
        {chips.map((chip) => (
          <li key={chip.href}>
            <Link
              href={chip.href}
              scroll={false}
              aria-current={chip.active ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none",
                "focus-visible:ring-3 focus-visible:ring-ring/50",
                chip.active
                  ? "bg-foreground text-background ring-foreground"
                  : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
              )}
            >
              {chip.emoji && <Emoji name={chip.emoji} size={16} decorative />}
              {chip.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
