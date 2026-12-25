import Link from "next/link";
import { ArrowLeft, ImageOff, ShieldCheck, Ticket } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";

const PROMISES = [
  { Icon: Ticket, label: "Invite-only" },
  { Icon: ImageOff, label: "No emails or photos" },
  { Icon: ShieldCheck, label: "Moderated with care" },
] as const;

const COLLAGE: { name: string; size: number; className: string }[] = [
  { name: "ballot-box", size: 64, className: "top-[9%] right-[40%] [--float-rotate:-4deg] [animation-delay:-4.5s]" },
  { name: "microphone", size: 96, className: "top-[12%] right-[10%] [--float-rotate:-10deg]" },
  { name: "sparkles", size: 44, className: "top-[31%] right-[28%] [animation-delay:-5s]" },
  { name: "speech-balloon", size: 72, className: "top-[42%] right-[5%] [--float-rotate:6deg] [animation-delay:-1.5s]" },
  { name: "memo", size: 76, className: "top-[61%] right-[15%] [--float-rotate:10deg] [animation-delay:-3s]" },
  { name: "handshake", size: 68, className: "top-[74%] right-[40%] [--float-rotate:-8deg] [animation-delay:-2.2s]" },
];

function BrandPanel({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "isolate sticky top-0 h-svh flex-col justify-between overflow-hidden p-10 text-paper xl:p-14",
        "bg-linear-to-br from-[#146a6d] via-[#115a61] to-[#0d3f4b] dark:from-[#0f4146] dark:via-[#0d343b] dark:to-[#0a2530]",
        className,
      )}
    >
      <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 -z-10 opacity-90 [--pattern-color:rgb(255_255_255/0.16)]" />
      <div aria-hidden className="absolute -right-24 -bottom-32 -z-10 size-[28rem] rounded-full bg-sun/15 blur-3xl dark:bg-sun/6" />
      <div aria-hidden className="absolute -top-28 -left-20 -z-10 size-80 rounded-full bg-coral/15 blur-3xl" />

      <Logo variant="paper" className="text-paper" />

      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[58%]">
        {COLLAGE.map((e) => (
          <span key={e.name} className={cn("absolute animate-float drop-shadow-[0_18px_22px_rgb(0_0_0/0.25)]", e.className)}>
            <Emoji name={e.name} size={e.size} decorative priority />
          </span>
        ))}
      </div>

      <div className="relative max-w-md">
        <p className="text-sm font-semibold tracking-[0.16em] text-sun uppercase">Members only</p>
        <p className="mt-4 font-display text-5xl leading-[1.05] font-semibold tracking-[-0.03em] xl:text-6xl">
          Find your <em className="font-medium">voice</em>.
          <br />
          Shape your <span className="highlight-underline [--hl-color:var(--sun)]">community</span>.
        </p>
        <p className="mt-5 max-w-sm text-base text-paper/80">
          The members-only home of {CLUB.name} — the student club at {CLUB.school}.
        </p>
      </div>

      <ul className="relative flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-paper/90">
        {PROMISES.map(({ Icon, label }) => (
          <li key={label} className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-white/12">
              <Icon aria-hidden className="size-3.5" />
            </span>
            {label}
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Sign-in / sign-up / change-password frame: brand panel on desktop, centered form slot everywhere. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <BrandPanel className="hidden lg:flex" />
      <div className="relative flex min-h-svh flex-col">
        <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-60 lg:hidden" />
        <header className="relative flex h-16 items-center gap-3 px-5 sm:px-8">
          <Logo className="lg:hidden" />
          <div className="ml-auto flex items-center gap-1">
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <Link href="/">
                <ArrowLeft aria-hidden data-icon="inline-start" />
                <span className="max-[22rem]:sr-only">Back to site</span>
              </Link>
            </Button>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="relative flex flex-1 items-center justify-center px-5 py-8 outline-none sm:px-8">
          <div className="w-full max-w-lg">{children}</div>
        </main>
        <footer className="relative px-5 pb-6 sm:px-8">
          <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground lg:hidden">
            {PROMISES.map(({ Icon, label }) => (
              <li key={label} className="flex items-center gap-1.5">
                <Icon aria-hidden className="size-3.5" />
                {label}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Need an invite or help signing in? Ask {CLUB.advisor.name}, the club&apos;s advisor.
          </p>
        </footer>
      </div>
    </div>
  );
}
