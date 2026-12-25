import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Logo } from "@/components/site/logo";
import { SiteMobileMenu, SiteNav } from "@/components/site/site-nav";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Sticky public header: logo, primary nav, theme toggle, and "Member sign in" (or "Open My Hub" when the
 * visitor is signed in). Server Component.
 */
export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="elevate-on-scroll sticky top-0 z-40 border-b border-transparent surface-glass print:hidden">
      <Container className="flex h-16 items-center gap-4 lg:gap-8">
        <Logo />
        <SiteNav className="hidden lg:flex" />
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          {user ? (
            <Button asChild className="hidden h-9 gap-2 rounded-full pr-3 pl-1 sm:inline-flex">
              <Link href="/hub">
                <UserAvatar avatar={user.avatar} size="xs" className="ring-2 ring-primary-foreground/30" />
                Open My Hub
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="hidden h-9 rounded-full px-4 sm:inline-flex">
              <Link href="/login">Member sign in</Link>
            </Button>
          )}
          <SiteMobileMenu signedIn={Boolean(user)} className="lg:hidden" />
        </div>
      </Container>
    </header>
  );
}
