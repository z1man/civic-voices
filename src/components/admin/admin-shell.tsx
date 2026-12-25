"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GROUP_LABEL_CLASS } from "@/components/app/app-sidebar";
import { PageContextLabel, usePageContext } from "@/components/app/app-topbar";
import { activeHref, groupNav, visibleNav } from "@/components/app/nav";
import { StartAtTop } from "@/components/app/start-at-top";
import { SidebarUserMenu, SignOutForm, UserMenu } from "@/components/app/user-menu";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { UnsavedDialog } from "@/components/shared/unsaved-guard";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import type { SessionUser } from "@/lib/auth/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { PageGuideLink } from "@/modules/guide/components/page-guide-link";
import { ADMIN_NAV } from "@/modules/registry";
import { SearchPalette } from "@/modules/search/components/search-palette";

const ADMIN_BUTTON_CLASS = cn(
  "h-10 gap-3 rounded-lg px-2.5 font-medium text-sidebar-foreground/80 transition-colors min-[72rem]:h-8",
  "hover:text-sidebar-foreground",
  "data-active:bg-sidebar-accent data-active:font-semibold data-active:text-white data-active:ring-1 data-active:ring-white/10",
);

function AdminSidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const items = visibleNav(ADMIN_NAV, user);
  const groups = groupNav(items);
  const active = activeHref(pathname, items);
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" className="sidebar-ink border-r-0">
      <nav aria-label="Admin console" className="sidebar-ink flex size-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
        <SidebarHeader className="h-14 flex-row items-center gap-2 px-3 group-data-[collapsible=icon]:px-2">
          <Logo href="/admin" size="sm" variant="paper" wordmarkClassName="group-data-[collapsible=icon]:hidden" />
          <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[0.625rem] font-bold tracking-[0.14em] text-sun uppercase group-data-[collapsible=icon]:hidden">
            Admin
          </span>
        </SidebarHeader>
        <SidebarContent className="scroll-fade-y gap-0 pb-2">
          {groups.map((group) => (
            <SidebarGroup key={group.id} className="py-1">
              <SidebarGroupLabel className={GROUP_LABEL_CLASS}>{group.id === "home" ? "Console" : group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const isActive = item.href === active;
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={item.label} className={ADMIN_BUTTON_CLASS}>
                          <Link href={item.href} aria-current={isActive ? "page" : undefined} onClick={closeOnMobile}>
                            <Icon aria-hidden className={cn("text-sidebar-foreground/55", isActive && tone(item.tone).text)} />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="gap-1 border-t border-sidebar-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Back to My Hub" className={ADMIN_BUTTON_CLASS}>
                <Link href="/hub" onClick={closeOnMobile}>
                  <ArrowLeft aria-hidden />
                  <span>Back to My Hub</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarUserMenu user={user} showAdminLink={false} />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </nav>
      <SidebarRail />
    </Sidebar>
  );
}

export type AdminShellProps = {
  user: SessionUser;
  defaultSidebarOpen?: boolean;
  children: React.ReactNode;
};

/** Admin console frame: ink-dark sidebar (ADMIN_NAV filtered by permission) + topbar + content column. */
export function AdminShell({ user, defaultSidebarOpen = true, children }: AdminShellProps) {
  const context = usePageContext(ADMIN_NAV, { group: "Admin", label: "Console", emoji: "bar-chart" });
  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <AdminSidebar user={user} />
      <div data-slot="admin-inset" className="relative flex min-h-svh w-full min-w-0 flex-1 flex-col bg-background">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 px-3 surface-glass sm:px-4 lg:px-6">
          <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
          <Separator orientation="vertical" className="mx-1 data-vertical:h-5 data-vertical:self-center" />
          <PageContextLabel context={context ? { ...context, group: "Admin" } : null} />
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <SearchPalette user={user} />
            <Button asChild variant="outline" size="sm" className="hidden rounded-full sm:inline-flex">
              <Link href="/hub">
                <ArrowLeft aria-hidden data-icon="inline-start" />
                My Hub
              </Link>
            </Button>
            <ThemeToggle />
            <UserMenu user={user} showAdminLink={false} />
          </div>
        </header>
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
