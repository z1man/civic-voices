import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Highlight } from "@/components/shared/highlight";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { CLUB } from "@/config/club";
import { MISSION_STATEMENT } from "../../content";
import { meetingMinutes, type MeetingSchedule } from "../../schedule";
import { Reveal } from "../reveal";

const EMPHASIS = "positive impact";

function Statement() {
  const at = MISSION_STATEMENT.indexOf(EMPHASIS);
  if (at < 0) return <>{MISSION_STATEMENT}</>;
  return (
    <>
      {MISSION_STATEMENT.slice(0, at)}
      <Highlight variant="squiggle" tone="coral">
        {EMPHASIS}
      </Highlight>
      {MISSION_STATEMENT.slice(at + EMPHASIS.length)}
    </>
  );
}

/** Mission statement (from the club description) plus the club at a glance, all derived from `CLUB`. */
export function MissionSection({ schedule }: { schedule: MeetingSchedule }) {
  const { grades } = CLUB;
  const facts = [
    { value: String(schedule.weekly), label: `${CLUB.schedule.weekdayLabel.replace(/s$/, "")} meetings`, hint: CLUB.schedule.termLabel.split("·")[1]?.trim() },
    { value: String(meetingMinutes()), label: "minutes each", hint: CLUB.schedule.timeLabel },
    { value: `${grades.min}–${grades.max}`, label: "grades", hint: CLUB.school },
    { value: String(CLUB.pillars.length), label: "pillars", hint: CLUB.pillars.map((p) => p.label).join(" · ") },
  ];

  return (
    <section aria-labelledby="mission-title">
      <Container className="py-20 sm:py-28">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
          <div className="flex flex-row items-center justify-between gap-4 lg:flex-col lg:items-start lg:justify-start">
            <h2 id="mission-title" className="font-sans text-xs font-semibold tracking-[0.16em] text-coral-ink uppercase">
              Our mission
            </h2>
            <Link
              href="/about"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-foreground/20 underline-offset-4 hover:decoration-foreground"
            >
              About the club
              <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <Reveal>
            <p className="relative font-display text-[1.75rem] leading-[1.25] font-medium tracking-[-0.02em] text-pretty sm:text-[2.25rem] lg:text-[2.6rem] lg:leading-[1.2]">
              <SpeechBracket className="mr-3 mb-1 inline-block h-[0.95em] align-baseline sm:mr-4" />
              <Statement />
            </p>
          </Reveal>
        </div>

        <Reveal className="mt-16 sm:mt-20">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-border/80 pt-10 lg:grid-cols-4 lg:gap-x-10">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col">
                <dt className="order-2 mt-2 text-sm font-semibold">{fact.label}</dt>
                <dd className="order-1 font-display text-5xl leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-6xl">
                  {fact.value}
                </dd>
                {fact.hint && <dd className="order-3 mt-1 text-sm text-muted-foreground">{fact.hint}</dd>}
              </div>
            ))}
          </dl>
        </Reveal>
      </Container>
    </section>
  );
}
