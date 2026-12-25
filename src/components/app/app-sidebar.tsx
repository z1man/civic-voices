"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { activeHref, groupNav, visibleNav } from "@/components/app/nav";
import { SidebarUserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/site/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { APP_NAV } from "@/modules/registry";

/** Shared look for sidebar nav buttons (members + admin). */
export const NAV_BUTTON_CLASS = cn(
  "h-10 gap-3 rounded-lg px-2.5 font-medium text-sidebar-foreground/80 transition-[background-color,color,box-shadow] min-[72rem]:h-8",
  "hover:text-sidebar-foreground",
  "data-active:bg-card data-active:font-semibold data-active:text-sidebar-foreground data-active:shadow-xs data-active:ring-1 data-active:ring-sidebar-border",
  "dark:data-active:bg-sidebar-accent",
);

export const GROUP_LABEL_CLASS =
  "h-6 px-2.5 text-[0.6875rem] font-semibold tracking-[0.14em] text-sidebar-foreground/65 uppercase group-data-[collapsible=icon]:-mt-6";

/** Members-area sidebar: grouped registry nav filtered by permission, collapsible to icons. */
export function AppSidebar({ user, counts = {} }: { user: SessionUser; counts?: Readonly<Record<string, number>> }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const items = visibleNav(APP_NAV, user);
  const groups = groupNav(items);
  const active = activeHref(pathname, items);
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <nav aria-label="Members area" className="flex min-h-0 flex-1 flex-col">
        <SidebarHeader className="h-14 flex-row items-center px-3 group-data-[collapsible=icon]:px-2">
          <Logo href="/hub" size="sm" wordmarkClassName="group-data-[collapsible=icon]:hidden" className="min-w-0" />
        </SidebarHeader>
        <SidebarContent className="scroll-fade-y gap-0 pb-2">
          {groups.map((group) => (
            <SidebarGroup key={group.id} className="py-1">
              <SidebarGroupLabel className={GROUP_LABEL_CLASS}>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const isActive = item.href === active;
                    const Icon = item.icon;
                    const unread = counts[item.href] ?? 0;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={item.label} className={NAV_BUTTON_CLASS}>
                          <Link href={item.href} aria-current={isActive ? "page" : undefined} onClick={closeOnMobile}>
                            <Icon aria-hidden className={cn("text-sidebar-foreground/60", isActive && tone(item.tone).text)} />
                            <span>{item.label}</span>
                            {unread > 0 && <span className="sr-only">({unread} unread)</span>}
                          </Link>
                        </SidebarMenuButton>
                        {unread > 0 && (
                          <SidebarMenuBadge aria-hidden className="rounded-full bg-coral-soft font-semibold text-coral-ink">
                            {unread > 99 ? "99+" : unread}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
          {can(user, "content.moderate") && (
            <SidebarGroup className="mt-auto py-1">
              <SidebarGroupLabel className={GROUP_LABEL_CLASS}>Leaders</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip="Admin console" className={NAV_BUTTON_CLASS}>
                      <Link href="/admin" onClick={closeOnMobile}>
                        <ShieldCheck aria-hidden />
                        <span>Admin console</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border/80 p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarUserMenu user={user} />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </nav>
      <SidebarRail />
    </Sidebar>
  );
}
