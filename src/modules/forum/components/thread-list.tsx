import { Fragment } from "react";
import Link from "next/link";
import { Lock, MessageSquare, MessageSquareDashed, Pin, type LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { UserChip } from "@/components/shared/user-chip";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { REMOVED_LABEL } from "../constants";
import type { ThreadSummary } from "../queries";
import { categoryHref, highlightSegments, threadHref } from "../service";

/** Highlights every case-insensitive match of `query` with a sun-colored `<mark>`. */
export function HighlightText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightSegments(text, query).map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded-[3px] bg-sun/45 text-foreground [box-decoration-break:clone] dark:bg-sun/30">
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Small icon + text pill for thread states (never color alone). */
export function ThreadFlag({ icon: Icon, label, className }: { icon: LucideIcon; label: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap", className)}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {label}
    </span>
  );
}

export const PINNED_FLAG = "bg-coral-soft text-coral-ink";
export const LOCKED_FLAG = "bg-ink-soft text-muted-foreground";

export type ThreadRowProps = {
  thread: ThreadSummary;
  /** Show the category pill (lists that mix categories). */
  showCategory?: boolean;
  /** Search query to highlight in the title and snippet. */
  query?: string;
  snippet?: { text: string; source: "discussion" | "reply" };
};

/** One discussion in a list: the whole row opens the thread; author and category links stay clickable. */
export function ThreadRow({ thread, showCategory = false, query, snippet }: ThreadRowProps) {
  const category = tone(thread.category.tone);
  const flagged = thread.pinned || thread.locked || thread.status !== "published";
  return (
    <li className="group/row relative flex items-start gap-3.5 px-4 py-4 transition-colors hover:bg-muted/50 sm:gap-4 sm:px-5">
      {thread.pinned && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-coral" />}
      <div className="shrink-0 pt-0.5">
        {thread.author ? (
          <UserAvatar avatar={thread.author.avatar} role={thread.author.role} size="md" />
        ) : (
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
            <MessageSquareDashed className="size-5" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {flagged && (
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            {thread.pinned && <ThreadFlag icon={Pin} label="Pinned" className={PINNED_FLAG} />}
            {thread.locked && <ThreadFlag icon={Lock} label="Locked" className={LOCKED_FLAG} />}
            {thread.status !== "published" && <StatusBadge status={thread.status} />}
          </div>
        )}
        <h3 className="text-[0.9375rem] leading-snug font-semibold break-words text-foreground">
          <Link
            href={threadHref(thread.id)}
            className="outline-none after:absolute after:inset-0 after:content-[''] group-hover/row:underline group-hover/row:decoration-foreground/30 group-hover/row:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
          >
            {thread.deleted ? (
              <span className="font-normal text-muted-foreground italic">{REMOVED_LABEL}</span>
            ) : query ? (
              <HighlightText text={thread.title} query={query} />
            ) : (
              thread.title
            )}
          </Link>
        </h3>
        {snippet?.text ? (
          <p className="mt-1 line-clamp-2 text-sm break-words text-muted-foreground">
            {snippet.source === "reply" && <span className="font-medium text-foreground">In a reply: </span>}
            <HighlightText text={snippet.text} query={query ?? ""} />
          </p>
        ) : (
          thread.excerpt && <p className="mt-0.5 line-clamp-1 text-sm break-words text-muted-foreground">{thread.excerpt}</p>
        )}
        <div className="relative z-10 mt-2 flex w-fit max-w-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:gap-x-1.5">
          {thread.author && <UserChip user={thread.author} size="xs" showRole />}
          {showCategory && (
            <>
              {thread.author && (
                <span aria-hidden className="hidden sm:inline">
                  ·
                </span>
              )}
              <Link
                href={categoryHref(thread.category.slug)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
                  category.soft,
                )}
              >
                <Emoji name={thread.category.emoji} size={14} decorative />
                {thread.category.name}
              </Link>
            </>
          )}
          <span aria-hidden className="hidden sm:inline">
            ·
          </span>
          <span>
            Started <RelativeTime date={thread.createdAt} />
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5 self-center text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground tabular-nums">
          <MessageSquare aria-hidden className="size-3.5" />
          {thread.replyCount}
          <span className="sr-only">{thread.replyCount === 1 ? " reply" : " replies"}</span>
        </span>
        <span className="hidden whitespace-nowrap sm:inline">
          Active <RelativeTime date={thread.lastActivityAt} />
        </span>
      </div>
    </li>
  );
}

/** A framed list of discussions (category pages, the forum home, search results, the hub widget). */
export function ThreadList({
  threads,
  label,
  showCategory,
  query,
  snippets,
}: {
  threads: ThreadSummary[];
  label: string;
  showCategory?: boolean;
  query?: string;
  snippets?: Map<string, { text: string; source: "discussion" | "reply" }>;
}) {
  return (
    <ul aria-label={label} className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {threads.map((thread) => (
        <ThreadRow key={thread.id} thread={thread} showCategory={showCategory} query={query} snippet={snippets?.get(thread.id)} />
      ))}
    </ul>
  );
}
