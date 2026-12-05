"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, CalendarDays, Menu } from "lucide-react";
import { Logo } from "@/components/site/logo";
import { SITE_NAV, isActivePath } from "@/components/site/site-links";
import { ThemeSwitcher } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";

/** Desktop navigation with an active-page indicator. */
export function SiteNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={cn("items-center gap-0.5", className)}>
      {SITE_NAV.map((link) => {
        const active = isActivePath(pathname, link.href);
        const isJoin = link.href === "/join";
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-full px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isJoin
                ? "ml-1 bg-coral-soft text-coral-ink hover:bg-coral/20"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              active && !isJoin && "text-foreground",
            )}
          >
            {link.label}
            {active && !isJoin && (
              <span aria-hidden className="absolute inset-x-3 -bottom-[5px] h-[2px] rounded-full bg-coral" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Mobile sheet menu: numbered editorial links, CTAs, and the meeting time. */
export function SiteMobileMenu({ signedIn, className }: { signedIn: boolean; className?: string }) {
  const pathname = usePathname();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className={className}>
          <Menu aria-hidden className="size-5" />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[88%] gap-0 bg-background p-0 sm:max-w-sm">
        <SheetHeader className="border-b border-border/70 px-5 py-4">
          <SheetTitle asChild>
            <div>
              <Logo href={null} size="sm" />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {SITE_NAV.map((link, i) => {
              const active = isActivePath(pathname, link.href);
              return (
                <li key={link.href}>
                  <SheetClose asChild>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex items-baseline gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-muted",
                        active && "bg-muted",
                      )}
                    >
                      <span className="w-6 font-display text-sm text-coral-ink tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="font-display text-2xl font-semibold tracking-tight">{link.label}</span>
                      <ArrowRight
                        aria-hidden
                        className="ml-auto size-4 self-center text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                      />
                    </Link>
                  </SheetClose>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="space-y-4 border-t border-border/70 px-5 py-5">
          <div className="flex items-center gap-3 rounded-xl bg-card p-3 text-sm shadow-xs ring-1 ring-foreground/8">
            <span className="grid size-9 place-items-center rounded-lg bg-teal-soft text-teal-ink">
              <CalendarDays aria-hidden className="size-4" />
            </span>
            <span>
              <span className="block font-semibold">
                {CLUB.schedule.weekdayLabel} · {CLUB.schedule.timeLabel}
              </span>
              <span className="text-muted-foreground">{CLUB.schedule.termLabel}</span>
            </span>
          </div>
          <ThemeSwitcher size="sm" />
          <SheetClose asChild>
            <Button asChild size="lg" className="w-full">
              <Link href={signedIn ? "/hub" : "/login"}>{signedIn ? "Open My Hub" : "Member sign in"}</Link>
            </Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
