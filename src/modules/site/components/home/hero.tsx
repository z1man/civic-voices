import Link from "next/link";
import { ArrowRight, CalendarDays, ShieldCheck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Highlight } from "@/components/shared/highlight";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CLUB_LEDE, PILLAR_ART } from "../../content";
import type { NextMeeting } from "../../schedule";
import { NextMeetingTicket } from "../next-meeting-ticket";

/** Home hero: editorial headline, lede, CTAs, and a collage with a warm-up prompt and the next meeting pass. */
export function HomeHero({ next }: { next: NextMeeting | null }) {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-80" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 -right-32 -z-10 size-[38rem] rounded-full bg-sun/25 blur-3xl dark:bg-sun/8"
      />
      <div aria-hidden className="pointer-events-none absolute top-1/4 -left-48 -z-10 size-[30rem] rounded-full bg-teal/8 blur-3xl" />

      <Container className="grid grid-cols-1 items-center gap-x-10 gap-y-16 pt-10 pb-20 sm:pt-14 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:pt-20 lg:pb-28">
        <div className="min-w-0">
          <p className="inline-flex max-w-full animate-rise items-center gap-2 rounded-full bg-card/80 py-1.5 pr-3.5 pl-2 text-xs font-semibold shadow-xs ring-1 ring-foreground/8 backdrop-blur sm:text-[0.8125rem]">
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-coral-soft">
              <span className="size-1.5 rounded-full bg-coral" />
            </span>
            <span className="min-w-0 truncate">
              <span className="max-[420px]:hidden">A student club at </span>
              {CLUB.school} · {CLUB.grades.label}
            </span>
          </p>

          <h1
            id="hero-title"
            className="mt-7 animate-rise font-display text-[2.7rem] leading-[0.98] font-semibold tracking-[-0.035em] [animation-delay:60ms] min-[400px]:text-[3.1rem] sm:text-7xl lg:text-[4.5rem] xl:text-[5.6rem]"
          >
            Find your{" "}
            <Highlight animate>
              <em className="font-medium">voice</em>
            </Highlight>
            .
            <br />
            Shape your{" "}
            <Highlight variant="underline" tone="coral" animate>
              community
            </Highlight>
            .
          </h1>

          <p className="mt-7 max-w-xl animate-rise text-lg leading-relaxed text-pretty text-muted-foreground [animation-delay:120ms] sm:text-xl">
            {CLUB_LEDE}
          </p>

          <div className="mt-9 flex animate-rise flex-wrap items-center gap-3 [animation-delay:180ms]">
            <Button asChild size="lg" className="h-12 rounded-full px-6 text-base shadow-sm">
              <Link href="/join">
                Join the club
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-full bg-card/70 px-6 text-base backdrop-blur">
              <Link href="/schedule">
                <CalendarDays aria-hidden data-icon="inline-start" />
                Meeting details
              </Link>
            </Button>
          </div>

          <p className="mt-7 flex animate-rise items-start gap-2 text-sm text-muted-foreground [animation-delay:240ms] sm:items-center">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink sm:mt-0" />
            <span>
              Parent or guardian?{" "}
              <Link href="/privacy" className="font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground">
                See how we keep members safe
              </Link>
              .
            </span>
          </p>
        </div>

        <HeroCollage next={next} />
      </Container>
    </section>
  );
}

function HeroCollage({ next }: { next: NextMeeting | null }) {
  return (
    <div className="relative mx-auto w-full max-w-[33rem] animate-rise [animation-delay:200ms] lg:mr-0">
      <span aria-hidden className="absolute -top-10 -left-3 z-20 animate-float [--float-rotate:-14deg] sm:-left-8">
        <Emoji name="microphone" size={92} decorative priority className="drop-shadow-[0_14px_16px_rgb(16_40_63/0.22)]" />
      </span>
      <span aria-hidden className="absolute top-[30%] -right-4 z-20 hidden animate-float-slow [animation-delay:-2s] sm:block">
        <Emoji name="sparkles" size={46} decorative />
      </span>
      <span aria-hidden className="absolute -bottom-9 -left-2 z-30 animate-float [--float-rotate:-8deg] [animation-delay:-3.5s] sm:-left-6">
        <Emoji name="speech-balloon" size={64} decorative className="drop-shadow-[0_12px_14px_rgb(16_40_63/0.2)]" />
      </span>

      <div
        aria-hidden
        className="absolute inset-x-0 top-0 bottom-24 translate-x-3 -translate-y-3 rotate-[4deg] rounded-[1.75rem] bg-coral-soft shadow-sm ring-1 ring-coral/15 sm:translate-x-5 sm:-translate-y-4"
      />

      <div className="relative z-10 -rotate-[1.5deg] rounded-[1.75rem] bg-card p-7 shadow-xl ring-1 ring-foreground/8 sm:p-9">
        <p className="pl-1 text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">Warm-up question</p>
        <div className="mt-4 flex items-start gap-3">
          <SpeechBracket className="h-16 sm:h-[4.5rem]" />
          <p className="pt-1 font-display text-[1.6rem] leading-[1.18] font-medium tracking-tight text-balance sm:text-[1.9rem]">
            What is one change that would make our community better?
          </p>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-4" aria-label="Our four pillars">
          {CLUB.pillars.map((p) => {
            const art = PILLAR_ART[p.id];
            return (
              <li key={p.id} className={cn("rounded-2xl px-2 pt-3 pb-2.5 text-center", tone(art?.tone).soft)}>
                <Emoji name={art?.emoji ?? "sparkles"} size={38} decorative className="mx-auto" />
                <span className="mt-1.5 block text-sm font-semibold">{p.label}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <NextMeetingTicket
        next={next}
        className="relative z-20 mt-[-1.25rem] ml-auto w-[94%] rotate-[2deg] sm:mt-[-1.25rem] sm:w-[86%] sm:rotate-[3deg]"
      />
    </div>
  );
}
