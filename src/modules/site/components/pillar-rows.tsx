import { ChapterLabel } from "@/components/shared/chapter-label";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { PILLAR_ART } from "../content";
import { Reveal } from "./reveal";

/**
 * The pillars as an editorial table of contents: chapter number, a big display word, the summary
 * from `CLUB.pillars`, a fact line, and the members-hub spaces that go with it.
 */
export function PillarRows({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <ol className="border-b border-border/80">
      {CLUB.pillars.map((pillar, i) => {
        const art = PILLAR_ART[pillar.id];
        const t = tone(art?.tone);
        return (
          <li key={pillar.id} className="border-t border-border/80">
            <Reveal delay={i * 60} className="group grid grid-cols-1 gap-x-10 gap-y-5 py-9 sm:py-11 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto] md:items-center">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <ChapterLabel number={i + 1} label={pillar.label} tone={art?.tone} />
                  <Heading className="mt-3 font-display text-5xl leading-[0.95] font-semibold tracking-[-0.04em] min-[360px]:text-6xl sm:text-7xl">
                    {pillar.label}
                    <span aria-hidden className={t.text}>
                      .
                    </span>
                  </Heading>
                </div>
                <Emoji name={art?.emoji ?? "sparkles"} size={56} decorative className="mt-1 rotate-6 md:hidden" />
              </div>
              <div className="max-w-xl">
                <p className="font-display text-xl leading-snug font-medium tracking-tight text-pretty sm:text-2xl">{pillar.summary}</p>
                {art && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{art.detail}</p>}
                {art && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">In the hub</p>
                    <ul className="flex flex-wrap gap-2">
                      {art.hub.map((space) => (
                        <li
                          key={space.label}
                          className="inline-flex items-center gap-1.5 rounded-full bg-card py-1 pr-3 pl-1.5 text-sm font-medium shadow-xs ring-1 ring-foreground/8"
                        >
                          <Emoji name={space.emoji} size={20} decorative />
                          {space.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div
                aria-hidden
                className={cn(
                  "hidden size-32 place-items-center rounded-full ring-8 ring-background md:grid lg:size-36",
                  t.softBg,
                )}
              >
                <Emoji
                  name={art?.emoji ?? "sparkles"}
                  size={80}
                  decorative
                  className="rotate-6 drop-shadow-[0_10px_12px_rgb(16_40_63/0.16)] transition-transform duration-500 ease-out group-hover:-rotate-6 group-hover:scale-105"
                />
              </div>
            </Reveal>
          </li>
        );
      })}
    </ol>
  );
}
