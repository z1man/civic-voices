import Link from "next/link";
import { Star, ThumbsUp } from "lucide-react";
import { HighlightText } from "@/components/shared/highlight-text";
import { plural, urlHost } from "@/lib/text";
import { cn } from "@/lib/utils";
import { KIND_META, TOPIC_META } from "../constants";
import type { ResourceCard as ResourceCardData } from "../queries";
import { sourceLabel } from "../service";
import { ExternalLink } from "./external-link";
import { KindTile } from "./kind-icon";
import { SaveButton } from "./mark-buttons";

/** Where it comes from: a direct link to another site, or who wrote it here. */
export function SourceLink({ item, className }: { item: Pick<ResourceCardData, "url" | "source" | "title">; className?: string }) {
  if (!item.url) return <span className={cn("truncate text-muted-foreground", className)}>{sourceLabel(item)}</span>;
  return (
    <ExternalLink
      href={item.url}
      className={cn(
        "relative z-10 inline-flex min-h-8 min-w-0 items-center gap-1 rounded-md font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="sr-only">Open “{item.title}” on </span>
      <span className="truncate">{urlHost(item.url)}</span>
    </ExternalLink>
  );
}

export function StaffPickMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold whitespace-nowrap text-sun-ink", className)}>
      <Star aria-hidden className="size-3 fill-current" />
      Staff pick
    </span>
  );
}

export type ResourceCardProps = {
  item: ResourceCardData;
  /** Search words to highlight. */
  terms?: readonly string[];
  headingLevel?: 2 | 3;
  /** See `SaveButton`: set on the saved list, where unsaving removes the card. */
  focusAfterRemoval?: string;
};

/**
 * Library card: type, topic and source at a glance. The title opens the resource's page (the whole card is
 * clickable), the host name goes straight to the site, and the bookmark saves it.
 */
export function ResourceCard({ item, terms = [], headingLevel = 3, focusAfterRemoval }: ResourceCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="group relative isolate flex h-full min-w-0 flex-col rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none sm:p-5">
      <div className="flex items-center gap-3">
        <KindTile kind={item.kind} topic={item.topic} />
        <div className="min-w-0 flex-1 text-xs leading-[1.125rem]">
          <p className="font-semibold text-foreground">{KIND_META[item.kind].label}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
            {TOPIC_META[item.topic].label}
            {item.featured && <StaffPickMark />}
          </p>
        </div>
        <SaveButton itemId={item.id} title={item.title} saved={item.saved} iconOnly focusAfterRemoval={focusAfterRemoval} className="relative z-10 -my-1 -mr-2 sm:-mr-2.5" />
      </div>
      <Heading className="mt-3 font-display text-lg leading-snug font-semibold tracking-tight text-balance">
        <Link
          href={`/resources/${item.id}`}
          className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          <HighlightText text={item.title} query={terms} />
        </Link>
      </Heading>
      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        <HighlightText text={item.description} query={terms} />
      </p>
      <div aria-hidden className="min-h-3 flex-1" />
      <div className="flex min-h-8 items-center gap-3 text-sm">
        <SourceLink item={item} />
        {item.helpfulCount > 0 && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
            <ThumbsUp aria-hidden className="size-3.5" />
            <span aria-hidden>{item.helpfulCount}</span>
            <span className="sr-only">{plural(item.helpfulCount, "member")} found this helpful</span>
          </span>
        )}
      </div>
    </article>
  );
}

/** Cards in a grid that never squeezes them below a readable width. */
export function ResourceGrid({ items, className, ...card }: { items: readonly ResourceCardData[]; className?: string } & Omit<ResourceCardProps, "item">) {
  return (
    <ul className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <ResourceCard item={item} {...card} />
        </li>
      ))}
    </ul>
  );
}
