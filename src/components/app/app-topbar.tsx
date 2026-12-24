"use client";

import { usePathname } from "next/navigation";
import { activeHref } from "@/components/app/nav";
import { NotificationsMenu } from "@/components/app/notifications-menu";
import { ProgressPills, type ShellStats } from "@/components/app/progress-pills";
import { UserMenu } from "@/components/app/user-menu";
import { Emoji } from "@/components/shared/emoji";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import type { NotificationItem } from "@/lib/notifications";
import { NAV_GROUPS, type NavItem } from "@/modules/registry";
import { FeedbackButton } from "@/modules/feedback/components/feedback-button";
import { SearchPalette } from "@/modules/search/components/search-palette";

type Context = { group?: string; label: string; emoji: string };

const EXTRA_CONTEXT: { prefix: string; context: Context }[] = [
  { prefix: "/hub/settings", context: { group: "Home", label: "Settings", emoji: "gear" } },
  { prefix: "/hub/notifications", context: { group: "Home", label: "Notifications", emoji: "bell" } },
  { prefix: "/search", context: { label: "Search", emoji: "compass" } },
  { prefix: "/u/", context: { group: "Community", label: "Profile", emoji: "busts" } },
];

/** Resolve "Group / Page" + emoji for the current path from a nav list. */
export function usePageContext(items: NavItem[], fallback?: Context): Context | null {
  const pathname = usePathname();
  const extra = EXTRA_CONTEXT.find((e) => pathname.startsWith(e.prefix));
  if (extra) return extra.context;
  const href = activeHref(pathname, items);
  const item = items.find((i) => i.href === href);
  if (!item) return fallback ?? null;
  return { group: NAV_GROUPS.find((g) => g.id === item.group)?.label, label: item.label, emoji: item.emoji };
}

/** "Learn / Courses" with the module emoji. */
export function PageContextLabel({ context }: { context: Context | null }) {
  if (!context) return null;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <Emoji name={context.emoji} size={20} decorative className="shrink-0" />
      {context.group && (
        <>
          <span className="hidden text-muted-foreground sm:inline">{context.group}</span>
          <span aria-hidden className="hidden text-muted-foreground/60 sm:inline">
            /
          </span>
        </>
      )}
      <span className="truncate font-semibold">{context.label}</span>
    </div>
  );
}

export type AppTopbarProps = {
  user: SessionUser;
  stats: ShellStats;
  notifications: NotificationItem[];
  unreadCount: number;
  navItems: NavItem[];
};

/** Members topbar: sidebar toggle, page context, search, level/XP, feedback, notifications, account menu. */
export function AppTopbar({ user, stats, notifications, unreadCount, navItems }: AppTopbarProps) {
  const context = usePageContext(navItems);
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 px-3 surface-glass sm:px-4 lg:px-6">
      <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
      <Separator orientation="vertical" className="mx-1 data-vertical:h-5 data-vertical:self-center" />
      <PageContextLabel context={context} />
      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <SearchPalette user={user} />
        {can(user, "rewards.earn") && <ProgressPills stats={stats} />}
        {can(user, "feedback.submit") && <FeedbackButton />}
        <NotificationsMenu items={notifications} unreadCount={unreadCount} />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
