import Link from "next/link";
import { ArrowRight, CalendarPlus, Clock, GraduationCap, MapPin, Sun } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Highlight } from "@/components/shared/highlight";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { daysOffLabel, termName, termRangeLabel, type MeetingSchedule } from "../../schedule";
import { CALENDAR_FEED } from "../next-meeting-ticket";
import { Reveal } from "../reveal";
import { SiteHeading } from "../site-heading";
import { TermCalendar } from "../term-calendar";

/** Meeting facts (time, term, place, grades) with an add-to-calendar link and the term calendar. */
export function MeetingFacts({ schedule }: { schedule: MeetingSchedule }) {
  const { schedule: s, grades } = CLUB;
  const daysOff = daysOffLabel();
  const facts = [
    { Icon: Clock, label: "When", value: `${s.weekdayLabel} · ${s.timeLabel}` },
    { Icon: Sun, label: "Term", value: termName(), hint: termRangeLabel() },
    { Icon: MapPin, label: "Where", value: s.location, hint: CLUB.city },
    { Icon: GraduationCap, label: "Who", value: `Students in grades ${grades.min}–${grades.max}` },
  ];

  return (
    <section aria-labelledby="meetings-title" id="meetings">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="meetings-title"
          eyebrow="When we meet"
          tone="teal"
          title={
            <>
              See you on <Highlight tone="sun">{s.weekdayLabel.replace(/s$/, "")}</Highlight>
            </>
          }
          description={`Meetings run weekly through the ${termName()} term${daysOff ? `, except on ${daysOff}` : ""}.`}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <Reveal className="h-full">
            <div className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
              <Emoji name="calendar" size={64} decorative className="absolute top-6 right-6 rotate-6 sm:top-8 sm:right-8" />
              <dl className="space-y-5 pr-16">
                {facts.map(({ Icon, label, value, hint }) => (
                  <div key={label} className="relative pl-[3.125rem]">
                    <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                      <span aria-hidden className="absolute top-0.5 left-0 grid size-9 place-items-center rounded-lg bg-teal-soft text-teal-ink">
                        <Icon className="size-4" />
                      </span>
                      {label}
                    </dt>
                    <dd className="mt-0.5 text-[0.9375rem] font-semibold">{value}</dd>
                    {hint && <dd className="text-sm text-muted-foreground">{hint}</dd>}
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap gap-2.5 pt-8">
                <Button asChild className="h-10 rounded-full px-4">
                  <a href={CALENDAR_FEED}>
                    <CalendarPlus aria-hidden data-icon="inline-start" />
                    Add to calendar
                  </a>
                </Button>
                <Button asChild variant="outline" className="h-10 rounded-full px-4">
                  <Link href="/schedule">
                    All {schedule.total} dates
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100} className="h-full">
            <div className="h-full rounded-2xl bg-sun-soft/70 p-5 ring-1 ring-sun/30 sm:p-8 dark:bg-card dark:ring-foreground/8">
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold">{termName()} at a glance</h3>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {schedule.completed} of {schedule.total} meetings done
                </p>
              </div>
              <TermCalendar months={schedule.months} />
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
