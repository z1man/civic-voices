import Link from "next/link";
import { Megaphone } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { CategorySummary } from "../queries";
import { categoryHref, plural } from "../service";

/** A category on /forum: the whole card links to the category. */
export function CategoryCard({ category }: { category: CategorySummary }) {
  const t = tone(category.tone);
  return (
    <article
      className={cn(
        "group/card relative isolate flex flex-col overflow-hidden rounded-2xl bg-card p-5 text-card-foreground shadow-xs ring-1 ring-foreground/8",
        "transition-[box-shadow,transform] duration-200 ease-out hover:shadow-md motion-safe:hover:-translate-y-0.5",
        "has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute -top-14 -right-14 -z-10 size-40 rounded-full opacity-60 transition-transform duration-500 ease-out motion-safe:group-hover/card:scale-110",
          t.softBg,
        )}
      />
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] ring-1 ring-foreground/5 ring-inset dark:shadow-none",
            t.softBg,
          )}
        >
          <Emoji
            name={category.emoji}
            size={30}
            decorative
            className="transition-transform duration-300 ease-out motion-safe:group-hover/card:-rotate-6"
          />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="font-display text-lg leading-tight font-semibold tracking-tight">
            <Link
              href={categoryHref(category.slug)}
              className="outline-none after:absolute after:inset-0 after:content-[''] group-hover/card:underline group-hover/card:decoration-foreground/30 group-hover/card:underline-offset-4"
            >
              {category.name}
            </Link>
          </h3>
          {category.staffOnlyThreads && (
            <span
              className={cn(
                "mt-1.5 inline-flex h-5 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-semibold whitespace-nowrap",
                t.soft,
              )}
            >
              <Megaphone aria-hidden className="size-3" />
              Club leaders post here
            </span>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{category.description}</p>
      <div className="mt-auto pt-4">
        <div className="border-t border-border/70 pt-3.5">
          {category.latest ? (
            <p className="truncate text-sm">
              <span className="text-muted-foreground">Latest: </span>
              <span className="font-medium text-foreground">{category.latest.title}</span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {category.staffOnlyThreads ? "Nothing posted yet." : "No discussions yet — be the first!"}
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">{plural(category.threadCount, "discussion")}</span>
            {category.latest && (
              <span>
                Active <RelativeTime date={category.latest.lastActivityAt} />
              </span>
            )}
          </p>
        </div>
      </div>
    </article>
  );
}
