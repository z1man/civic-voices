import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { APP_NAV, isModuleLive, type NavGroupId } from "@/modules/registry";
import { Reveal } from "../reveal";

const GROUPS: { id: NavGroupId; title: string; text: string }[] = [
  { id: "learn", title: "Learn", text: "Attend class, study at your own pace, and practice until it sticks." },
  { id: "community", title: "Share", text: "Ask, answer, discuss, and pass on what helped you." },
  { id: "club", title: "Take part", text: "Plan your week, sign up, show up, and serve." },
];

/**
 * "Inside the members hub": the spaces members can use today, straight from the module registry (nothing that
 * isn't live yet), on an always-dark panel (a `.dark` island, so tokens resolve to their dark values in both
 * themes). The lists are previews, not links: visitors get one clear call to action.
 */
export function HubPreview({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="members-hub" aria-labelledby="members-hub-title" className="scroll-mt-20 px-3 sm:px-4">
      <div className="dark relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-[2rem] bg-sidebar text-foreground ring-1 ring-white/10 sm:rounded-[2.5rem]">
        <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 -z-10 opacity-70" />
        <div aria-hidden className="absolute -top-56 left-1/2 -z-10 size-[44rem] -translate-x-1/2 rounded-full bg-teal/25 blur-3xl" />

        <Container className="py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold tracking-[0.16em] text-sun-ink uppercase">Inside the members hub</p>
            <h2 id="members-hub-title" className="mt-4 font-display text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
              One <em className="font-medium text-teal-ink">safe</em> place for everything between meetings
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
              Members sign in with an invite. Progress stays private, there are no direct messages, and people moderate what gets posted.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:mt-14 lg:grid-cols-3">
            {GROUPS.map((group, index) => (
              <Reveal key={group.id} delay={index * 80} className="h-full">
                <div className="h-full rounded-2xl bg-card/70 p-5 ring-1 ring-white/8 backdrop-blur-sm sm:p-6">
                  <h3 className="font-display text-2xl font-semibold tracking-tight">{group.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{group.text}</p>
                  <ul className="mt-6 space-y-4">
                    {APP_NAV.filter((item) => item.group === group.id && isModuleLive(item.module)).map((item) => (
                      <li key={item.href} className="flex items-start gap-3.5">
                        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone(item.tone).softBg)}>
                          <Emoji name={item.emoji} size={26} decorative />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[0.9375rem] leading-snug font-semibold">{item.label}</span>
                          <span className="block text-sm leading-snug text-muted-foreground">{item.description}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>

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
                  <Link href="/join">
                    How to get an invite
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-6 text-base">
                  <Link href="/login">Member sign in</Link>
                </Button>
              </>
            )}
          </div>
        </Container>
      </div>
    </section>
  );
}
