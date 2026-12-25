"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScrollToCurrent } from "@/components/shared/scroll-to-current";
import { cn } from "@/lib/utils";

export type TabNavItem = {
  label: string;
  href: string;
  /** Small count next to the label (hidden when 0 or undefined). */
  count?: number;
  /** Highlight the count (something needs attention). */
  attention?: boolean;
};

/**
 * Section tabs for a page with sub-pages (a class, an event, the resource library). Real links, so every tab
 * has its own URL; the longest matching href is the current one. Scrolls sideways on small screens.
 */
export function TabNav({ label, items, className }: { label: string; items: TabNavItem[]; className?: string }) {
  const pathname = usePathname();
  const current = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label={label} className={cn("relative mb-8 border-b border-border/80", className)}>
      <ul className="fade-more-x -mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const active = item.href === current;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none",
                  "focus-visible:rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                {item.label}
                {!!item.count && (
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums",
                      item.attention ? "bg-sun-strong text-on-sun" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <ScrollToCurrent current={current} />
    </nav>
  );
}
