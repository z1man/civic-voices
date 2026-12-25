"use client";

import { AppSidebar } from "@/components/app/app-sidebar";
import { AppTopbar } from "@/components/app/app-topbar";
import type { ShellStats } from "@/components/app/progress-pills";
import { AnnouncementBanner, ConsentPendingBanner } from "@/components/app/shell-banners";
import { StartAtTop } from "@/components/app/start-at-top";
import { SignOutForm } from "@/components/app/user-menu";
import { UnsavedDialog } from "@/components/shared/unsaved-guard";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { SessionUser } from "@/lib/auth/types";
import type { NotificationItem } from "@/lib/notifications";
import type { Announcement } from "@/lib/settings";
import { PageGuideLink } from "@/modules/guide/components/page-guide-link";
import { APP_NAV } from "@/modules/registry";

export type { ShellStats } from "@/components/app/progress-pills";

export type AppShellProps = {
  user: SessionUser;
  stats: ShellStats;
  notifications: NotificationItem[];
  unreadCount: number;
  announcement: Announcement | null;
  /** Unread counts for sidebar links, by href. */
  navCounts?: Readonly<Record<string, number>>;
  /** From the `sidebar_state` cookie so the server render matches the user's last choice. */
  defaultSidebarOpen?: boolean;
  children: React.ReactNode;
};

/**
 * Members-area frame: collapsible sidebar (sheet on mobile), sticky topbar, announcement/consent banners,
 * and a centered content column (max-w-6xl with responsive padding). Pages render inside <main>.
 */
export function AppShell({
  user,
  stats,
  notifications,
  unreadCount,
  announcement,
  navCounts,
  defaultSidebarOpen = true,
  children,
}: AppShellProps) {
  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <AppSidebar user={user} counts={navCounts} />
      <div data-slot="app-inset" className="relative flex min-h-svh w-full min-w-0 flex-1 flex-col bg-background">
        <AppTopbar user={user} stats={stats} notifications={notifications} unreadCount={unreadCount} navItems={APP_NAV} />
        {announcement && <AnnouncementBanner announcement={announcement} />}
        {user.consentStatus === "pending" && <ConsentPendingBanner />}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-10 lg:py-10"
        >
          {children}
          <PageGuideLink role={user.role} />
        </main>
      </div>
      <StartAtTop />
      <SignOutForm />
      <UnsavedDialog />
    </SidebarProvider>
  );
}
