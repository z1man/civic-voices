import Link from "next/link";
import { ArrowRight, EyeOff, HeartHandshake, ImageOff, MessageSquareOff, ShieldCheck, Ticket, type LucideIcon } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import { SAFETY_PROMISES } from "../content";
import { Reveal } from "./reveal";

const ICONS: Record<string, LucideIcon> = {
  "invite-only": Ticket,
  "no-emails-photos": ImageOff,
  moderated: ShieldCheck,
  "no-dms": MessageSquareOff,
  "private-progress": EyeOff,
  "parent-permission": HeartHandshake,
};

/** The six safety promises as an icon list (used inside the panel and on About / Join). */
export function SafetyPromiseList({ className, columns = 2 }: { className?: string; columns?: 2 | 3 }) {
  return (
    <ul className={cn("grid gap-x-8 gap-y-7 sm:grid-cols-2", columns === 3 && "lg:grid-cols-3", className)}>
      {SAFETY_PROMISES.map((promise) => {
        const Icon = ICONS[promise.id] ?? ShieldCheck;
        return (
          <li key={promise.id} className="flex gap-4">
            <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-teal-ink shadow-xs ring-1 ring-teal/20">
              <Icon className="size-5" strokeWidth={1.9} />
            </span>
            <div>
              <h3 className="font-sans text-base font-semibold tracking-normal">{promise.title}</h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">{promise.text}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Home-page safety promise: a calm teal panel with the six promises and links to the policies. */
export function SafetyPromise() {
  return (
    <section aria-labelledby="safety-title">
      <Container className="py-20 sm:py-28">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-[2rem] bg-teal-soft px-6 py-12 ring-1 ring-teal/15 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <div aria-hidden className="pattern-grid pattern-fade absolute inset-0 -z-10 opacity-50" />
            <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
              <div className="flex items-start gap-5 sm:gap-6">
                <div aria-hidden className="relative grid size-20 shrink-0 place-items-center rounded-3xl bg-card shadow-sm ring-1 ring-teal/15 sm:size-24">
                  <Emoji name="shield" size={60} decorative className="animate-float [--float-rotate:-6deg]" />
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-[0.16em] text-teal-ink uppercase">Our safety promise</p>
                  <h2
                    id="safety-title"
                    className="mt-3 font-display text-[1.9rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.5rem]"
                  >
                    Safe by design, for students in grades {CLUB.grades.min}–{CLUB.grades.max}
                  </h2>
                </div>
              </div>
              <div>
                <p className="text-base text-pretty text-muted-foreground sm:text-lg">
                  We collect as little as possible and build safety into every part of the members hub — not as an afterthought.
                </p>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
                  <Link href="/privacy" className="group inline-flex items-center gap-1.5 text-teal-ink underline decoration-teal-ink/30 underline-offset-4 hover:decoration-teal-ink">
                    Read the privacy notice
                    <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/guidelines"
                    className="group inline-flex items-center gap-1.5 text-teal-ink underline decoration-teal-ink/30 underline-offset-4 hover:decoration-teal-ink"
                  >
                    Community guidelines
                    <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </div>
            <SafetyPromiseList columns={3} className="mt-12 border-t border-teal/15 pt-10" />
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
