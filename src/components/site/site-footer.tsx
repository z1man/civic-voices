import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Logo } from "@/components/site/logo";
import { SITE_CLUB, SITE_LEARN, SITE_POLICIES } from "@/components/site/site-links";
import { CLUB } from "@/config/club";
import { clubNow } from "@/lib/time";


function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
      >
        {children}
      </Link>
    </li>
  );
}

/** Public footer: club facts, links, policies, advisor contact, credits. Server Component. */
export function SiteFooter() {
  const { schedule, advisor } = CLUB;
  return (
    <footer className="relative mt-20 overflow-hidden border-t border-border/80 bg-card/50 sm:mt-28 print:hidden">
      <div aria-hidden className="pattern-dots pattern-fade-b pointer-events-none absolute inset-x-0 top-0 h-48 opacity-70" />
      <Container className="relative py-12 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr] lg:gap-16">
          <div className="max-w-sm space-y-5">
            <Logo />
            <p className="font-display text-2xl leading-snug font-medium tracking-tight text-balance">{CLUB.tagline}</p>
            <p className="text-sm text-muted-foreground">
              A student club at {CLUB.school} · <span className="whitespace-nowrap">{CLUB.grades.label}</span> ·{" "}
              <span className="whitespace-nowrap">{CLUB.city}</span>
            </p>
            <div className="flex items-start gap-3 rounded-xl bg-card p-4 text-sm shadow-xs ring-1 ring-foreground/8">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-sun-soft">
                <Emoji name="calendar" size={26} decorative />
              </span>
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {schedule.weekdayLabel} · {schedule.timeLabel}
                </p>
                <p className="text-muted-foreground">{schedule.termLabel}</p>
                <p className="flex items-center gap-1 text-muted-foreground">
                  <MapPin aria-hidden className="size-3.5" /> {schedule.location}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
            <FooterColumn title="Learn">
              {SITE_LEARN.map((l) => (
                <FooterLink key={l.href} href={l.href}>
                  {l.label}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="Club">
              {SITE_CLUB.map((l) => (
                <FooterLink key={l.href} href={l.href}>
                  {l.label}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="Members">
              <FooterLink href="/login">Sign in</FooterLink>
              <FooterLink href="/signup">Use an invite code</FooterLink>
              <FooterLink href="/hub">My Hub</FooterLink>
              <FooterLink href="/guide">User guide</FooterLink>
            </FooterColumn>
            <FooterColumn title="Policies & contact">
              {SITE_POLICIES.map((l) => (
                <FooterLink key={l.href} href={l.href}>
                  {l.label}
                </FooterLink>
              ))}
              <li>
                <a
                  href={`mailto:${advisor.email}?subject=${encodeURIComponent(`${CLUB.name} question`)}`}
                  className="inline-flex items-center gap-1.5 text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  <Mail aria-hidden className="size-3.5" />
                  Contact {advisor.name}
                </a>
              </li>
            </FooterColumn>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {clubNow().getFullYear()} {CLUB.name} · A student club at {CLUB.school}
          </p>
          <p>
            3D emoji from{" "}
            <a
              href="https://github.com/microsoft/fluentui-emoji"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              Microsoft Fluent Emoji
              <ArrowUpRight aria-hidden className="size-3" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>{" "}
            (MIT License)
          </p>
        </div>
      </Container>
    </footer>
  );
}
