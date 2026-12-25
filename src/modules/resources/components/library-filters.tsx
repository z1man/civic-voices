import Link from "next/link";
import { Star } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { KIND_META, RESOURCE_KINDS, RESOURCE_SORTS, RESOURCE_TOPICS, SORT_LABELS, TOPIC_META, type ResourceTopic } from "../constants";
import type { Library } from "../queries";
import { libraryHref, type LibraryParams } from "../service";
import { KindIcon } from "./kind-icon";

const CHIP =
  "inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9";
const OFF = "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground";
const ON = "bg-foreground text-background ring-foreground";
// `relative` keeps the visually hidden text inside the scroller, or it would widen the page.
const SCROLLER = "max-sm:fade-more-x relative -mx-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] sm:overflow-visible [&::-webkit-scrollbar]:hidden";
const ROW = "flex w-max items-center gap-1.5 sm:w-auto sm:flex-wrap";

function Count({ n, active, noun = "resource" }: { n: number; active: boolean; noun?: string }) {
  return (
    <span className={cn("text-xs font-semibold tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>
      {n}
      <span className="sr-only"> {n === 1 ? noun : `${noun}s`}</span>
    </span>
  );
}

/** Topic chips. `hrefFor` keeps the other filters (the saved list has its own address). */
export function TopicChips({ active, counts, hrefFor }: {
  active: ResourceTopic | null;
  counts: Record<ResourceTopic | "all", number>;
  hrefFor: (topic: ResourceTopic | null) => string;
}) {
  return (
    <nav aria-label="Topics" className={SCROLLER}>
      <ul className={ROW}>
        <li>
          <Link href={hrefFor(null)} scroll={false} aria-current={active === null ? "true" : undefined} className={cn(CHIP, active === null ? ON : OFF)}>
            All topics
            <Count n={counts.all} active={active === null} />
          </Link>
        </li>
        {RESOURCE_TOPICS.map((topic) => {
          const meta = TOPIC_META[topic];
          const on = topic === active;
          const t = tone(meta.tone);
          return (
            <li key={topic}>
              <Link href={hrefFor(topic)} scroll={false} aria-current={on ? "true" : undefined} className={cn(CHIP, "gap-1.5 pl-2.5", on ? cn(t.soft, "ring-2", t.ring) : OFF)}>
                <Emoji name={meta.emoji} size={18} decorative />
                {meta.label}
                <Count n={counts[topic]} active={on} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Type chips: only types that have something to show with the other filters. */
export function KindChips({ params, counts }: { params: LibraryParams; counts: Library["kindCounts"] }) {
  const kinds = RESOURCE_KINDS.filter((kind) => counts[kind] > 0 || kind === params.kind);
  return (
    <nav aria-label="Types" className={SCROLLER}>
      <ul className={ROW}>
        <li>
          <Link href={libraryHref({ ...params, kind: null, page: 1 })} scroll={false} aria-current={params.kind === null ? "true" : undefined} className={cn(CHIP, params.kind === null ? ON : OFF)}>
            All types
          </Link>
        </li>
        {kinds.map((kind) => {
          const on = kind === params.kind;
          return (
            <li key={kind}>
              <Link href={libraryHref({ ...params, kind, page: 1 })} scroll={false} aria-current={on ? "true" : undefined} className={cn(CHIP, "gap-1.5", on ? ON : OFF)}>
                <KindIcon kind={kind} />
                {KIND_META[kind].plural}
                <Count n={counts[kind]} active={on} />
              </Link>
            </li>
          );
        })}

      </ul>
    </nav>
  );
}

/** Staff picks only, on or off. */
export function PicksSwitch({ params }: { params: LibraryParams }) {
  return (
    <Link
      href={libraryHref({ ...params, picks: !params.picks, page: 1 })}
      scroll={false}
      aria-current={params.picks ? "true" : undefined}
      className={cn(CHIP, "h-9 gap-1.5 px-3", params.picks ? "bg-sun-soft text-sun-ink ring-2 ring-sun/70" : OFF)}
    >
      <Star aria-hidden className={cn("size-4", params.picks && "fill-current")} />
      Staff picks
    </Link>
  );
}

export function SortLinks({ params }: { params: LibraryParams }) {
  return (
    <nav aria-label="Sort by" className="flex items-center text-sm">
      <span aria-hidden className="mr-1.5 text-muted-foreground max-sm:hidden">Sort by</span>
      {RESOURCE_SORTS.map((sort) => {
        const on = sort === params.sort;
        return (
          <Link
            key={sort}
            href={libraryHref({ ...params, sort, page: 1 })}
            scroll={false}
            aria-current={on ? "true" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-md px-2.5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              on ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {SORT_LABELS[sort]}
          </Link>
        );
      })}
    </nav>
  );
}
