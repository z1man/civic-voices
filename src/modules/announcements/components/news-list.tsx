import Link from "next/link";
import { ArrowRight, Pin } from "lucide-react";
import { DateTile } from "@/components/shared/date-tile";
import { formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CoverArt } from "@/modules/blog/components/cover-art";
import { CATEGORY_META } from "../constants";
import type { PublicNewsItem } from "../queries";
import { newsPath } from "../service";
import { CategoryBadge } from "./badges";

function NewsDate({ date }: { date: Date }) {
  return <time dateTime={date.toISOString()}>{formatClub(date, "MMMM d, yyyy")}</time>;
}

function PinnedNote() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-coral-ink">
      <Pin aria-hidden className="size-3.5" strokeWidth={2.25} />
      Pinned
    </span>
  );
}

/** The top story on /news: the pinned or newest public announcement. One link covers the whole card. */
export function LeadNews({ item }: { item: PublicNewsItem }) {
  const meta = CATEGORY_META[item.category];
  return (
    <article className="group relative grid overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/8 transition-shadow duration-300 hover:shadow-lg has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <CoverArt emoji={meta.emoji} tone={meta.tone} size="feature" priority className="h-40 sm:h-52 md:min-h-72" />
      <div className="flex flex-col p-6 sm:p-8 lg:p-10">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <CategoryBadge category={item.category} />
          {item.pinned && <PinnedNote />}
          <NewsDate date={item.publishedAt} />
        </p>
        <h3 className="mt-4 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-balance break-words sm:text-4xl">
          <Link href={newsPath(item.slug)} className="outline-none after:absolute after:inset-0 after:rounded-3xl">
            {item.title}
          </Link>
        </h3>
        {item.summary && <p className="mt-4 line-clamp-4 text-base text-pretty break-words text-muted-foreground sm:text-lg">{item.summary}</p>}
        <span aria-hidden className={cn("mt-auto inline-flex items-center gap-1.5 pt-8 text-sm font-semibold", tone(meta.tone).text)}>
          Read the announcement
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}

/** Dated rows for the rest of the news. */
export function NewsList({ items, label }: { items: readonly PublicNewsItem[]; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
      {items.map((item) => (
        <li
          key={item.slug}
          className="group relative flex items-start gap-4 p-5 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:gap-6 sm:p-6"
        >
          <DateTile date={item.publishedAt} tone={CATEGORY_META[item.category].tone} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-muted-foreground">
              <CategoryBadge category={item.category} />
              {item.pinned && <PinnedNote />}
              <NewsDate date={item.publishedAt} />
            </p>
            <h3 className="mt-2 font-display text-xl leading-snug font-semibold tracking-tight text-balance break-words">
              <Link
                href={newsPath(item.slug)}
                className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
              >
                {item.title}
              </Link>
            </h3>
            {item.summary && <p className="mt-1.5 line-clamp-2 text-[0.9375rem] break-words text-muted-foreground">{item.summary}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
