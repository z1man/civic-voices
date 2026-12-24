"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, LifeBuoy, LogOut, Monitor, Moon, Palette, Settings, ShieldCheck, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { isSignedOut, noAnswerMessage } from "@/lib/actions";
import { signOutAction } from "@/lib/auth/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

export const SIGN_OUT_FORM_ID = "cv-sign-out-form";

/** Hidden form the "Sign out" menu items submit (kept outside menus so it never unmounts mid-submit). */
export function SignOutForm() {
  const router = useRouter();
  async function signOut() {
    try {
      await signOutAction();
    } catch (error) {
      // Another tab signed out already.
      if (isSignedOut(error)) router.push("/");
      else toast.error(noAnswerMessage(error));
    }
  }
  return <form id={SIGN_OUT_FORM_ID} action={signOut} hidden />;
}

type MenuUser = Pick<SessionUser, "username" | "displayName" | "avatar" | "role" | "banned" | "consentStatus">;

function UserMenuContent({
  user,
  side,
  align = "end",
  showAdminLink = true,
}: {
  user: MenuUser;
  side?: "top" | "bottom" | "right";
  align?: "start" | "end";
  showAdminLink?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenuContent side={side} align={align} sideOffset={8} className="w-72 p-1.5">
      <DropdownMenuLabel className="p-0 font-normal">
        <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-2.5 py-2.5">
          <UserAvatar avatar={user.avatar} size="lg" role={user.role} />
          <div className="min-w-0 space-y-1">
            <p className="truncate font-display text-base leading-tight font-semibold text-foreground">{user.displayName}</p>
            <p className="truncate text-sm leading-none text-muted-foreground">@{user.username}</p>
            <RoleBadge role={user.role} className="mt-0.5" />
          </div>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator className="my-1.5" />
      <DropdownMenuGroup>
        <DropdownMenuItem asChild>
          <Link href={`/u/${encodeURIComponent(user.username)}`}>
            <UserRound aria-hidden />
            My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/hub/settings">
            <Settings aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/hub/help">
            <LifeBuoy aria-hidden />
            Help
          </Link>
        </DropdownMenuItem>
        {showAdminLink && can(user, "content.moderate") && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden />
              Admin console
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Palette aria-hidden />
            Appearance
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className="w-40">
              <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
                <DropdownMenuRadioItem value="light">
                  <Sun aria-hidden />
                  Light
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark">
                  <Moon aria-hidden />
                  Dark
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system">
                  <Monitor aria-hidden />
                  System
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      </DropdownMenuGroup>
      <DropdownMenuSeparator className="my-1.5" />
      <DropdownMenuItem asChild>
        <button type="submit" form={SIGN_OUT_FORM_ID} className="w-full">
          <LogOut aria-hidden />
          Sign out
        </button>
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

/** Avatar button + account menu (topbar). Render <SignOutForm /> once on the page. */
export function UserMenu({ user, showAdminLink = true, className }: { user: MenuUser; showAdminLink?: boolean; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("rounded-full p-0 hover:bg-transparent aria-expanded:bg-transparent", className)}
        >
          <UserAvatar avatar={user.avatar} size="sm" className="transition-transform hover:scale-105" />
          <span className="sr-only">Account menu for {user.displayName}</span>
        </Button>
      </DropdownMenuTrigger>
      <UserMenuContent user={user} showAdminLink={showAdminLink} />
    </DropdownMenu>
  );
}

/** Sidebar footer user card that opens the same account menu. Must be inside a SidebarProvider. */
export function SidebarUserMenu({ user, showAdminLink = true }: { user: MenuUser; showAdminLink?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton
          size="lg"
          tooltip={user.displayName}
          className="h-12 gap-2.5 rounded-xl data-[state=open]:bg-sidebar-accent"
        >
          <UserAvatar avatar={user.avatar} size="sm" />
          <span className="grid min-w-0 flex-1 text-left leading-tight">
            <span className="truncate text-sm font-semibold">{user.displayName}</span>
            <span className="truncate text-xs text-sidebar-foreground/65">@{user.username}</span>
          </span>
          <ChevronsUpDown aria-hidden className="ml-auto size-4 text-sidebar-foreground/60" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <UserMenuContent user={user} side="top" align="start" showAdminLink={showAdminLink} />
    </DropdownMenu>
  );
}
