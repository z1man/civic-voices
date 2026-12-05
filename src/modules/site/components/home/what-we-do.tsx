import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { Reveal } from "../reveal";
import { SiteHeading } from "../site-heading";

const city = CLUB.city.split(",")[0];

function Tile({
  tone: toneName,
  eyebrow,
  title,
  children,
  art,
  className,
  delay = 0,
}: {
  tone: Tone;
  eyebrow?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  art: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const t = tone(toneName);
  return (
    <Reveal delay={delay} className={cn("h-full", className)}>
      <article className="group relative isolate flex h-full min-h-56 flex-col justify-end overflow-hidden rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-7">
        <span aria-hidden className={cn("absolute inset-0 -z-10", t.gradient)} />
        <span
          aria-hidden
          className={cn(
            "absolute -top-14 -right-14 -z-10 size-48 rounded-full opacity-70 transition-transform duration-700 ease-out group-hover:scale-110",
            t.softBg,
          )}
        />
        <div aria-hidden className="absolute top-5 right-5 flex items-start">
          {art}
        </div>
        {eyebrow && <p className={cn("text-xs font-semibold tracking-[0.16em] uppercase", t.text)}>{eyebrow}</p>}
        <h3 className="mt-2 max-w-[22ch] font-display text-2xl leading-tight font-semibold tracking-tight">{title}</h3>
        {children && <div className="mt-2 max-w-md text-[0.9375rem] text-muted-foreground">{children}</div>}
      </article>
    </Reveal>
  );
}

/** "What we do" bento: workshops, speeches, discussions, volunteering, and the hub between meetings. */
export function WhatWeDo() {
  return (
    <section aria-labelledby="what-we-do-title" className="relative">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="what-we-do-title"
          eyebrow="What we do"
          title={
            <>
              Practice out loud, <em className="font-medium">together</em>
            </>
          }
          description={`Workshops, speeches, and group discussions help members express their ideas and consider different perspectives — and volunteering puts those voices to work in ${city}.`}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6 md:grid-rows-[minmax(15rem,auto)_minmax(15rem,auto)_auto]">
          <Reveal className="md:col-span-4 md:row-span-2">
            <article className="group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-2xl bg-midnight p-7 text-paper shadow-md ring-1 ring-white/10 sm:min-h-[22rem] sm:p-10">
              <div
                aria-hidden
                className="pattern-grid pattern-fade absolute inset-0 -z-10 opacity-70 [--pattern-color:rgb(255_255_255/0.07)] [--pattern-size:34px]"
              />
              <div aria-hidden className="absolute -top-24 -right-16 -z-10 size-80 rounded-full bg-sky/25 blur-3xl" />
              <div aria-hidden className="relative mb-6 h-28 w-44 self-end sm:absolute sm:top-10 sm:right-10 sm:mb-0 sm:size-52">
                <Emoji
                  name="fountain-pen"
                  size={96}
                  decorative
                  className="absolute top-0 right-2 size-20 rotate-[-8deg] drop-shadow-[0_16px_18px_rgb(0_0_0/0.35)] transition-transform duration-500 group-hover:rotate-0 sm:right-6 sm:size-24"
                />
                <Emoji
                  name="memo"
                  size={72}
                  decorative
                  className="absolute bottom-0 left-0 size-14 rotate-[10deg] drop-shadow-[0_14px_16px_rgb(0_0_0/0.3)] sm:bottom-4 sm:size-[4.5rem]"
                />
                <Emoji name="light-bulb" size={44} decorative className="absolute right-0 bottom-0 size-9 animate-float [animation-delay:-2s] sm:size-11" />
              </div>
              <p className="text-xs font-semibold tracking-[0.16em] text-sun uppercase">Workshops</p>
              <h3 className="mt-3 max-w-[18ch] font-display text-3xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-[2.6rem]">
                Featuring guests from the AWS technical writing team
              </h3>
              <p className="mt-4 max-w-md text-base text-paper/75 sm:text-lg">
                Learn to shape ideas into clear, persuasive writing — and to share them with confidence.
              </p>
            </article>
          </Reveal>

          <Tile
            className="md:col-span-2"
            delay={80}
            tone="coral"
            eyebrow="Speeches"
            title="Speak up with confidence"
            art={<Emoji name="microphone" size={64} decorative className="rotate-12 transition-transform duration-500 group-hover:rotate-0" />}
          >
            Build confidence presenting your ideas to an audience.
          </Tile>

          <Tile
            className="md:col-span-2"
            delay={140}
            tone="sky"
            eyebrow="Group discussions"
            title="Every perspective counts"
            art={
              <span className="relative block h-16 w-20">
                <Emoji name="speech-balloon" size={56} decorative className="absolute top-2 left-0 -rotate-6" />
                <Emoji name="thought-balloon" size={40} decorative className="absolute top-0 right-0 rotate-6" />
              </span>
            }
          >
            Explore the issues that matter to you and consider different perspectives.
          </Tile>

          <Tile
            className="md:col-span-3"
            delay={60}
            tone="leaf"
            eyebrow="Volunteering"
            title={`Serve our ${city} community`}
            art={
              <span className="relative block h-16 w-24">
                <Emoji name="classical-building" size={52} decorative className="absolute top-0 right-0" />
                <Emoji name="handshake" size={52} decorative className="absolute top-3 left-0 -rotate-6" />
              </span>
            }
          >
            Explore volunteering opportunities through connections with former {city} Mayor Conrad Lee.
          </Tile>

          <Tile
            className="md:col-span-3"
            delay={120}
            tone="grape"
            eyebrow="Between meetings"
            title="A members-only hub"
            art={
              <span className="relative block h-16 w-28">
                <Emoji name="graduation-cap" size={44} decorative className="absolute top-3 left-0 -rotate-12" />
                <Emoji name="video-game" size={48} decorative className="absolute top-0 right-0 rotate-6" />
              </span>
            }
          >
            <p>Lessons, practice, discussions, and games — all moderated with care.</p>
            <Link
              href="#members-hub"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-grape-ink underline decoration-grape-ink/30 underline-offset-4 hover:decoration-grape-ink"
            >
              Take a look inside
              <ArrowDown aria-hidden className="size-3.5" />
            </Link>
          </Tile>
        </div>
      </Container>
    </section>
  );
}
