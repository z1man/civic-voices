import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { APP_NAV, NAV_GROUPS } from "@/modules/registry";
import { Reveal } from "../reveal";

const GROUP_LABEL = Object.fromEntries(NAV_GROUPS.map((g) => [g.id, g.label]));

/**
 * "Inside the members hub": a preview of every members-area space from `APP_NAV`, on an always-dark
 * panel (a `.dark` island, so tokens resolve to their dark values in both themes). Tiles are previews,
 * not links — visitors get one clear call to action.
 */
export function HubPreview({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="members-hub" aria-labelledby="members-hub-title" className="scroll-mt-20 px-3 sm:px-4">
      <div className="dark relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-[2rem] bg-sidebar text-foreground ring-1 ring-white/10 sm:rounded-[2.5rem]">
        <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 -z-10 opacity-70" />
        <div aria-hidden className="absolute -top-56 left-1/2 -z-10 size-[44rem] -translate-x-1/2 rounded-full bg-teal/25 blur-3xl" />
        <div aria-hidden className="absolute -right-40 -bottom-48 -z-10 size-[30rem] rounded-full bg-grape/20 blur-3xl" />

        <Container className="py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold tracking-[0.16em] text-sun-ink uppercase">Inside the members hub</p>
            <h2 id="members-hub-title" className="mt-4 font-display text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
              Everything between meetings, in one <em className="font-medium text-teal-ink">safe</em> place
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
              Members sign in with an invite to learn, practice, discuss, and play — with private progress, no direct messages, and
              moderation built in.
            </p>
          </div>

          <ul className="mt-12 grid grid-cols-2 gap-2.5 sm:mt-14 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {APP_NAV.filter((item) => item.module !== "feedback").map((item, i) => {
              const t = tone(item.tone);
              return (
                <li key={item.href}>
                  <Reveal delay={(i % 4) * 60} className="h-full">
                    <div className="group h-full rounded-2xl bg-card/70 p-3.5 ring-1 ring-white/8 backdrop-blur-sm sm:p-4">
                      <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                        <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl sm:size-12", t.softBg)}>
                          <Emoji
                            name={item.emoji}
                            size={30}
                            decorative
                            className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className={cn("text-[0.625rem] font-bold tracking-[0.14em] uppercase", t.text)}>{GROUP_LABEL[item.group]}</p>
                          <h3 className="font-display text-base leading-tight font-semibold sm:text-lg">{item.label}</h3>
                        </div>
                      </div>
                      <p className="mt-2.5 hidden text-sm text-muted-foreground sm:line-clamp-2">{item.description}</p>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ul>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            {signedIn ? (
              <Button asChild size="lg" className="h-12 rounded-full px-6 text-base">
                <Link href="/hub">
                  Open My Hub
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg" className="h-12 rounded-full px-6 text-base">
                  <Link href="/login">
                    Member sign in
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-6 text-base">
                  <Link href="/join">How to get an invite</Link>
                </Button>
              </>
            )}
          </div>
        </Container>
      </div>
    </section>
  );
}
