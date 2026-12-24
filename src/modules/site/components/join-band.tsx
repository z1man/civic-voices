import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Highlight } from "@/components/shared/highlight";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { CLUB } from "@/config/club";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

type Path = { audience: string; title: string; text: string; href: string; cta: string; emoji: string; tone: Tone; primary?: boolean };

function PathCard({ path, index }: { path: Path; index: number }) {
  const t = tone(path.tone);
  return (
    <Reveal delay={index * 80} className="h-full">
      <Link
        href={path.href}
        className={cn(
          "group relative flex h-full flex-col rounded-2xl p-6 shadow-sm ring-1 transition-[transform,box-shadow] duration-200 ease-out outline-none hover:-translate-y-1 hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-7",
          path.primary ? "bg-midnight text-paper ring-white/10" : "bg-card text-card-foreground ring-foreground/8",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <p className={cn("text-xs font-semibold tracking-[0.16em] uppercase", path.primary ? "text-sun" : t.text)}>{path.audience}</p>
          <Emoji
            name={path.emoji}
            size={48}
            decorative
            className="-mt-2 -mr-1 rotate-6 transition-transform duration-300 group-hover:rotate-0 group-hover:scale-110"
          />
        </div>
        <h3 className="mt-3 font-display text-2xl leading-tight font-semibold tracking-tight">{path.title}</h3>
        <p className={cn("mt-2 text-[0.9375rem]", path.primary ? "text-paper/75" : "text-muted-foreground")}>{path.text}</p>
        <span
          className={cn(
            "mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold",
            path.primary ? "text-sun" : t.text,
          )}
        >
          {path.cta}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
        </span>
      </Link>
    </Reveal>
  );
}

/** Closing call to action with a path for each audience: students, families, and members (dark mode swaps the coral wash for a card + glow). */
export function JoinBand({ signedIn = false }: { signedIn?: boolean }) {
  const paths: Path[] = [
    {
      audience: "Students",
      title: "Join the club",
      text: `Get an invite code from ${CLUB.advisor.name}, then create your account in about a minute.`,
      href: "/join",
      cta: "How to join",
      emoji: "waving-hand",
      tone: "coral",
      primary: true,
    },
    {
      audience: "Parents & guardians",
      title: "See how we keep members safe",
      text: "What we collect (very little), who can see what, and how moderation works.",
      href: "/privacy",
      cta: "Read the privacy notice",
      emoji: "lock",
      tone: "teal",
    },
    signedIn
      ? {
          audience: "Members",
          title: "Back to your hub",
          text: "Your classes, courses, events, and discussions in one place.",
          href: "/hub",
          cta: "Open My Hub",
          emoji: "house",
          tone: "grape",
        }
      : {
          audience: "Members",
          title: "Sign in to your hub",
          text: "Your classes, courses, events, and discussions in one place.",
          href: "/login",
          cta: "Member sign in",
          emoji: "key",
          tone: "grape",
        },
  ];

  return (
    <section aria-labelledby="join-band-title">
      <Container className="pt-8 pb-4 sm:pt-12">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-coral-soft px-5 py-14 ring-1 ring-coral/15 sm:rounded-[2.5rem] sm:px-10 sm:py-20 lg:px-14 dark:bg-card dark:ring-foreground/10">
          <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 -z-10 opacity-60" />
          <div aria-hidden className="absolute -top-48 left-1/2 -z-10 hidden size-[40rem] -translate-x-1/2 rounded-full bg-coral/15 blur-3xl dark:block" />
          <SpeechBracket className="pointer-events-none absolute top-10 left-6 -z-10 hidden h-40 opacity-30 lg:block" />
          <SpeechBracket side="close" className="pointer-events-none absolute top-10 right-6 -z-10 hidden h-40 opacity-30 lg:block" />
          <span aria-hidden className="absolute top-6 right-[22%] hidden animate-float [--float-rotate:10deg] md:block">
            <Emoji name="sparkles" size={40} decorative />
          </span>

          <div className="mx-auto max-w-3xl text-center">
            <h2 id="join-band-title" className="font-display text-[2.25rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl">
              Ready to find your{" "}
              <Highlight>
                <em className="font-medium">voice</em>
              </Highlight>
              ?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
              {CLUB.name} is open to students in grades {CLUB.grades.min}–{CLUB.grades.max} at {CLUB.school}. Joining is by
              invite — here&apos;s where to start.
            </p>
          </div>

          <ul className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {paths.map((path, i) => (
              <li key={path.audience}>
                <PathCard path={path} index={i} />
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
