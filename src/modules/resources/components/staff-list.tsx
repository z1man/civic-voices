import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Bookmark, Pencil, ScanSearch, Search, ThumbsUp } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { KIND_META, RESOURCE_SOURCES, RESOURCE_TOPICS, SOURCE_LABELS, STATUS_LABELS, TOPIC_META } from "../constants";
import type { StaffResource } from "../queries";
import { monthYear, staffHref, type StaffParams } from "../service";
import { KindTile } from "./kind-icon";
import { SourceLink } from "./resource-card";
import { ArchiveButton, CheckedButton, FeatureButton, RestoreButton } from "./staff-buttons";

/** Search, topic and source for the staff list: one plain GET form, so it works without JavaScript. */
export function StaffFilters({ params }: { params: StaffParams }) {
  const filtered = params.q !== "" || params.topic !== null || params.source !== null;
  return (
    <form action="/admin/resources" role="search" aria-label="Filter resources" className="flex flex-wrap items-center gap-2">
      {params.view !== "published" && <input type="hidden" name="view" value={params.view} />}
      <div className="relative min-w-0 flex-1 basis-60">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          key={params.q}
          type="search"
          name="q"
          defaultValue={params.q}
          maxLength={80}
          aria-label="Search titles, descriptions, and links"
          placeholder="Search titles, descriptions, and links"
          autoComplete="off"
          className="h-10 bg-card pl-9"
        />
      </div>
      <NativeSelect key={`topic-${params.topic}`} name="topic" defaultValue={params.topic ?? ""} aria-label="Topic" className="flex-1 basis-36 sm:flex-none [&_select]:h-10 [&_select]:bg-card">
        <NativeSelectOption value="">All topics</NativeSelectOption>
        {RESOURCE_TOPICS.map((topic) => (
          <NativeSelectOption key={topic} value={topic}>{TOPIC_META[topic].label}</NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect key={`source-${params.source}`} name="source" defaultValue={params.source ?? ""} aria-label="Source" className="flex-1 basis-36 sm:flex-none [&_select]:h-10 [&_select]:bg-card">
        <NativeSelectOption value="">All sources</NativeSelectOption>
        {RESOURCE_SOURCES.map((source) => (
          <NativeSelectOption key={source} value={source}>{SOURCE_LABELS[source]}</NativeSelectOption>
        ))}
      </NativeSelect>
      <Button type="submit" variant="outline" className="h-10">Filter</Button>
      {filtered && (
        <Button asChild variant="ghost" className="h-10 text-muted-foreground">
          <Link href={staffHref({ view: params.view })}>Clear</Link>
        </Button>
      )}
    </form>
  );
}

function Row({ item }: { item: StaffResource }) {
  const inLibrary = item.status === "published";
  const reviewable = item.canDecide && (item.status === "pending" || item.status === "rejected");
  return (
    <li className={cn("flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:gap-5", !inLibrary && item.status !== "pending" && "bg-muted/30")}>
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <KindTile kind={item.kind} topic={item.topic} className="mt-0.5" />
        <div className="min-w-0">
          <h2 className="font-sans text-[0.9375rem] leading-snug font-semibold tracking-normal">
            <Link href={`/admin/resources/${item.id}`} className="inline-block min-h-6 rounded-sm leading-6 underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              {item.title}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span>{KIND_META[item.kind].label} · {TOPIC_META[item.topic].label}</span>
            {item.url && <span aria-hidden>·</span>}
            {item.url && <SourceLink item={item} />}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            {!inLibrary && <StatusBadge status={item.status} label={STATUS_LABELS[item.status]} />}
            <span>{item.authorName ? `Shared by ${item.authorName}` : SOURCE_LABELS[item.source]}</span>
            {item.verifiedAt && (
              <span className={cn("inline-flex items-center gap-1", item.dueForCheck && "font-semibold text-sun-ink")}>
                <BadgeCheck aria-hidden className="size-3.5" />
                Checked {monthYear(item.verifiedAt)}
              </span>
            )}
            {item.url && !item.verifiedAt && inLibrary && <span className={cn(item.dueForCheck && "font-semibold text-sun-ink")}>Not checked since it was approved</span>}
            {item.saveCount > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Bookmark aria-hidden className="size-3.5" />
                {plural(item.saveCount, "save")}
              </span>
            )}
            {item.helpfulCount > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ThumbsUp aria-hidden className="size-3.5" />
                {item.helpfulCount} helpful
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 max-lg:pl-[3.125rem]">
        {reviewable && (
          <Button asChild size="sm">
            <Link href={`/resources/${item.id}`}>
              <ScanSearch aria-hidden data-icon="inline-start" />
              Review<span className="sr-only"> {item.title}</span>
            </Link>
          </Button>
        )}
        {inLibrary && item.dueForCheck && <CheckedButton id={item.id} title={item.title} named size="sm" />}
        {inLibrary && item.canDecide && <FeatureButton id={item.id} title={item.title} featured={item.featured} named quiet size="sm" />}
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/resources/${item.id}`}>
            <Pencil aria-hidden data-icon="inline-start" />
            Edit<span className="sr-only"> {item.title}</span>
          </Link>
        </Button>
        {!reviewable && (
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href={`/resources/${item.id}`}>
              <ArrowUpRight aria-hidden data-icon="inline-start" />
              View<span className="sr-only"> {item.title}</span>
            </Link>
          </Button>
        )}
        {inLibrary && item.canDecide && <ArchiveButton id={item.id} title={item.title} version={item.version} named size="sm" />}
        {item.status === "hidden" && item.canDecide && <RestoreButton id={item.id} title={item.title} version={item.version} size="sm" />}
      </div>
    </li>
  );
}

export function StaffList({ items }: { items: readonly StaffResource[] }) {
  return (
    <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {items.map((item) => <Row key={item.id} item={item} />)}
    </ul>
  );
}
