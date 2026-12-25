import Link from "next/link";
import { cn } from "@/lib/utils";

/** Link-based topic filter for /blog (works without JS, keeps the topic in the URL). */
export function TopicFilter({
  topics,
  active,
  total,
}: {
  topics: { id: string; label: string; count: number }[];
  active: string | null;
  total: number;
}) {
  const chips = [{ id: null, label: "All posts", count: total, href: "/blog" }, ...topics.map((topic) => ({ ...topic, href: `/blog?tag=${topic.id}` }))];
  return (
    <nav aria-label="Filter posts by topic" className="max-sm:fade-more-x relative -mx-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
      <ul className="flex w-max items-center gap-2 sm:w-auto sm:flex-wrap">
        {chips.map((chip) => {
          const current = chip.id === active;
          return (
            <li key={chip.href}>
              <Link
                href={chip.href}
                scroll={false}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  current
                    ? "bg-foreground text-background ring-foreground"
                    : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
                )}
              >
                {chip.label}
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums",
                    current ? "bg-background/20 text-background" : "bg-muted text-muted-foreground",
                  )}
                >
                  {chip.count}
                  <span className="sr-only"> {chip.count === 1 ? "post" : "posts"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
