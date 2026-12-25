"use client";

import { useOptimistic, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { tryAction } from "@/lib/actions";
import type { NotificationItem } from "@/lib/notifications";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/lib/notifications-actions";
import { askPulse } from "@/lib/pulse";
import { cn } from "@/lib/utils";

type OptimisticState = { unread: number; readIds: string[]; allRead: boolean };
type OptimisticAction = { type: "all" } | { type: "one"; id: string };

const REFRESH_AFTER_MS = 30_000;

export type NotificationsMenuProps = {
  items: NotificationItem[];
  unreadCount: number;
  className?: string;
};

/** Topbar bell with unread badge and a menu of recent notifications. */
export function NotificationsMenu({ items, unreadCount, className }: NotificationsMenuProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const lastRefresh = useRef(0);
  const [state, apply] = useOptimistic<OptimisticState, OptimisticAction>(
    { unread: unreadCount, readIds: [], allRead: false },
    (current, action) =>
      action.type === "all"
        ? { ...current, unread: 0, allRead: true }
        : current.readIds.includes(action.id)
          ? current
          : { ...current, readIds: [...current.readIds, action.id], unread: Math.max(0, current.unread - 1) },
  );

  const isUnread = (n: NotificationItem) => !n.readAt && !state.allRead && !state.readIds.includes(n.id);
  const badge = state.unread > 99 ? "99+" : String(state.unread);

  function onOpenChange(open: boolean) {
    if (!open) return;
    const now = performance.now();
    if (now - lastRefresh.current > REFRESH_AFTER_MS) {
      lastRefresh.current = now;
      void askPulse().then((answer) => answer && router.refresh());
    }
  }

  function markAll() {
    startTransition(async () => {
      apply({ type: "all" });
      const result = await tryAction(markAllNotificationsReadAction());
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  function markOne(n: NotificationItem) {
    if (!isUnread(n)) return;
    startTransition(async () => {
      apply({ type: "one", id: n.id });
      const result = await tryAction(markNotificationReadAction(n.id));
      if (result.ok) router.refresh();
    });
  }

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className={cn("relative text-muted-foreground hover:text-foreground", className)}>
          <Bell aria-hidden className={cn(state.unread > 0 && "text-foreground")} />
          {state.unread > 0 && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] leading-none font-bold text-accent-foreground ring-2 ring-background tabular-nums"
            >
              {badge}
            </span>
          )}
          <span className="sr-only">
            {state.unread > 0 ? `Notifications, ${state.unread} unread` : "Notifications, none unread"}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
          <DropdownMenuLabel className="p-0 font-display text-base font-semibold text-foreground">Notifications</DropdownMenuLabel>
          {state.unread > 0 && (
            <span className="rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-ink">
              {state.unread} new
            </span>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-sun-soft">
              <Emoji name="bell" size={38} decorative className="animate-wiggle" />
            </span>
            <p className="mt-3 font-display text-base font-semibold">You&apos;re all caught up</p>
            <p className="mt-1 max-w-[16rem] text-sm text-muted-foreground">
              Replies, badges and club news will show up here.
            </p>
          </div>
        ) : (
          <DropdownMenuGroup className="max-h-[min(26rem,60vh)] overflow-y-auto p-1.5">
            {items.map((n) => {
              const unread = isUnread(n);
              const body = (
                <>
                  <span
                    aria-hidden
                    className={cn("grid size-9 shrink-0 place-items-center rounded-lg", unread ? "bg-sun-soft" : "bg-muted")}
                  >
                    <Emoji name={n.emoji ?? "bell"} size={22} decorative />
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className={cn("line-clamp-2 text-sm leading-snug", unread ? "font-semibold" : "font-medium")}>
                      {n.title}
                    </span>
                    {n.body && <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>}
                    <RelativeTime date={n.createdAt} className="block text-[0.6875rem] text-muted-foreground" />
                  </span>
                  {unread && (
                    <>
                      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-coral" />
                      <span className="sr-only">(unread)</span>
                    </>
                  )}
                </>
              );
              return n.href ? (
                <DropdownMenuItem key={n.id} asChild className="items-start gap-3 rounded-lg px-2.5 py-2.5" onSelect={() => markOne(n)}>
                  <Link href={n.href}>{body}</Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem key={n.id} className="items-start gap-3 rounded-lg px-2.5 py-2.5" onSelect={() => markOne(n)}>
                  {body}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        )}
        <DropdownMenuSeparator className="m-0" />
        <div className="flex items-center justify-between gap-1 p-1.5">
          <DropdownMenuItem asChild className="text-muted-foreground">
            <Link href="/hub/notifications">
              <Bell aria-hidden />
              See all
            </Link>
          </DropdownMenuItem>
          {state.unread > 0 && (
            <DropdownMenuItem
              className="font-medium text-teal-ink"
              onSelect={(event) => {
                event.preventDefault();
                markAll();
              }}
            >
              <CheckCheck aria-hidden />
              Mark all as read
            </DropdownMenuItem>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
