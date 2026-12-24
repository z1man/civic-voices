"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { tryAction } from "@/lib/actions";
import type { NotificationItem } from "@/lib/notifications";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/lib/notifications-actions";
import { cn } from "@/lib/utils";

type ReadState = { all: boolean; ids: string[] };
type ReadAction = { type: "all" } | { type: "one"; id: string };

/** Optimistic read state on top of the server's `readAt` (the actions revalidate the whole app). */
function useNotificationReads() {
  const [pending, startTransition] = useTransition();
  const [announcement, setAnnouncement] = useState("");
  const [state, apply] = useOptimistic<ReadState, ReadAction>({ all: false, ids: [] }, (current, action) =>
    action.type === "all"
      ? { ...current, all: true }
      : current.ids.includes(action.id)
        ? current
        : { ...current, ids: [...current.ids, action.id] },
  );

  const isUnread = (n: Pick<NotificationItem, "id" | "readAt">) => !n.readAt && !state.all && !state.ids.includes(n.id);

  function markOne(n: NotificationItem, announce = false) {
    if (!isUnread(n)) return;
    startTransition(async () => {
      apply({ type: "one", id: n.id });
      const result = await tryAction(markNotificationReadAction(n.id));
      if (!result.ok) toast.error(result.error);
      else if (announce) setAnnouncement(`Marked “${n.title}” as read.`);
    });
  }

  function markAll() {
    startTransition(async () => {
      apply({ type: "all" });
      const result = await tryAction(markAllNotificationsReadAction());
      if (!result.ok) toast.error(result.error);
      else setAnnouncement(result.data.count > 0 ? "All notifications marked as read." : "Everything was already read.");
    });
  }

  return { state, isUnread, markOne, markAll, pending, announcement };
}

type RowProps = {
  item: NotificationItem;
  unread: boolean;
  compact?: boolean;
  onOpen: (item: NotificationItem) => void;
  onMarkRead?: (item: NotificationItem) => void;
};

function NotificationRow({ item, unread, compact = false, onOpen, onMarkRead }: RowProps) {
  return (
    <li
      data-unread={unread || undefined}
      className={cn(
        "group/row relative flex items-start gap-3.5 px-4 py-3.5 transition-colors sm:px-5",
        item.href && "hover:bg-muted/50 focus-within:bg-muted/50",
        unread && "bg-primary/[0.035]",
      )}
    >
      {unread && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-coral" />}
      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", unread ? "bg-sun-soft" : "bg-muted")}>
        <Emoji name={item.emoji ?? "bell"} size={24} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[0.9375rem] leading-snug", unread ? "font-semibold text-foreground" : "font-medium text-foreground/85")}>
          {item.href ? (
            <Link
              href={item.href}
              onClick={() => onOpen(item)}
              className="outline-none after:absolute after:inset-0 after:content-[''] group-hover/row:underline group-hover/row:decoration-foreground/30 group-hover/row:underline-offset-4 focus-visible:after:rounded-[inherit] focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
            >
              {item.title}
            </Link>
          ) : (
            item.title
          )}
          {unread && <span className="sr-only"> (unread)</span>}
        </p>
        {item.body && (
          <p className={cn("mt-0.5 text-sm text-muted-foreground", compact ? "line-clamp-1" : "line-clamp-3")}>{item.body}</p>
        )}
        <RelativeTime date={item.createdAt} className="mt-1 block text-xs text-muted-foreground" />
      </div>
      {unread &&
        (onMarkRead ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onMarkRead(item)}
                className="relative z-10 -mr-1 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <Check aria-hidden />
                <span className="sr-only">Mark “{item.title}” as read</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Mark as read</TooltipContent>
          </Tooltip>
        ) : (
          <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-coral" />
        ))}
    </li>
  );
}

/** Compact list for the dashboard: opening a notification marks it read. */
export function NotificationFeed({ items }: { items: NotificationItem[] }) {
  const reads = useNotificationReads();
  return (
    <ul aria-label="Recent notifications" className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {items.map((item) => (
        <NotificationRow key={item.id} item={item} unread={reads.isUnread(item)} compact onOpen={(n) => reads.markOne(n)} />
      ))}
    </ul>
  );
}

export type NotificationDayGroup = { key: string; label: string; items: NotificationItem[] };

export type NotificationsPanelProps = {
  /** Server-grouped by club day (labels like "Today" are computed on the server). */
  groups: NotificationDayGroup[];
  filter: "all" | "unread";
  unreadCount: number;
  /** Link to the next (older) page, if any. */
  olderHref: string | null;
  /** Link back to the newest page when viewing an older page. */
  newestHref: string | null;
  /** Rendered when there is nothing to list. */
  empty: React.ReactNode;
};

const FILTER_LINK =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-xs";

/** Full notifications list with All/Unread filter, per-item and bulk "mark as read". */
export function NotificationsPanel({ groups, filter, unreadCount, olderHref, newestHref, empty }: NotificationsPanelProps) {
  const reads = useNotificationReads();
  const visible = groups.flatMap((g) => g.items);
  const markedHere = visible.filter((n) => !n.readAt && reads.state.ids.includes(n.id)).length;
  const unread = reads.state.all ? 0 : Math.max(0, unreadCount - markedHere);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter notifications" className="inline-grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          <Link href="/hub/notifications" aria-current={filter === "all" ? "page" : undefined} className={FILTER_LINK}>
            All
          </Link>
          <Link href="/hub/notifications?filter=unread" aria-current={filter === "unread" ? "page" : undefined} className={FILTER_LINK}>
            Unread
            {unread > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[0.6875rem] leading-none font-bold text-accent-foreground tabular-nums">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        </nav>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={reads.markAll} disabled={reads.pending}>
            <CheckCheck aria-hidden data-icon="inline-start" />
            Mark all as read
          </Button>
        )}
      </div>

      <p aria-live="polite" role="status" className="sr-only">
        {reads.announcement}
      </p>

      {visible.length === 0 ? (
        empty
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`notif-day-${group.key}`}>
              <h2
                id={`notif-day-${group.key}`}
                className="mb-2.5 font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase"
              >
                {group.label}
              </h2>
              <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
                {group.items.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    unread={reads.isUnread(item)}
                    onOpen={(n) => reads.markOne(n)}
                    onMarkRead={(n) => reads.markOne(n, true)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {(olderHref || newestHref) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {newestHref && (
            <Button asChild variant="ghost">
              <Link href={newestHref}>Back to newest</Link>
            </Button>
          )}
          {olderHref && (
            <Button asChild variant="outline">
              <Link href={olderHref}>Show older notifications</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
